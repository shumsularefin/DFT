// E22: building the first Brillouin zone (M17.5, D-177). In a 2D reciprocal lattice, draw the points G, then for the
// nearest ones the line halfway to each, at right angles to it (the Bragg line). The region around Gamma that no line
// cuts off is the first Brillouin zone: every k inside is closer to Gamma than to any other G. Its area is always
// (2 pi)^2 over the area of the real cell; tilting the lattice from square to hexagonal turns the square zone into a
// hexagon.
// The plane is drawn solid: each line cuts a piece off and the piece slides away. A point k then wanders in what is left,
// with its distance to Gamma and to the nearest other G written beside it.
// @source S-036 (Ashcroft and Mermin: Wigner-Seitz cell of the reciprocal lattice, Bragg planes), S-050 (Kittel:
// construction of the first Brillouin zone)
import { grown, seconds, smooth } from '../../figure/board';
import { arrow2, line, rect, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { fmt } from '../../viewer3d/kit';
import type { Params } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

type V2 = [number, number];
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

const BOX = 2.35; // 1/Angstrom: half the height of the drawn part of the plane around Gamma

/** The wandering k: a slow loop that comes close to the edge of the zone (0.9 of the way out) and never leaves it. */
export function probe(b: [V2, V2], count: number, t: number): { k: V2; near: GPoint } {
  const gs = gList(b);
  const a = 0.5 + 0.55 * t;
  const d: V2 = [Math.cos(a), Math.sin(a)];
  // distance from Gamma to the zone edge in the direction d
  const edge = Math.min(
    ...gs.slice(0, count).map((q) => {
      const c = (q.g[0] * d[0] + q.g[1] * d[1]) / q.len;
      return c > 1e-6 ? q.len / 2 / c : Infinity;
    }),
  );
  const r = edge * (0.62 + 0.28 * Math.sin(0.9 * t));
  const k: V2 = [r * d[0], r * d[1]];
  const far = (q: GPoint) => Math.hypot(k[0] - q.g[0], k[1] - q.g[1]);
  return { k, near: gs.reduce((m, q) => (far(q) < far(m) ? q : m)) };
}

function draw(p: Params, { W, H }: { W: number; H: number }) {
  const b = reciprocal2d(Number(p.a), Number(p.gamma));
  const count = Math.round(Number(p.lines));
  const raw = Math.max(count, smooth(p, 'lines'));
  const s = (H / 2 - 10) / BOX;
  const bx = (W / 2 - 10) / s;
  const at = (v: V2): [number, number] => [W / 2 + v[0] * s, H / 2 - v[1] * s];
  const flat = (poly: V2[]) => poly.flatMap(at);
  const inBox = (v: V2, m = 0.06) => Math.abs(v[0]) <= bx - m && Math.abs(v[1]) <= BOX - m;
  const gs = gList(b);
  const prims: Prim[] = [];

  let poly: V2[] = [
    [-bx, -BOX],
    [bx, -BOX],
    [bx, BOX],
    [-bx, BOX],
  ];
  const cuts: Prim[] = [];
  const spokes: Prim[] = [];
  gs.slice(0, Math.ceil(raw - 1e-9)).forEach((q, i) => {
    const x = Math.min(1, raw - i);
    const reach = grown(x / 0.35, 0); // the arrow to G
    const slide = grown((x - 0.3) / 0.35, 0); // the line across it
    const off = grown((x - 0.6) / 0.4, 0); // the piece cut off
    const u: V2 = [q.g[0] / q.len, q.g[1] / q.len];
    const rest = clip(poly, q.g);
    if (off < 1) {
      const back: V2[] = clip(
        poly.map((v): V2 => [q.g[0] - v[0], q.g[1] - v[1]]),
        q.g,
      ).map((v) => [q.g[0] - v[0] + u[0] * 0.5 * off, q.g[1] - v[1] + u[1] * 0.5 * off]);
      if (back.length > 2)
        cuts.push({ k: 'path', p: flat(back), closed: true, fill: 'amber', op: 0.85 * (1 - off), g: 'zone' });
    }
    if (rest.length > 2) poly = rest;
    const m: V2 = [q.g[0] / 2, q.g[1] / 2];
    const r = 1.45 * slide;
    spokes.push(
      ...arrow2(W / 2, H / 2, ...at([q.g[0] * reach, q.g[1] * reach]), 'blue', 1.8, { g: 'spokes' }),
    );
    if (slide > 0) {
      spokes.push(
        line(
          ...at([m[0] + r * u[1], m[1] - r * u[0]]),
          ...at([m[0] - r * u[1], m[1] + r * u[0]]),
          'crimson',
          2.4,
          {
            g: 'bragg',
          },
        ),
      );
      // the small square that marks the right angle
      const e = 0.11;
      const c = (f: number, g: number): V2 => [
        m[0] - f * e * u[0] + g * e * u[1],
        m[1] - f * e * u[1] - g * e * u[0],
      ];
      spokes.push({
        k: 'path',
        p: flat([c(1, 0), c(1, 1), c(0, 1)]),
        stroke: 'ink',
        w: 1.2,
        op: slide,
        g: 'bragg',
      });
    }
  });
  const closed = count > 0 && poly.every((v) => inBox(v, 1e-6));
  prims.push(
    { k: 'path', p: flat(poly), closed: true, fill: 'amber', op: 0.85, g: 'zone' },
    ...cuts,
    { k: 'path', p: flat(poly), closed: true, stroke: 'ink', w: closed ? 2.2 : 1.2, g: 'edge' },
    ...spokes,
  );

  const near: Prim[] = [];
  if (closed && raw - count < 1e-9 && Number(p.lines) === smooth(p, 'lines')) {
    const { k, near: q } = probe(b, count, seconds(p));
    const [kx, ky] = at(k);
    const [gx, gy] = at(q.g);
    const d0 = Math.hypot(...k);
    const d1 = Math.hypot(k[0] - q.g[0], k[1] - q.g[1]);
    near.push(
      line(kx, ky, gx, gy, 'purple', 2.6, { dash: [6, 4], g: 'near' }),
      line(W / 2, H / 2, kx, ky, 'crimson', 4, { g: 'near' }),
      { k: 'circle', x: kx, y: ky, r: 7, fill: 'crimson', stroke: 'ink', w: 1, ball: true, g: 'near' },
      text('$*k*$', kx + (20 * k[0]) / d0, ky - (20 * k[1]) / d0 + 6, 18, {
        anchor: 'middle',
        fill: 'crimson',
        halo: true,
        g: 'near',
      }),
      rect(8, 8, 176, 74, { fill: 'paper', g: 'near' }),
      text(`|$*k*$| = ${fmt(d0)}`, 16, 30, 16, { fill: 'crimson', halo: true, g: 'near' }),
      text(`|$*k*$ − $*G*$| = ${fmt(d1)}`, 16, 52, 16, { fill: 'purple', halo: true, g: 'near' }),
      text(d1 >= d0 ? 'Γ is the nearest point' : 'another G is nearer', 16, 74, 13, {
        halo: true,
        g: 'near',
      }),
    );
  }
  const used = new Set(gs.slice(0, Math.ceil(raw - 1e-9)));
  for (const q of gs) {
    if (!inBox(q.g)) continue;
    const [x, y] = at(q.g);
    prims.push({
      k: 'circle',
      x,
      y,
      r: used.has(q) ? 9 : 7.5,
      fill: used.has(q) ? 'blue' : 'muted',
      stroke: 'ink',
      w: 1,
      ball: true,
      g: 'g',
    });
  }
  const first = gs[0]!;
  const [fx, fy] = at(first.g);
  prims.push(
    { k: 'circle', x: W / 2, y: H / 2, r: 9, fill: 'ink', stroke: 'ink', ball: true, g: 'g' },
    text('$Gamma$', W / 2 - 13, H / 2 + 24, 19, { anchor: 'middle', halo: true, g: 'g' }),
    text('$*G*$', fx + 13, fy + 22, 18, { fill: 'blue', halo: true, g: 'g' }),
    ...near,
  );
  const A = area(poly);
  return {
    prims,
    describe:
      `The reciprocal lattice of a cell with sides ${fmt(Number(p.a), 1)} Å at ${fmt(Number(p.gamma), 0)} degrees, ` +
      `drawn as balls around Gamma at the centre. ${count} Bragg line${count === 1 ? '' : 's'} cut the plane halfway to the nearest ` +
      `points. ` +
      (closed
        ? `They leave a solid ${poly.length}-sided region of area ${fmt(A, 3)} per square Å: the first Brillouin zone.`
        : count
          ? 'The region around Gamma is not closed yet.'
          : 'No line is drawn yet, so the whole plane is still filled.'),
    readouts: [
      { label: 'lines used', value: String(count) },
      { label: 'zone sides', value: closed ? String(poly.length) : 'open' },
      { label: 'zone area', value: closed ? `${fmt(A, 3)} 1/Å^2` : 'open' },
    ],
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
      unit: 'Å',
      digits: 1,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=bz}{\text{BZ}} = \{\, \mathbf{k} : |\mathbf{k}| \le |\mathbf{k} - \htmlData{term=g}{\mathbf{G}}| \text{ for every } \mathbf{G} \,\}, \qquad \htmlData{term=area}{A_{\text{BZ}} = \frac{(2\pi)^2}{A_{\text{cell}}}}`,
  terms: [
    {
      id: 'g',
      color: 'blue',
      label: '$*G*$',
      meaning: 'A point of the reciprocal lattice.',
      groups: ['g', 'spokes'],
    },
    {
      id: 'bz',
      color: 'crimson',
      label: 'BZ',
      meaning:
        'The first Brillouin zone: every k closer to Gamma than to any other G. Its edges are the Bragg lines.',
      groups: ['edge', 'bragg', 'near'],
    },
    {
      id: 'area',
      color: 'amber',
      label: 'zone area',
      meaning: 'Always (2 pi)^2 divided by the area of the real cell, whatever the shape.',
      groups: ['zone'],
    },
  ],
  views: [],
  lead: 'plane',
  art: [{ id: 'plane', title: 'The reciprocal lattice, cut line by line', build: draw }],
  tables: [
    {
      id: 'used',
      title: 'Points used, nearest first',
      build(p) {
        const b = reciprocal2d(Number(p.a), Number(p.gamma));
        const count = Math.round(Number(p.lines));
        return {
          columns: ['$*G* = n_1 *b*_1 + n_2 *b*_2$', '|$*G*$| (1/Å)', 'line at |$*G*$| / 2'],
          rows: gList(b)
            .slice(0, Math.max(count, 1))
            .map((q, i) => ({
              cells: [`(${q.n[0]}, ${q.n[1]})`, fmt(q.len, 3), i < count ? fmt(q.len / 2, 3) : 'next'],
              group: i === count - 1 ? 'row-new' : 'rows',
            })),
          ...(count > 0 ? { hot: count - 1 } : {}),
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
        'Start from the reciprocal lattice: the points G around Gamma. For a square cell they form a square grid. The whole plane is still filled.',
      to: { lines: 0, gamma: 90, a: 4 },
      ms: 0,
      hold: 2600,
      terms: ['g'],
    },
    {
      id: 'two',
      narration:
        'Go to a nearest point, stop halfway, and cut the plane at right angles. Everything beyond the cut is nearer to that G, so it falls away.',
      to: { lines: 2 },
      ms: 5200,
      ease: 'linear',
      hold: 1200,
      terms: ['g', 'bz'],
    },
    {
      id: 'square',
      narration:
        'Four cuts leave a square: the first Brillouin zone. Any k inside is nearer to Gamma than to every other G. Its area is 2.467 per square Å, which is (2 pi)^2 over the 16 square Å cell.',
      to: { lines: 4 },
      ms: 4400,
      ease: 'linear',
      hold: 6000,
      terms: ['bz', 'area'],
    },
    {
      id: 'hex',
      narration:
        'Tilt the cell to 60 degrees, a hexagonal lattice, and use six lines: the zone becomes a hexagon of area 2.849, still (2 pi)^2 over the cell.',
      to: { gamma: 60, lines: 6 },
      ms: 3400,
      ease: 'out',
      hold: 6400,
      terms: ['bz', 'area'],
    },
  ],
};
