// Pure model for the magnetic tool UI: builds configurations from the controls and turns one into a SceneSpec.
// Kept out of the component so it can be unit tested without a DOM.
import type { Structure } from '../../../lib/crystal/types';
import { MagneticError, selectMagneticSites } from '../../../lib/magnetism/sublattice';
import {
  commonSupercell,
  customOrdering,
  namedOrdering,
  requiredK,
  type MagneticConfiguration,
  type NamedKind,
  type OrderingRequest,
} from '../../../lib/magnetism/orderings';
import { determinant, minimalCommonSupercell } from '../../../lib/crystal/supercell';
import type { IntMat3 } from '../../../lib/crystal/reduction';
import type { Vec3 } from '../../../lib/crystal/types';
import type { SceneSpec } from '../../../lib/scene/spec';

export const NAMED: readonly NamedKind[] = ['FM', 'A', 'C', 'G', 'RS2'];
export const BATCH_DEFAULT: readonly NamedKind[] = ['FM', 'A', 'C', 'G'];
export type Axis = 'auto' | 0 | 1 | 2;
const ANIONS = ['O', 'F', 'Cl', 'Br', 'S', 'Se', 'N'];

/** A short illustrative cubic perovskite for the "try an example" button. Not a claim about a real material. */
export const EXAMPLE_POSCAR = `SrMnO3-like cubic perovskite (illustrative geometry)
1.0
3.905 0.0 0.0
0.0 3.905 0.0
0.0 0.0 3.905
Sr Mn O
1 1 3
Direct
0.0 0.0 0.0
0.5 0.5 0.5
0.5 0.0 0.5
0.0 0.5 0.5
0.5 0.5 0.0
`;

export const request = (kind: NamedKind, axis: Axis): OrderingRequest =>
  (kind === 'A' || kind === 'C') && axis !== 'auto' ? { kind, axis } : { kind };

export interface Built {
  /** The configuration of the active tab, when it is a named ordering. */
  current?: MagneticConfiguration;
  /** Every configuration to export, in order. */
  batch: MagneticConfiguration[];
  det: number;
  error?: string;
}

const F_BLOCK = new Set(
  'La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr'.split(' '),
);

/**
 * Elements that could carry a moment, as a starting suggestion. When a d-block element is present the rare earths
 * start unticked (the usual first study orders the transition-metal sublattice only), as in the Material Builder.
 */
export function suggestedElements(s: Structure): string[] {
  try {
    const all = [...new Set(selectMagneticSites(s).map((i) => s.species[i]!))];
    const hasD = all.some((e) => !F_BLOCK.has(e));
    return hasD ? all.filter((e) => !F_BLOCK.has(e)) : all;
  } catch {
    return [];
  }
}

const LABEL: Record<NamedKind, string> = {
  FM: 'Ferromagnetic',
  A: 'A-type antiferromagnetic',
  C: 'C-type antiferromagnetic',
  G: 'G-type antiferromagnetic',
  RS2: 'Rock-salt II antiferromagnetic',
};

/**
 * The same named ordering on each element's own sublattice, in one cell (D-131). Used when the ticked elements do
 * not form one sublattice (for example Nd on the A site and Cu on the B site of a perovskite).
 */
function perElement(
  s: Structure,
  kinds: readonly NamedKind[],
  axis: Axis,
  elements: readonly string[],
  common: boolean,
): Map<NamedKind, MagneticConfiguration> {
  const kOf = (k: NamedKind, el: string): Vec3 => {
    try {
      return requiredK(s, request(k, axis), { elements: [el] });
    } catch (e) {
      throw new Error(`${el}: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
    }
  };
  const cellFor = (ks: readonly NamedKind[]): IntMat3 =>
    minimalCommonSupercell(
      s,
      ks.flatMap((k) => elements.map((el) => kOf(k, el))),
      { maxDet: 16 },
    ).matrix;
  const shared = common ? cellFor(kinds) : null;
  const out = new Map<NamedKind, MagneticConfiguration>();
  for (const kind of kinds) {
    const M = shared ?? cellFor([kind]);
    const cfgs = elements.map((el) =>
      namedOrdering(s, request(kind, axis) as never, { elements: [el], cell: M }),
    );
    const big = cfgs[0]!.structure;
    const signs = big.species.map(() => 0);
    for (const c of cfgs) for (const j of c.magneticSites) signs[j] = c.signs[j]!;
    const base = customOrdering(big, signs);
    const notes = [
      `Each element is ordered on its own sublattice: ${elements.join(', ')}.`,
      ...cfgs.flatMap((c, i) =>
        c.notes.filter((n) => !n.startsWith('Built in a supercell')).map((n) => `${elements[i]}: ${n}`),
      ),
    ];
    if (determinant(M) > 1)
      notes.unshift(`Built in a supercell of ${determinant(M)} copies of the input cell.`);
    out.set(kind, {
      ...base,
      kind,
      label: LABEL[kind],
      matrix: M,
      k: cfgs[0]!.k,
      ...(cfgs[0]!.axis ? { axis: cfgs[0]!.axis } : {}),
      notes,
    });
  }
  return out;
}

const fail = (e: unknown): Built => ({
  batch: [],
  det: 1,
  error: e instanceof MagneticError || e instanceof Error ? e.message : String(e),
});

/** Named orderings: one common cell for all (default) or the smallest cell of each. */
export function buildNamed(
  s: Structure,
  kinds: readonly NamedKind[],
  current: NamedKind | null,
  axis: Axis,
  elements: readonly string[],
  common: boolean,
): Built {
  try {
    const all = [...new Set([...kinds, ...(current ? [current] : [])])];
    if (all.length === 0) return { batch: [], det: 1 };
    const opts = { elements };
    if (elements.length > 1) {
      // One shared sublattice first (a B-site double perovskite); else each element on its own (D-131).
      try {
        if (common)
          commonSupercell(
            s,
            all.map((k) => request(k, axis)),
            opts,
          );
        else for (const k of all) namedOrdering(s, request(k, axis) as never, opts);
      } catch {
        const by = perElement(s, all, axis, elements, common);
        const cur = current ? by.get(current)! : undefined;
        const first = by.get(all[0]!)!;
        return {
          ...(cur ? { current: cur } : {}),
          batch: kinds.map((k) => by.get(k)!),
          det: determinant((cur ?? first).matrix),
        };
      }
    }
    if (common) {
      const { matrix, configurations } = commonSupercell(
        s,
        all.map((k) => request(k, axis)),
        opts,
      );
      const by = new Map(all.map((k, i) => [k, configurations[i]!]));
      return {
        ...(current ? { current: by.get(current)! } : {}),
        batch: kinds.map((k) => by.get(k)!),
        det: determinant(matrix),
      };
    }
    const by = new Map(all.map((k) => [k, namedOrdering(s, request(k, axis) as never, opts)]));
    const cfgs = kinds.map((k) => by.get(k)!);
    const cur = current ? by.get(current)! : undefined;
    return { ...(cur ? { current: cur } : {}), batch: cfgs, det: cur ? determinant(cur.matrix) : 1 };
  } catch (e) {
    return fail(e);
  }
}

/** A SceneSpec for a configuration: arrows from signs times the magnitude entered (1 when none yet). */
export function sceneFor(
  c: MagneticConfiguration,
  magnitudes: Readonly<Record<string, number>>,
  opts: { polyhedra: boolean; repeat: boolean; selected?: number | null },
): SceneSpec {
  const s = c.structure;
  const spins = s.species.map((el, j) => {
    const m = c.magnitudes?.[j] ?? magnitudes[el];
    return c.signs[j]! * (m && m > 0 ? m : 1);
  });
  const centres = [...new Set(c.magneticSites.map((j) => s.species[j]!))];
  const ligands = ANIONS.filter((a) => s.species.includes(a) && !centres.includes(a));
  const up = c.signs.filter((x) => x > 0).length;
  const down = c.signs.filter((x) => x < 0).length;
  // draw the chain or stacking axis when it is parallel to a cell vector
  const vectors: NonNullable<SceneSpec['vectors']> = [];
  if (c.axis) {
    const v = c.axis.vector;
    s.lattice.forEach((row, i) => {
      const d = row[0] * v[0] + row[1] * v[1] + row[2] * v[2];
      const n = Math.hypot(...row) * Math.hypot(...v);
      if (n > 0 && Math.abs(d) / n > 0.99)
        vectors.push({ space: 'real', index: i as 0 | 1 | 2, label: 'axis' });
    });
  }
  return {
    id: `magnetic-${c.kind.toLowerCase()}`,
    badge: 'computed',
    alt: `${c.label}: ${s.species.length} atoms, ${up} magnetic site${up === 1 ? '' : 's'} up and ${down} down. Arrows point up for positive moments and down for negative ones.`,
    caption: `${c.label}. The geometry is computed from your cell. The arrow lengths show the starting moments you entered, or equal lengths until you enter them.`,
    structure: s,
    ...(opts.repeat ? { repeat: [2, 2, 2] as [number, number, number] } : {}),
    show: {
      atoms: true,
      bonds: false,
      cell: true,
      labels: false,
      ...(opts.polyhedra && ligands.length
        ? { polyhedra: { centre: centres, ligand: ligands, cutoffA: 2.6 } }
        : {}),
    },
    spins,
    ...(vectors.length ? { vectors } : {}),
    ...(opts.selected != null ? { highlight: [opts.selected] } : {}),
    camera: 'iso',
  };
}
