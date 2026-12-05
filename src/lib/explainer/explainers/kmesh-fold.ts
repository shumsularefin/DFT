// E23: folding a k-point mesh by symmetry (M17.5, D-177). An n x n mesh of k points fills the square Brillouin zone of a
// square lattice. Points that a symmetry of the crystal maps onto each other give the same energies, so only one of
// each family needs computing, with a weight that counts the family. The fold animation slides every point onto its
// representative in the irreducible wedge; the counts and weights come from the same reduction the k-point tools use.
// @source S-007 (Monkhorst-Pack and Gamma-centred meshes), S-032 (irreducible points and weights as spglib counts them),
// S-036 (symmetry of the Brillouin zone and time reversal, E(k) = E(-k))
import { irreducibleCount, meshPoints, type Centering } from '../../crystal/kmesh';
import { latticePointGroup, type IntMat3 } from '../../crystal/pointgroup';
import type { Mat3 } from '../../crystal/types';
import { fmt, labels, lines, points } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const A = 4; // Angstrom, square cell
const CELL: Mat3 = [
  [A, 0, 0],
  [0, A, 0],
  [0, 0, 2.5 * A],
];
const S = 6; // drawn units per fraction of b
const IDENTITY: IntMat3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
let group: IntMat3[] | null = null;
const fullGroup = () => (group ??= latticePointGroup(CELL));

export interface Fold {
  total: number;
  irreducible: number;
  /** Fractional (qx, qy) of every mesh point. */
  q: [number, number][];
  /** Index of the representative each point folds onto. */
  rep: number[];
  /** Representatives with their family size, in mesh order. */
  reps: { index: number; size: number }[];
}

/** Reduce the n x n mesh under the chosen symmetry: none, time reversal only, or the full square point group. */
export function fold(n: number, centering: Centering, sym: string): Fold {
  const mesh = meshPoints([n, n, 1], centering);
  const red = irreducibleCount([n, n, 1], centering, sym === 'full' ? fullGroup() : [IDENTITY], {
    timeReversal: sym !== 'none',
  });
  const q: [number, number][] = [];
  for (let p = 0; p < mesh.count; p++) q.push([mesh.coords[3 * p]!, mesh.coords[3 * p + 1]!]);
  // pick, in each family, the member in the wedge 0 <= qy <= qx when there is one (the textbook irreducible triangle)
  const members = new Map<number, number[]>();
  red.classOf.forEach((c, p) => members.set(c, [...(members.get(c) ?? []), p]));
  const score = ([x, y]: [number, number]) =>
    (y >= -1e-12 && x >= y - 1e-12 ? 0 : 1) + (x < -1e-12 ? 0.5 : 0);
  const pick = new Map<number, number>();
  for (const [c, ps] of members)
    pick.set(
      c,
      ps.reduce((b, p) => (score(q[p]!) < score(q[b]!) ? p : b), ps[0]!),
    );
  const rep = [...red.classOf].map((c) => pick.get(c)!);
  const reps = red.representatives.map((r) => ({ index: pick.get(r.index)!, size: r.size }));
  return { total: red.total, irreducible: red.irreducible, q, rep, reps };
}

const params = (p: Params) =>
  [Math.round(Number(p.n)), String(p.centering) as Centering, String(p.sym)] as const;

function build(p: Params) {
  const [n, c, sym] = params(p);
  const f = fold(n, c, sym);
  const t = Number(p.fold);
  const at = (v: [number, number], z = 0): Vec3 => [S * v[0], S * v[1], z];
  const isRep = new Set(f.reps.map((r) => r.index));
  const moved = f.q
    .map((v, i) => ({ v, i }))
    .filter(({ i }) => !isRep.has(i))
    .map(({ v, i }) => {
      const r = f.q[f.rep[i]!]!;
      return at([v[0] + t * (r[0] - v[0]), v[1] + t * (r[1] - v[1])], 0.02);
    });
  const h = S / 2;
  const layers: Layer[] = [
    lines(
      [
        [
          [-h, -h, 0],
          [h, -h, 0],
        ],
        [
          [h, -h, 0],
          [h, h, 0],
        ],
        [
          [h, h, 0],
          [-h, h, 0],
        ],
        [
          [-h, h, 0],
          [-h, -h, 0],
        ],
      ],
      'ink',
      'zone',
      { name: 'First Brillouin zone' },
    ),
    ...(sym === 'full'
      ? [
          lines(
            [
              [
                [0, 0, 0.01],
                [h, 0, 0.01],
              ],
              [
                [h, 0, 0.01],
                [h, h, 0.01],
              ],
              [
                [h, h, 0.01],
                [0, 0, 0.01],
              ],
            ],
            'accent',
            'wedge',
            { name: 'Irreducible wedge, one eighth of the zone' },
          ),
        ]
      : []),
    points(moved.length ? moved : [[0, 0, -50]], 'muted', 0.12, 'mesh', {
      name: 'Mesh points folding onto a partner',
    }),
    points(
      f.reps.map((r) => at(f.q[r.index]!, 0.04)),
      'accent',
      0.2,
      'irr',
      { name: 'Irreducible points, computed once' },
    ),
    labels(
      [
        { text: 'Gamma', at: [0.3, -0.45, 0.1] },
        ...f.reps
          .filter((r) => r.size > 1 && t > 0.5)
          .slice(0, 12)
          .map((r) => ({ text: `x${r.size}`, at: at(f.q[r.index]!, 0.35) })),
      ],
      'labels',
    ),
  ];
  return {
    layers,
    describe:
      `A ${n} x ${n} ${c === 'gamma' ? 'Gamma-centred' : 'Monkhorst-Pack'} mesh: ${f.total} k points in the square zone. ` +
      (sym === 'none'
        ? 'No symmetry is used, so every point is computed.'
        : `Using ${sym === 'full' ? 'the eight symmetries of the square and time reversal' : 'time reversal (k and -k give the same energies)'}, ` +
          `${f.total - f.irreducible} points fold onto a partner (folded ${fmt(100 * t, 0)} percent) and ${f.irreducible} remain.`),
    readouts: [
      { label: 'mesh points', value: String(f.total) },
      { label: 'irreducible', value: String(f.irreducible) },
      { label: 'saving', value: `${fmt(f.total / f.irreducible, 1)} times fewer` },
    ],
    camera: { eye: [0, -0.01, 12] as Vec3, up: [0, 1, 0] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: S * 0.8 },
    axes: ['kx', 'ky', ''] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'kmesh-fold',
  title: 'Folding a k-point mesh',
  summary:
    'Points that a symmetry maps onto each other have the same energies, so only one of each family is computed, with a weight.',
  badge: 'computed',
  sources: ['S-007', 'S-032', 'S-036'],
  params: [
    { kind: 'step', id: 'n', label: 'Mesh n x n', min: 2, max: 8, value: 4, physics: true },
    {
      kind: 'select',
      id: 'centering',
      label: 'Mesh centring',
      options: [
        { value: 'gamma', label: 'Gamma-centred' },
        { value: 'monkhorst-pack', label: 'Monkhorst-Pack' },
      ],
      value: 'gamma',
      physics: true,
    },
    {
      kind: 'select',
      id: 'sym',
      label: 'Symmetry used',
      options: [
        { value: 'none', label: 'None' },
        { value: 'tr', label: 'Time reversal only' },
        { value: 'full', label: 'Square symmetry and time reversal' },
      ],
      value: 'none',
      physics: true,
    },
    {
      kind: 'slider',
      id: 'fold',
      label: 'Fold',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=sum}{\frac{1}{N_k}\sum_{\mathbf{k}} f(\mathbf{k})} = \sum_{\htmlData{term=irr}{\mathbf{k} \in \text{IBZ}}} \htmlData{term=weight}{w_{\mathbf{k}}}\, f(\mathbf{k})`,
  terms: [
    {
      id: 'sum',
      label: 'mesh average',
      meaning: 'The average over every point of the mesh.',
      groups: ['mesh', 'zone'],
    },
    {
      id: 'irr',
      label: 'k in IBZ',
      meaning: 'One point per family, in the irreducible wedge of the zone.',
      groups: ['irr', 'wedge'],
    },
    {
      id: 'weight',
      label: 'w_k',
      meaning: 'How many mesh points the family holds, divided by the total: the weights add up to 1.',
      groups: ['row-weight'],
    },
  ],
  views: [{ id: 'main', title: 'The mesh in the square Brillouin zone', build }],
  tables: [
    {
      id: 'weights',
      title: 'Irreducible points and weights',
      build(p) {
        const [n, c, sym] = params(p);
        const f = fold(n, c, sym);
        const shown = f.reps.slice(0, 10);
        return {
          columns: ['k (fractions of b1, b2)', 'family size', 'weight'],
          rows: shown.map((r) => ({
            cells: [
              `(${fmt(f.q[r.index]![0], 3)}, ${fmt(f.q[r.index]![1], 3)})`,
              String(r.size),
              `${r.size}/${f.total}`,
            ],
            group: 'row-weight',
          })),
          caption:
            `${f.irreducible} irreducible point${f.irreducible === 1 ? '' : 's'} from ${f.total}` +
            (f.reps.length > shown.length ? `; the first ${shown.length} are listed.` : '.'),
        };
      },
    },
  ],
  beats: [
    {
      id: 'mesh',
      narration: 'A 4 x 4 Gamma-centred mesh: 16 k points spread evenly over the square Brillouin zone.',
      to: { n: 4, centering: 'gamma', sym: 'none', fold: 0 },
      ms: 0,
      hold: 1800,
      terms: ['sum'],
    },
    {
      id: 'tr',
      narration:
        'k and -k always give the same energies (time reversal). Fold each point onto its partner: 10 remain.',
      to: { sym: 'tr', fold: 1 },
      ms: 2600,
      terms: ['irr'],
    },
    {
      id: 'full',
      narration:
        'The square also looks the same after turns by 90 degrees and mirrors. With all eight, the 16 points fold into 6, inside one eighth of the zone.',
      to: { sym: 'full', fold: 1 },
      ms: 0,
      ease: 'cut',
      hold: 2600,
      terms: ['irr', 'weight'],
    },
    {
      id: 'dense',
      narration: 'The saving grows with the mesh: an 8 x 8 mesh of 64 points needs only 15.',
      to: { n: 8 },
      ms: 0,
      ease: 'cut',
      hold: 2600,
      terms: ['irr', 'weight'],
    },
  ],
};
