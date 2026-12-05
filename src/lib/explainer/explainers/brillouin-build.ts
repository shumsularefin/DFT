// E22: building the first Brillouin zone (M17.5, D-177). In a 2D reciprocal lattice, draw the points G, then for the
// nearest ones the line halfway to each, at right angles to it (the Bragg line). The region around Gamma that no line
// cuts off is the first Brillouin zone: every k inside is closer to Gamma than to any other G. Its area is always
// (2 pi)^2 over the area of the real cell; tilting the lattice from square to hexagonal turns the square zone into a
// hexagon.
// @source S-036 (Ashcroft and Mermin: Wigner-Seitz cell of the reciprocal lattice, Bragg planes), S-050 (Kittel:
// construction of the first Brillouin zone)
import { fmt, labels, lines, points } from '../../viewer3d/kit';
import type { Layer, MeshLayer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

type V2 = [number, number];
const S = 2; // drawn units per 1/Angstrom
const TAU = 2 * Math.PI;

/** Reciprocal vectors of the 2D cell a1 = (a, 0), a2 = (a cos gamma, a sin gamma): b_i . a_j = 2 pi delta_ij. */
export function reciprocal2d(a: number, gammaDeg: number): [V2, V2] {
  const g = (gammaDeg * Math.PI) / 180;
  const a1: V2 = [a, 0];
  const a2: V2 = [a * Math.cos(g), a * Math.sin(g)];
  const det = a1[0] * a2[1] - a1[1] * a2[0];
  return [
    [(TAU * a2[1]) / det, (-TAU * a2[0]) / det],
    [(-TAU * a1[1]) / det, (TAU * a1[0]) / det],
  ];
}

export interface GPoint {
  n: V2;
  g: V2;
  len: number;
}

/** Nonzero G = n1 b1 + n2 b2 with |n_i| <= 2, nearest first (ties by angle, so the order is fixed). */
export function gList(b: [V2, V2]): GPoint[] {
  const out: GPoint[] = [];
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      if (!i && !j) continue;
      const g: V2 = [i * b[0][0] + j * b[1][0], i * b[0][1] + j * b[1][1]];
      out.push({ n: [i, j], g, len: Math.hypot(g[0], g[1]) });
    }
  const ang = (g: V2) => (Math.atan2(g[1], g[0]) + TAU) % TAU;
  return out.sort((p, q) => p.len - q.len || ang(p.g) - ang(q.g));
}

/** Keep the part of a polygon with k . G <= |G|^2 / 2 (Sutherland-Hodgman against one Bragg line). */
export function clip(poly: V2[], G: V2): V2[] {
  const c = (G[0] * G[0] + G[1] * G[1]) / 2;
  const f = (p: V2) => p[0] * G[0] + p[1] * G[1] - c;
  const out: V2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    const fp = f(p);
    const fq = f(q);
    if (fp <= 0) out.push(p);
    if (fp * fq < 0) {
      const t = fp / (fp - fq);
      out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  }
  return out;
}

/** The region around Gamma kept by the first `count` Bragg lines, inside a box of half-width `box`. */
export function zone(b: [V2, V2], count: number, box: number): V2[] {
  let poly: V2[] = [
    [-box, -box],
    [box, -box],
    [box, box],
    [-box, box],
  ];
  for (const p of gList(b).slice(0, count)) poly = clip(poly, p.g);
  return poly;
}

export function area(poly: V2[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    s += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(s) / 2;
}

const BOX = 2.6; // 1/Angstrom: the drawing window around Gamma

function build(p: Params) {
  const b = reciprocal2d(Number(p.a), Number(p.gamma));
  const count = Math.round(Number(p.lines));
  const gs = gList(b).filter((q) => Math.abs(q.g[0]) <= BOX && Math.abs(q.g[1]) <= BOX);
  const used = gList(b).slice(0, count);
  const poly = zone(b, count, BOX);
  const at = (v: V2, z = 0): Vec3 => [S * v[0], S * v[1], z];
  const fill: MeshLayer = {
    kind: 'mesh',
    group: 'zone',
    name: 'Region nearer Gamma than any G used so far',
    positions: [at([0, 0], 0.01), ...poly.map((v) => at(v, 0.01))].flatMap((q) => [...q]),
    indices: poly.flatMap((_, i) => [0, 1 + i, 1 + ((i + 1) % poly.length)]),
    color: 'accent',
    opacity: 0.35,
  };
  const bragg = used.map((q): [Vec3, Vec3] => {
    const m: V2 = [q.g[0] / 2, q.g[1] / 2];
    const d: V2 = [-q.g[1] / q.len, q.g[0] / q.len];
    const r = 2.2;
    return [at([m[0] - r * d[0], m[1] - r * d[1]], 0.02), at([m[0] + r * d[0], m[1] + r * d[1]], 0.02)];
  });
  const layers: Layer[] = [
    points([[0, 0, 0], ...gs.map((q) => at(q.g))], 'ink', 0.14, 'g', { name: 'Reciprocal lattice points G' }),
    lines(
      used.map((q): [Vec3, Vec3] => [[0, 0, 0.02], at(q.g, 0.02)]),
      'muted',
      'spokes',
      { name: 'From Gamma to each G used' },
    ),
    lines(bragg, 'neg', 'bragg', { name: 'Bragg lines, halfway to each G' }),
    fill,
    lines(
      poly.map((v, i): [Vec3, Vec3] => [at(v, 0.03), at(poly[(i + 1) % poly.length]!, 0.03)]),
      'accent',
      'edge',
      { name: 'Zone boundary' },
    ),
    labels([{ text: 'Gamma', at: [0.25, -0.35, 0.1] }], 'labels'),
  ];
  const closed = poly.every((v) => Math.abs(v[0]) < BOX - 1e-9 && Math.abs(v[1]) < BOX - 1e-9);
  const A = area(poly);
  return {
    layers,
    describe:
      `The reciprocal lattice of a cell with sides ${fmt(Number(p.a), 1)} Angstrom at ${fmt(Number(p.gamma), 0)} degrees, ` +
      `drawn as dots around Gamma at the centre. ${count} Bragg line${count === 1 ? '' : 's'} cut the plane halfway to the nearest ` +
      `points. ` +
      (closed
        ? `They close a ${poly.length}-sided region of area ${fmt(A, 3)} per square Angstrom: the first Brillouin zone.`
        : count
          ? 'The region around Gamma is not closed yet.'
          : 'No line is drawn yet.'),
    readouts: [
      { label: 'lines used', value: String(count) },
      { label: 'zone sides', value: closed ? String(poly.length) : 'open' },
      { label: 'zone area', value: closed ? `${fmt(A, 3)} 1/A^2` : 'open' },
    ],
    camera: { eye: [0, -0.01, 14] as Vec3, up: [0, 1, 0] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: S * BOX },
    axes: ['kx', 'ky', ''] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'brillouin-build',
  title: 'Building the Brillouin zone',
  summary:
    'Cut the plane halfway to each nearby reciprocal lattice point: what is left around Gamma is the first Brillouin zone.',
  badge: 'computed',
  sources: ['S-036', 'S-050'],
  params: [
    { kind: 'step', id: 'lines', label: 'Bragg lines drawn', min: 0, max: 8, value: 0, physics: true },
    {
      kind: 'slider',
      id: 'gamma',
      label: 'Angle between a1 and a2',
      min: 60,
      max: 90,
      step: 1,
      value: 90,
      unit: 'degree',
      digits: 0,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'a',
      label: 'Edge length a',
      min: 3,
      max: 6,
      step: 0.1,
      value: 4,
      unit: 'Angstrom',
      digits: 1,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=bz}{\text{BZ}} = \{\, \mathbf{k} : |\mathbf{k}| \le |\mathbf{k} - \htmlData{term=g}{\mathbf{G}}| \text{ for every } \mathbf{G} \,\}, \qquad \htmlData{term=area}{A_{\text{BZ}} = \frac{(2\pi)^2}{A_{\text{cell}}}}`,
  terms: [
    { id: 'g', label: 'G', meaning: 'A point of the reciprocal lattice.', groups: ['g', 'spokes'] },
    {
      id: 'bz',
      label: 'BZ',
      meaning:
        'The first Brillouin zone: every k closer to Gamma than to any other G. Its edges are the Bragg lines.',
      groups: ['zone', 'edge', 'bragg'],
    },
    {
      id: 'area',
      label: 'zone area',
      meaning: 'Always (2 pi)^2 divided by the area of the real cell, whatever the shape.',
      groups: ['zone'],
    },
  ],
  views: [{ id: 'main', title: 'Reciprocal lattice seen from above', build }],
  tables: [
    {
      id: 'used',
      title: 'Points used, nearest first',
      build(p) {
        const b = reciprocal2d(Number(p.a), Number(p.gamma));
        const count = Math.round(Number(p.lines));
        return {
          columns: ['G = n1 b1 + n2 b2', '|G| (1/A)', 'line at |G| / 2'],
          rows: gList(b)
            .slice(0, Math.max(count, 1))
            .map((q, i) => ({
              cells: [`(${q.n[0]}, ${q.n[1]})`, fmt(q.len, 3), i < count ? fmt(q.len / 2, 3) : 'next'],
              group: i === count - 1 ? 'row-new' : 'rows',
            })),
          caption:
            'The reciprocal lattice points used so far, ordered by distance from Gamma, with where each Bragg line sits.',
        };
      },
    },
  ],
  beats: [
    {
      id: 'points',
      narration:
        'Start from the reciprocal lattice: the dots G around Gamma. For a square cell they form a square grid.',
      to: { lines: 0, gamma: 90, a: 4 },
      ms: 0,
      hold: 1800,
      terms: ['g'],
    },
    {
      id: 'two',
      narration:
        'Draw the line halfway to each of the nearest points, at right angles to it. Keep only the side that holds Gamma.',
      to: { lines: 2 },
      ms: 0,
      ease: 'cut',
      hold: 2200,
      terms: ['g', 'bz'],
    },
    {
      id: 'square',
      narration:
        'Four lines close a square: the first Brillouin zone. Its area is 2.467 per square Angstrom, which is (2 pi)^2 over the 16 square Angstrom cell.',
      to: { lines: 4 },
      ms: 0,
      ease: 'cut',
      hold: 2600,
      terms: ['bz', 'area'],
    },
    {
      id: 'hex',
      narration:
        'Tilt the cell to 60 degrees, a hexagonal lattice, and use six lines: the zone becomes a hexagon of area 2.849, still (2 pi)^2 over the cell.',
      to: { gamma: 60, lines: 6 },
      ms: 2800,
      terms: ['bz', 'area'],
    },
  ],
};
