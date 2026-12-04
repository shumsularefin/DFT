// The Material Builder's structure parameters table (VESTA's Edit Data, D-145): one row per symmetry site, or one
// per atom in P1, with a label, element, fractional position, occupancy and the list of equivalent positions.
// @source S-032 (equivalent atoms as spglib defines them), S-105 (orbits and site multiplicity),
// S-181 (CIF core dictionary: _atom_site_label and _atom_site_occupancy, 1 for a fully occupied site)
import { atomicNumber } from './elements';
import { fromParameters, latticeParameters, type LatticeParameters } from './lattice';
import type { Mat3, Vec3 } from './types';

export interface EditAtom {
  el: string;
  frac: readonly number[];
  label?: string;
  occ?: number;
}

export interface SiteRow {
  /** Atom that stands for the site (the first of its orbit). */
  rep: number;
  /** Every atom of the site, rep first, ascending. Its length is the multiplicity in this cell. */
  members: number[];
  el: string;
  label: string;
  occ: number;
  frac: Vec3;
}

/** Occupancy of an atom: 1 unless set. */
export const occupancyOf = (a: EditAtom): number => (typeof a.occ === 'number' ? a.occ : 1);

/**
 * Rows of the table. orbit[i] is the first atom of i's site (from siteOrbits); null gives one row per atom (P1).
 * Labels the file did not give are the element and a running number per element in row order (Fe1, Fe2, O1),
 * as VESTA and most CIF files name sites.
 */
export function siteRows(atoms: readonly EditAtom[], orbit: readonly number[] | null): SiteRow[] {
  const byRep = new Map<number, number[]>();
  atoms.forEach((_, i) => {
    const r = orbit ? (orbit[i] ?? i) : i;
    const list = byRep.get(r);
    if (list) list.push(i);
    else byRep.set(r, [i]);
  });
  const count = new Map<string, number>();
  // a made-up label never repeats one the file or the reader gave (a CIF with Cu2 only gives the others Cu1, Cu3)
  const given = new Set(atoms.map((a) => a.label?.trim()).filter(Boolean));
  return [...byRep.entries()].map(([rep, members]) => {
    const a = atoms[rep]!;
    const own = a.label && a.label.trim() ? a.label.trim() : null;
    let n = count.get(a.el) ?? 0;
    if (!own) {
      do n++;
      while (given.has(`${a.el}${n}`));
      count.set(a.el, n);
    }
    return {
      rep,
      members,
      el: a.el,
      label: own ?? `${a.el}${n}`,
      occ: occupancyOf(a),
      frac: [a.frac[0]!, a.frac[1]!, a.frac[2]!],
    };
  });
}

/** Sites whose occupancy is below 1: a disordered structure that a POSCAR cannot hold. */
export const partialSites = (rows: readonly SiteRow[]): SiteRow[] => rows.filter((r) => r.occ < 1 - 1e-6);

/** A typed element symbol in canonical case ('fe' gives 'Fe'), or null when it is not an element. */
export function elementSymbol(text: string): string | null {
  const t = text.trim();
  if (!/^[A-Za-z]{1,2}$/.test(t)) return null;
  const s = t[0]!.toUpperCase() + t.slice(1).toLowerCase();
  return atomicNumber(s) ? s : null;
}

/** A typed coordinate: a decimal or a fraction such as 1/3 or -2/3. */
export function coordinateValue(text: string): number | null {
  const t = text.trim();
  const m = t.match(/^([-+]?\d*\.?\d+)\s*\/\s*(\d*\.?\d+)$/);
  if (m) {
    const d = Number(m[2]);
    return d ? Number(m[1]) / d : null;
  }
  if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) return null;
  const x = Number(t);
  return Number.isFinite(x) ? x : null;
}

/** A typed occupancy: a number above 0 and at most 1, else null. */
export function occupancyValue(text: string): number | null {
  const x = Number(text.trim());
  return Number.isFinite(x) && x > 0 && x <= 1 ? x : null;
}

/** A typed site label: letters, digits and _ ( ) ' + - only, 1 to 16 characters, so it stays one CIF token. */
export function labelValue(text: string): string | null {
  const t = text.trim();
  return /^[A-Za-z][A-Za-z0-9_()'+-]{0,15}$/.test(t) ? t : null;
}

/**
 * The lattice with new lengths and angles. When the angles do not change, each vector is only stretched, so the
 * cell keeps its orientation in space; otherwise the cell is rebuilt in the standard setting (a along x, b in the
 * xy plane). Fractional positions stay as they are in both cases.
 */
export function withParameters(L: Mat3, p: LatticeParameters, tolDeg = 1e-6): Mat3 {
  const q = latticeParameters(L);
  const same =
    Math.abs(q.alpha - p.alpha) < tolDeg &&
    Math.abs(q.beta - p.beta) < tolDeg &&
    Math.abs(q.gamma - p.gamma) < tolDeg;
  if (!same) return fromParameters(p.a, p.b, p.c, p.alpha, p.beta, p.gamma);
  const len = [p.a, p.b, p.c];
  const old = [q.a, q.b, q.c];
  return L.map((row, i) => row.map((x) => (x * len[i]!) / old[i]!)) as unknown as Mat3;
}

/** True when the six numbers make a cell: positive lengths, angles in (0, 180) and a positive volume. */
export function validParameters(p: LatticeParameters): boolean {
  const ok = [p.a, p.b, p.c].every((x) => Number.isFinite(x) && x > 0);
  const ang = [p.alpha, p.beta, p.gamma];
  if (!ok || !ang.every((x) => Number.isFinite(x) && x > 0 && x < 180)) return false;
  const [ca, cb, cg] = ang.map((x) => Math.cos((x * Math.PI) / 180)) as [number, number, number];
  // V^2 / (abc)^2 = 1 - cos^2 a - cos^2 b - cos^2 g + 2 cos a cos b cos g
  return 1 - ca * ca - cb * cb - cg * cg + 2 * ca * cb * cg > 1e-8;
}
