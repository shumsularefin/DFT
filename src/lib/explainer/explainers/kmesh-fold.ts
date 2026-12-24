// E23: folding a k-point mesh by symmetry (M17.5, D-177). An n x n mesh of k points fills the square Brillouin zone of a
// square lattice. Points that a symmetry of the crystal maps onto each other give the same energies, so only one of
// each family needs computing, with a weight that counts the family. The fold animation slides every point onto its
// representative in the irreducible wedge; the counts and weights come from the same reduction the k-point tools use.
// The square is drawn as a sheet of paper: its symmetries are the folds that lay it on one eighth of itself.
// @source S-007 (Monkhorst-Pack and Gamma-centred meshes), S-032 (irreducible points and weights as spglib counts them),
// S-036 (symmetry of the Brillouin zone and time reversal, E(k) = E(-k))
import { irreducibleCount, meshPoints, type Centering } from '../../crystal/kmesh';
import { latticePointGroup, type IntMat3 } from '../../crystal/pointgroup';
import type { Mat3 } from '../../crystal/types';
import { seconds } from '../../figure/board';
import { text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { fmt } from '../../viewer3d/kit';
import type { Color, Params } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const A = 4; // Angstrom, square cell
const CELL: Mat3 = [
  [A, 0, 0],
  [0, A, 0],
  [0, 0, 2.5 * A],
];
/** One tone per family of equivalent points (repeated when there are more families than tones). */
const TONES: readonly Color[] = ['crimson', 'blue', 'green', 'purple', 'teal', 'rust', 'accent'];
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

type V2 = [number, number];
const ease = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
/** Seen from above, a flap turning over an edge narrows to nothing and opens on the other side: 1, 0, -1. */
const flap = (x: number) => Math.cos(Math.PI * ease(x));

/** The three folds of the square at a fraction t: bottom over top, left over right, then over the diagonal. */
export function paper([x, y]: V2, t: number): V2 {
  const c = [0, 1, 2].map((i) => flap(3 * t - i)) as [number, number, number];
  const v = y < 0 ? y * c[0] : y;
  const u = x < 0 ? x * c[1] : x;
  if (v <= u) return [u, v];
  const m = (u + v) / 2;
  const d = ((v - u) / 2) * c[2];
  return [m - d, m + d];
}

/** Where a mesh point is while it slides onto its representative. */
export function sliding(q: V2, rep: V2, sym: string, t: number): V2 {
  if (sym === 'full') return paper(q, t);
  const k = ease(t);
  if (Math.hypot(q[0] + rep[0], q[1] + rep[1]) < 1e-9) {
    // k to -k: half a turn about Gamma
    const [c, s] = [Math.cos(Math.PI * k), Math.sin(Math.PI * k)];
    return [q[0] * c - q[1] * s, q[0] * s + q[1] * c];
  }
  return [q[0] + k * (rep[0] - q[0]), q[1] + k * (rep[1] - q[1])];
}

/** The family looked at: one after the other once the mesh is folded. */
const looked = (p: Params, f: Fold) =>
  String(p.sym) !== 'none' && Number(p.fold) > 0.999 ? Math.floor(seconds(p) / 0.9) % f.reps.length : -1;

function draw(p: Params, { W, H }: { W: number; H: number }) {
  const [n, c, sym] = params(p);
  const f = fold(n, c, sym);
  const t = Number(p.fold);
  const s = Math.min(H - 70, W * 0.56); // pixels per unit of b: the side of the zone
  const cx = 34 + s / 2;
  const cy = H / 2;
  const at = (v: V2): V2 => [cx + v[0] * s, cy - v[1] * s];
  const flat = (poly: V2[]) => poly.flatMap(at);
  const h = 0.5;
  const sheet = (poly: V2[], fill: Color, op: number, g: string): Prim => ({
    k: 'path',
    p: flat(poly),
    closed: true,
    fill,
    op,
    stroke: 'ink',
    w: 1.4,
    g,
  });
  const square: V2[] = [
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
  ];
  const prims: Prim[] = [sheet(square, 'muted', 0.18, 'zone')];
  if (sym === 'none') prims.push(sheet(square, 'amber', 0.75, 'zone'));
  else if (sym === 'tr') {
    prims.push(sheet(square, 'amber', 0.75 * (1 - ease(t)), 'zone'));
    prims.push(
      sheet(
        [
          [0, -h],
          [h, -h],
          [h, h],
          [0, h],
        ],
        'amber',
        0.75,
        'wedge',
      ),
    );
  } else {
    const [a, b2, d] = [flap(3 * t), flap(3 * t - 1), flap(3 * t - 2)];
    if (3 * t < 1) {
      prims.push(
        sheet(
          [
            [-h, 0],
            [h, 0],
            [h, h],
            [-h, h],
          ],
          'amber',
          0.75,
          'zone',
        ),
        sheet(
          [
            [-h, 0],
            [h, 0],
            [h, -h * a],
            [-h, -h * a],
          ],
          a > 0 ? 'amber' : 'orange',
          0.8,
          'zone',
        ),
      );
    } else if (3 * t < 2) {
      prims.push(
        sheet(
          [
            [0, 0],
            [h, 0],
            [h, h],
            [0, h],
          ],
          'amber',
          0.75,
          'zone',
        ),
        sheet(
          [
            [0, 0],
            [0, h],
            [-h * b2, h],
            [-h * b2, 0],
          ],
          b2 > 0 ? 'amber' : 'orange',
          0.8,
          'zone',
        ),
      );
    } else {
      prims.push(
        sheet(
          [
            [0, 0],
            [h, 0],
            [h, h],
          ],
          'amber',
          0.75,
          'wedge',
        ),
        sheet(
          [
            [0, 0],
            [h, h],
            [(h / 2) * (1 - d), (h / 2) * (1 + d)],
          ],
          d > 0 ? 'amber' : 'orange',
          0.8 * (1 - ease(3 * t - 2) * 0.6),
          'wedge',
        ),
      );
    }
  }

  const family = new Map(f.reps.map((r, i) => [r.index, i]));
  const tone = (i: number): Color => (sym === 'none' ? 'crimson' : TONES[i % TONES.length]!);
  const r = n > 6 ? 7.5 : n > 4 ? 9 : 11;
  const look = looked(p, f);
  // where every point came from stays as an open ring; the family looked at lights up
  if (sym !== 'none' && t > 0)
    f.q.forEach((q, i) => {
      const k = family.get(f.rep[i]!)!;
      const [x, y] = at(q);
      const on = k === look;
      prims.push({
        k: 'circle',
        x,
        y,
        r: on ? r : r * 0.55,
        fill: on ? tone(k) : 'paper',
        stroke: on ? 'ink' : tone(k),
        w: 1.4,
        ...(on ? { ball: true } : { op: 0.8 }),
        g: 'mesh',
      });
    });
  const ball = (v: V2, k: number, size: number, g: string): Prim => ({
    k: 'circle',
    x: v[0],
    y: v[1],
    r: size,
    fill: tone(k),
    stroke: 'ink',
    w: 1,
    ball: true,
    g,
  });
  f.q.forEach((q, i) => {
    if (f.rep[i] === i) return;
    prims.push(ball(at(sliding(q, f.q[f.rep[i]!]!, sym, t)), family.get(f.rep[i]!)!, r, 'mesh'));
  });
  f.reps.forEach((rep, k) =>
    prims.push(ball(at(f.q[rep.index]!), k, k === look ? r * 1.3 : r * 1.1, sym === 'none' ? 'mesh' : 'irr')),
  );
  const [gx, gy] = at([0, 0]);
  prims.push(
    text('$Gamma$', gx - r - 8, gy + 18, 18, { anchor: 'middle', halo: true, g: 'zone' }),
    text('first Brillouin zone', cx, cy + s / 2 + 22, 13, { anchor: 'middle', g: 'zone' }),
  );

  // beside it: how many points are left, and the wedge enlarged with the weight of each point
  const left = cx + s / 2 + 34;
  const mid = (left + W - 14) / 2;
  // points that lie on top of each other right now count once
  const done = new Set(
    f.q.map((q, i) =>
      sliding(q, f.q[f.rep[i]!]!, sym, t)
        .map((v) => (v + 0).toFixed(4).replace('-0.0000', '0.0000'))
        .join(),
    ),
  ).size;
  prims.push(
    text(String(done), mid, 52, 40, { anchor: 'middle', fill: 'crimson', weight: 600, g: 'irr' }),
    text(`of ${f.total} points to compute`, mid, 74, 13, { anchor: 'middle', g: 'irr' }),
  );
  if (sym === 'full' && t > 0.67) {
    const op = ease(3 * t - 2);
    const z = Math.min(2 * (W - left - 44), 2 * (H - 160));
    const wx = left + 4;
    const wy = H - 46;
    const w2 = (v: V2): V2 => [wx + v[0] * z, wy - v[1] * z];
    prims.push({
      k: 'path',
      p: (
        [
          [0, 0],
          [h, 0],
          [h, h],
        ] as V2[]
      ).flatMap(w2),
      closed: true,
      fill: 'amber',
      op: 0.75 * op,
      stroke: 'ink',
      w: 1.6,
      g: 'wedge',
    });
    f.reps.forEach((rep, k) => {
      const [x, y] = w2(f.q[rep.index]!);
      prims.push({ ...ball([x, y], k, k === look ? r * 1.35 : r, 'irr'), op });
      // the weight stands clear of its ball, below and to the right
      if (t > 0.95)
        prims.push(
          text(`×${rep.size}`, x + r + 1, y + r + 9, n > 6 ? 12.5 : 16, {
            halo: true,
            weight: 600,
            fill: 'ink',
            g: 'weight',
          }),
        );
    });
    prims.push(text('one eighth, enlarged', mid, H - 10, 13, { anchor: 'middle', g: 'wedge' }));
  } else if (sym === 'tr')
    prims.push(
      text('$*k*$ and $−*k*$', mid, H / 2 + 6, 20, { anchor: 'middle', g: 'irr' }),
      text('have the same energies', mid, H / 2 + 30, 13, { anchor: 'middle', g: 'irr' }),
      text('(no magnetism)', mid, H / 2 + 48, 13, { anchor: 'middle', g: 'irr' }),
    );
  return {
    prims,
    describe:
      `A ${n} x ${n} ${c === 'gamma' ? 'Gamma-centred' : 'Monkhorst-Pack'} mesh: ${f.total} k points in the square zone. ` +
      (sym === 'none'
        ? 'No symmetry is used, so every point is computed.'
        : `Using ${sym === 'full' ? 'the eight symmetries of the square and time reversal' : 'time reversal (k and -k give the same energies when there is no magnetism)'}, ` +
          `${f.total - f.irreducible} points fold onto a partner (folded ${fmt(100 * t, 0)} percent) and ${f.irreducible} remain.` +
          (sym === 'full' && t > 0.95 ? ' Beside each remaining point stands the size of its family.' : '')),
    readouts: [
      { label: 'mesh points', value: String(f.total) },
      { label: 'irreducible', value: String(f.irreducible) },
      { label: 'saving', value: `${fmt(f.total / f.irreducible, 1)} times fewer` },
    ],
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
      color: 'amber',
      label: 'mesh average',
      meaning: 'The average over every point of the mesh.',
      groups: ['mesh', 'zone'],
    },
    {
      id: 'irr',
      color: 'crimson',
      label: '$*k*$ in IBZ',
      meaning: 'One point per family, in the irreducible wedge of the zone.',
      groups: ['irr', 'wedge'],
    },
    {
      id: 'weight',
      color: 'ink',
      label: '$w_k$',
      meaning: 'How many mesh points the family holds, divided by the total: the weights add up to 1.',
      groups: ['row-weight', 'weight'],
    },
  ],
  views: [],
  lead: 'zone',
  art: [{ id: 'zone', title: 'The mesh in the square Brillouin zone', build: draw }],
  tables: [
    {
      id: 'weights',
      title: 'Irreducible points and weights',
      build(p) {
        const [n, c, sym] = params(p);
        const f = fold(n, c, sym);
        const shown = f.reps.slice(0, 10);
        return {
          columns: ['$*k*$ (fractions of $*b*_1$, $*b*_2$)', 'family size', 'weight'],
          rows: shown.map((r) => ({
            cells: [
              `(${fmt(f.q[r.index]![0], 3)}, ${fmt(f.q[r.index]![1], 3)})`,
              String(r.size),
              `${r.size}/${f.total}`,
            ],
            group: 'row-weight',
          })),
          ...(looked(p, f) >= 0 ? { hot: looked(p, f) } : {}),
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
      hold: 2600,
      terms: ['sum'],
    },
    {
      id: 'tr',
      narration:
        'Without magnetism, k and -k give the same energies (time reversal); in some magnetic crystals they do not. Turn each point onto its partner: 10 remain.',
      to: { sym: 'tr', fold: 1 },
      ms: 3200,
      hold: 2800,
      terms: ['irr'],
    },
    {
      id: 'families',
      narration:
        'The square also looks the same after turns by 90 degrees and mirrors. Points that these moves carry onto each other share a colour: 6 families in all.',
      to: { sym: 'full', fold: 0 },
      ms: 0,
      ease: 'cut',
      hold: 3600,
      terms: ['sum', 'irr'],
    },
    {
      id: 'full',
      narration:
        'Fold the square like paper: in half, in half again, and over the diagonal. The 16 points fold into 6, inside one eighth of the zone, and each counts as often as its family is large.',
      to: { fold: 1 },
      ms: 6000,
      ease: 'linear',
      hold: 5600,
      terms: ['irr', 'weight'],
    },
    {
      id: 'dense',
      narration: 'The saving grows with the mesh: an 8 x 8 mesh of 64 points needs only 15.',
      to: { n: 8 },
      ms: 0,
      ease: 'cut',
      hold: 6400,
      terms: ['irr', 'weight'],
    },
  ],
};
