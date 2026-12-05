// The bridge between DFT Studio (plain scripts in public/dft-studio/js) and the site's verified TypeScript code.
// Studio passes POSCAR text, the bridge parses it with the site's reader, so every check, operation and
// hand-off here runs on the same code (and the same golden tests) as the rest of the site.
// @source S-021, S-034, S-042 (structure checks), S-019, S-041 (INCAR rules)
import { parsePoscar, writePoscar } from '../../lib/crystal/poscar';
import { readStructure } from '../../lib/crystal/io';
import { elementFromLabel } from '../../lib/crystal/elements';
import { writeMcif, type McifInput } from '../../lib/magnetism/mcif';
import { xrdPattern } from '../../lib/crystal/xrd';
import { niggliCell } from '../../lib/crystal/niggliCell';
import { check, composition, exportGate, withOverrideComment, type Issue } from '../../lib/chem/validity';
import { gentleRelax, mergeDuplicates, wrap, type OpResult } from '../../lib/crystal/ops';
import { parseIncar, expandRepeats, writeIncar } from '../../lib/vasp/incar';
import { entriesFromPreset, type Preset } from '../../lib/vasp/builder';
import { validate } from '../../lib/vasp/validate';
import { stashHandoff, takeHandoff, type Handoff } from '../../lib/handoff';
import type { Mat3, Structure, Vec3 } from '../../lib/crystal/types';
import { CRYSTAL_TEMPLATES } from '../tools/builder/crystalTemplates';
import { loadCurrent, saveCurrent } from '../../lib/currentStructure';
import { mpMagmom } from '../../lib/vasp/mpDefaults';
import {
  buildComposite,
  buildOrdering,
  magneticCandidates,
  type CompositeInput,
  type OrderingInput,
} from './ordering';
import { dSpacing, dope, planePolygons, rattle, strainLattice } from './design';
import { ALL_ELEMENTS } from '../ui/PeriodicTable';
import { editShortcut } from './shortcuts';
import { combineSelection, inRect, pickMode } from './selection';
import { enantiomorphs, siteOrbits, symmetricShift } from '../../lib/crystal/siteOrbits';
import { bondSearch, insideCutoff, planeSpacing } from '../../lib/crystal/boundary';
import { bestFitPlane, millerOfNormal, planePatch } from '../../lib/crystal/planeFit';
import { atomLabels, labelsWithValues, placeLabels } from './labels';
import {
  addVacuum,
  centerAlong,
  slabWithVacuum,
  stackLayers,
  transformCell,
} from '../../lib/crystal/cellEdit';
import presetsFile from '../../data/incar-presets.json';

/** Site tools Studio can hand a structure to, with what each one adds over Studio. */
export const SITE_TOOLS = [
  {
    id: 'input-builder',
    url: '/tools/input-builder/',
    label: 'Input Builder',
    why: 'INCAR, KPOINTS and the job script for any task, checked by the 35 sourced validation rules.',
  },
  {
    id: 'kpath',
    url: '/tools/kpath/',
    label: 'k-path tool',
    why: 'Verified HPKOT and Setyawan-Curtarolo paths with the exact Brillouin zone in 3D.',
  },
  {
    id: 'magnetic',
    url: '/tools/magnetic/',
    label: 'Magnetic configurations',
    why: 'Every distinct ordering enumerated, a zip of the runs, and the Heisenberg fit of their energies.',
  },
  {
    id: 'planner',
    url: '/tools/planner/',
    label: 'Calculation planner',
    why: 'Cost estimate and the order of calculations for this structure.',
  },
] as const;
export type SiteToolId = (typeof SITE_TOOLS)[number]['id'];

/** Analysis tools on the site that read VASP outputs with golden-tested parsers. */
export const SITE_ANALYZERS = [
  {
    url: '/tools/convergence/',
    label: 'Convergence plotter',
    why: 'ENCUT and k-mesh series with a threshold.',
  },
  {
    url: '/tools/eos/',
    label: 'Equation of state',
    why: 'Birch-Murnaghan and Vinet fits checked against pymatgen.',
  },
  {
    url: '/tools/work-function/',
    label: 'Work function',
    why: 'Planar average of LOCPOT, golden against pymatgen.',
  },
  { url: '/tools/review/', label: 'Output review', why: 'OUTCAR, OSZICAR, DOSCAR and band-gap checks.' },
] as const;

export interface BridgeIssue {
  code: string;
  severity: Issue['severity'];
  title: string;
  why: string;
  heuristic: boolean;
  sources: string[];
  atoms: number[];
  fixes: string[];
}

export interface Incoming {
  poscar: string;
  label: string;
  from: string;
  magmom?: string;
}

const toPoscar = (s: Structure, comment?: string) => writePoscar(s, comment ? { comment } : {}).text;

function readAny(text: string, name = 'POSCAR'): Structure {
  try {
    return parsePoscar(text).structure;
  } catch {
    return readStructure(name, text).structure;
  }
}

const issuesCache = new Map<string, Issue[]>();
/** The workspace's mode: molecule mode checks an isolated molecule, without the crystal-only rules. */
function workspaceMode(): 'crystal' | 'molecule' {
  return typeof document !== 'undefined' &&
    document.getElementById('studio-root')?.dataset.mode === 'molecule'
    ? 'molecule'
    : 'crystal';
}

function issuesFor(poscar: string): Issue[] {
  const mode = workspaceMode();
  const key = `${mode}\n${poscar}`;
  let out = issuesCache.get(key);
  if (!out) {
    out = check(readAny(poscar), mode);
    issuesCache.clear();
    issuesCache.set(key, out);
  }
  return out;
}

function shape(op: OpResult) {
  return {
    poscar: toPoscar(op.structure, op.structure.comment),
    changed: op.changed,
    description: op.description,
    notes: op.notes,
  };
}

/** Composition hand-off (Tolerance Explorer): the cubic perovskite template with the chosen A, B and X. */
function perovskiteFrom(h: Extract<Handoff, { kind: 'composition' }>): Incoming {
  const a = h.a.occupants[0]?.symbol ?? 'Sr';
  const b = h.b.occupants[0]?.symbol ?? 'Ti';
  const x = h.x.occupants[0]?.symbol ?? 'O';
  const base = CRYSTAL_TEMPLATES.find((t) => t.id === 'perovskite')!.structure;
  const s: Structure = {
    ...base,
    species: [a, b, x, x, x],
    comment: `${a}${b}${x}3 from Tolerance Explorer`,
  };
  return { poscar: toPoscar(s, s.comment), label: `${a}${b}${x}3`, from: h.from };
}

export const SiteBridge = {
  tools: SITE_TOOLS,
  /** The site's DOSCAR, EIGENVAL and E(V) readers for the Analyze step (D-173), loaded when first used. */
  outputs: () => import('./outputs'),
  /** Which workspace shortcut (undo, redo, delete, escape) a key press is; null inside a text field. */
  shortcut: editShortcut,
  /** Selection rules (D-143): pick mode from the keys, combining picks, atoms inside a dragged box. */
  pickMode,
  combineSelection,
  inRect,
  /**
   * Symmetry-equivalent atoms (D-143, VESTA-style linked editing). labels: one per atom; atoms link only when
   * their labels match (the Builder adds the magnetic moment). orbit[i] is the first atom of i's orbit.
   */
  orbits(lattice: Mat3, frac: Vec3[], labels: string[]): { orbit: number[]; nOps: number } {
    const r = siteOrbits({ lattice, frac, labels });
    return { orbit: r.orbit, nOps: r.nOps };
  },
  /** For each atom, whether only an improper operation makes it from the first atom of its orbit (D-166). */
  enantiomorphs(lattice: Mat3, frac: Vec3[], labels: string[]): boolean[] {
    return enantiomorphs({ lattice, frac, labels });
  },
  /** New fractional coordinates of an orbit after moving its atom `rep` by d (fractional), every equivalent atom following. */
  symmetricShift(
    lattice: Mat3,
    frac: Vec3[],
    labels: string[],
    rep: number,
    members: number[],
    d: Vec3,
  ): Vec3[] {
    const c = { lattice, frac, labels };
    return symmetricShift(c, siteOrbits(c).ops, rep, members, d);
  },
  analyzers: SITE_ANALYZERS,
  /** The Input Builder's tasks (its presets, S-042), so the Builder can open it on the right one (D-108). */
  tasks: (presetsFile.presets as Preset[]).map((p) => ({ id: p.id, title: p.title })),
  /**
   * An Input Builder preset written as INCAR text (S-042), with ENCUT from ENMAX and an optional collinear MAGMOM.
   * The Builder's k-point convergence test uses the convergence preset as its test INCAR (D-108).
   */
  presetIncar(id: string, enmax?: number, magmom?: string): string {
    const p = (presetsFile.presets as Preset[]).find((x) => x.id === id);
    if (!p) return '';
    let entries = entriesFromPreset(p, p.variants[0]!.id, enmax && enmax > 0 ? { enmax } : {});
    if (magmom?.trim()) {
      entries = entries.filter((e) => e.name !== 'ISPIN' && e.name !== 'MAGMOM');
      entries.push({ name: 'ISPIN', value: '2' }, { name: 'MAGMOM', value: magmom.trim() });
    }
    return writeIncar(entries);
  },
  /** The site's starter templates (Material Builder M10.4), as POSCAR text. */
  templates: CRYSTAL_TEMPLATES.map((t) => ({
    id: t.id,
    label: t.label,
    poscar: toPoscar(t.structure, t.label),
  })),

  /** Elements Z = 1 to 103 with their periodic-table grid cell (same layout as the site's PeriodicTable). */
  elements: ALL_ELEMENTS.filter((e) => e.Z <= 103).map((e) => ({
    Z: e.Z,
    symbol: e.symbol,
    name: e.name,
    category: e.category,
    row: e.Z >= 57 && e.Z <= 71 ? 9 : e.Z >= 89 && e.Z <= 103 ? 10 : e.period,
    col: e.Z >= 57 && e.Z <= 71 ? 4 + e.Z - 57 : e.Z >= 89 && e.Z <= 103 ? 4 + e.Z - 89 : (e.group ?? 1),
  })),

  /** Structure checks B001 to B012 (src/lib/chem/validity.ts). */
  check(poscar: string): BridgeIssue[] {
    return issuesFor(poscar).map((i) => ({
      code: i.code,
      severity: i.severity,
      title: i.title,
      why: i.why,
      heuristic: i.heuristic,
      sources: i.sources,
      atoms: i.atoms ?? [],
      fixes: [i.fix, ...(i.alternatives ?? [])].filter(Boolean).map((f) => f!.label),
    }));
  },
  /** Apply fix `fixIndex` (0 = the main fix) of issue `issueIndex`; returns new POSCAR text or null. */
  applyFix(poscar: string, issueIndex: number, fixIndex = 0): string | null {
    const i = issuesFor(poscar)[issueIndex];
    const f = i && [i.fix, ...(i.alternatives ?? [])].filter(Boolean)[fixIndex];
    if (!f) return null;
    const s = f.apply(readAny(poscar));
    return toPoscar(s, s.comment);
  },
  composition(poscar: string) {
    return composition(readAny(poscar));
  },
  op(name: 'wrap' | 'merge' | 'relax', poscar: string) {
    const s = readAny(poscar);
    return shape(name === 'wrap' ? wrap(s) : name === 'merge' ? mergeDuplicates(s) : gentleRelax(s));
  },
  /** Errors block export unless a reason is given; the reason is written into the POSCAR comment line. */
  gate(poscar: string, reason = '') {
    const s = readAny(poscar);
    const g = exportGate(issuesFor(poscar), { reason });
    return {
      allowed: g.allowed,
      blocking: g.blocking.map((b) => `${b.code} ${b.title}`),
      poscar: g.commentLine ? toPoscar(withOverrideComment(s, g)) : poscar,
    };
  },
  /** The site's INCAR validation engine (35 sourced rules) on Studio's INCAR, POSCAR and optional ENMAX. */
  validateIncar(incar: string, poscar?: string, enmaxEv?: number) {
    const entries = parseIncar(incar).entries;
    let structure: Structure | undefined;
    try {
      structure = poscar ? readAny(poscar) : undefined;
    } catch {
      structure = undefined;
    }
    return validate({ incar: entries, structure, enmaxEv }).map((i) => ({
      rule: i.rule,
      severity: i.severity,
      title: i.title,
      why: i.why,
    }));
  },

  sendSeries: (csv: string, label: string) => sendSeries(csv, label),

  /** FM, A, C, G or rock-salt II on this POSCAR (src/lib/magnetism, D-127). */
  ordering(poscar: string, inp: OrderingInput) {
    return buildOrdering(readAny(poscar), inp);
  },
  /** Geometry tools for designing a material (D-129); plain arrays in, plain arrays out. */
  design: { dSpacing, dope, planePolygons, rattle, strainLattice },
  /**
   * The Builder's cell edits (D-180): new cell from a matrix, vacuum, centring, slab and heterostructure, tested
   * against pymatgen. Results keep atom order; `transform` gives each new atom's parent index.
   */
  cell: { transform: transformCell, addVacuum, centerAlong, slabWithVacuum, stackLayers },
  /** Atoms drawn beyond the boundary box (D-149): bond search across cells and cutoff planes. */
  boundary: { bondSearch, insideCutoff, planeSpacing },
  /** Best plane through selected atoms and its nearest lattice plane (D-151). */
  planeFit: { bestFitPlane, millerOfNormal, planePatch },
  /** Atom label text and placement in the view (D-154). */
  labels: { atomLabels, labelsWithValues, placeLabels },
  /** Each magnetic element with its own ordering and moment, in one cell (D-128). */
  /** A magnetic CIF of the Builder's structure and moments, for VESTA (D-134). */
  mcif(inp: McifInput): string {
    return writeMcif(inp);
  },
  /** Powder XRD peaks (D-140, src/lib/crystal/xrd.ts). */
  xrd(s: Structure, wavelength: number, twoThetaMax = 90) {
    return xrdPattern(s, wavelength, twoThetaMax);
  },
  /** The POSCAR re-expressed in its Niggli-reduced cell, atoms in the same order (D-140). */
  niggliPoscar(poscar: string) {
    const s = readAny(poscar);
    const r = niggliCell(s);
    return { poscar: toPoscar(r.structure, s.comment), transform: r.transform, changed: r.changed };
  },
  /** A VESTA (.vesta) file as POSCAR text for the Builder (D-132); throws with a line number when malformed. */
  /**
   * A POSCAR, CONTCAR or XYZ file read by the site's readers (D-173), for the Builder: one reader per format on the
   * whole site. A POSCAR without element names (the VASP 4 layout) is refused rather than given made-up elements.
   */
  readPoscarOrXyz(
    name: string,
    text: string,
  ): {
    lattice: Mat3;
    species: string[];
    frac: Vec3[];
    selective: (readonly [boolean, boolean, boolean])[] | null;
    comment: string;
    warnings: string[];
  } {
    const r = readStructure(name, text);
    if (r.format !== 'poscar' && r.format !== 'xyz')
      throw new Error(`Not a POSCAR or XYZ file (it reads as ${r.format}).`);
    const s = r.structure;
    const species = s.species.map((x) => {
      const el = elementFromLabel(x);
      if (el) return el;
      if (/^X\d+$/.test(x))
        throw new Error(
          'This POSCAR has no line of element names (the VASP 4 layout). Add the element symbols on the line above the atom counts, in the order of your POTCAR, and open it again.',
        );
      throw new Error(`"${x}" is not an element symbol.`);
    });
    return {
      lattice: s.lattice,
      species,
      frac: [...s.frac],
      selective: s.selective ? [...s.selective] : null,
      comment: s.comment ?? '',
      warnings: r.warnings.filter((w) => !/VASP 4 format/.test(w)),
    };
  },
  vestaToPoscar(text: string): { poscar: string; warnings: string[] } {
    const r = readStructure('structure.vesta', text);
    return { poscar: toPoscar(r.structure, r.structure.comment), warnings: r.warnings };
  },
  orderingPerElement(poscar: string, inp: CompositeInput) {
    return buildComposite(readAny(poscar), inp);
  },
  /** d- and f-block elements of this POSCAR, the default magnetic sites. */
  magneticCandidates(poscar: string): string[] {
    try {
      return magneticCandidates(readAny(poscar));
    } catch {
      return [];
    }
  },
  /** Materials Project starting moments (S-034, D-111), a labelled fill the reader can change. */
  mpMagmom: (elements: string[]) => mpMagmom(elements),

  /** Keep this POSCAR (and MAGMOM) as the site's current structure, for every tool (D-127). */
  saveCurrent(poscar: string, label: string, magmom?: string): boolean {
    try {
      return saveCurrent(readAny(poscar), { label, ...(magmom ? { magmom } : {}), from: 'builder' });
    } catch {
      return false;
    }
  },
  /** The site's current structure as POSCAR text, or null. */
  loadCurrent(): (Incoming & { savedAt: number }) | null {
    const c = loadCurrent();
    if (!c) return null;
    return {
      poscar: toPoscar(c.structure, c.structure.comment ?? c.label),
      label: c.label,
      from: c.from,
      savedAt: c.savedAt,
      ...(c.magmom ? { magmom: c.magmom } : {}),
    };
  },

  /** Read (and clear) a hand-off addressed to the Material Builder. */
  takeIncoming(): Incoming | null {
    const h = takeHandoff(['structure', 'composition', 'molecule']);
    if (!h) return null;
    if (h.kind === 'composition') return perovskiteFrom(h);
    if (h.kind === 'molecule') {
      const s = readStructure('molecule.xyz', h.xyz).structure;
      return {
        poscar: toPoscar(s, h.smiles ?? 'molecule in a box'),
        label: h.smiles ?? 'molecule',
        from: h.from,
      };
    }
    if (h.kind !== 'structure') return null;
    return {
      poscar: toPoscar(h.structure, h.label ?? h.structure.comment),
      label: h.label ?? h.structure.comment ?? 'structure',
      from: h.from,
      magmom: h.magmom,
    };
  },
  /**
   * Hand the structure to a site tool and go there. The Studio runs in the builder page itself (D-105),
   * so this window navigates. MAGMOM is passed only if it matches the atom count.
   */
  sendTo(
    tool: SiteToolId,
    poscar: string,
    label: string,
    magmom?: string,
    extra?: {
      enmax?: number;
      potcar?: string;
      task?: string;
      system?: 'slab' | 'molecule';
      kpoints?: string;
    },
  ): boolean {
    const t = SITE_TOOLS.find((x) => x.id === tool);
    if (!t) return false;
    const structure = readAny(poscar);
    // One moment per atom (collinear) or three (non-collinear); anything else is not this structure's MAGMOM.
    const nm = magmom ? expandRepeats(magmom).length : 0;
    const mm =
      magmom && (nm === structure.species.length || nm === 3 * structure.species.length) ? magmom : undefined;
    // The POTCAR choices from the Builder's POTCAR step go with the structure, so ENCUT needs no retyping (D-108).
    const enmax = extra?.enmax && Number.isFinite(extra.enmax) && extra.enmax > 0 ? extra.enmax : undefined;
    const potcar = extra?.potcar?.trim() || undefined;
    const task = extra?.task && SiteBridge.tasks.some((p) => p.id === extra.task) ? extra.task : undefined;
    const system = extra?.system === 'slab' || extra?.system === 'molecule' ? extra.system : undefined;
    const kpoints = extra?.kpoints && extra.kpoints.length <= 200_000 ? extra.kpoints : undefined;
    const ok = stashHandoff({
      v: 1,
      kind: 'structure',
      from: 'dft-studio',
      structure,
      label,
      ...(mm ? { magmom: mm } : {}),
      ...(enmax ? { enmax } : {}),
      ...(potcar ? { potcar } : {}),
      ...(task ? { task } : {}),
      ...(system ? { system } : {}),
      ...(kpoints ? { kpoints } : {}),
    });
    if (ok) window.location.assign(t.url);
    return ok;
  },
};

/** Hand a convergence table (plotter CSV columns) to /tools/convergence/. */
export function sendSeries(csv: string, label: string): boolean {
  const ok = stashHandoff({ v: 1, kind: 'series', from: 'dft-studio', csv, label });
  if (ok) window.location.assign('/tools/convergence/');
  return ok;
}

export type SiteBridgeApi = typeof SiteBridge;
