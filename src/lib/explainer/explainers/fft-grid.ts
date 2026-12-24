// E28: real space and reciprocal space by FFT (M17.7, D-177). A model density in a square cell is sampled on an
// N x N grid, the FFT grid of NGX x NGY points. Its discrete Fourier transform gives one coefficient per G vector, drawn
// as discs on the reciprocal grid: the big disc at G = 0 is the average density, the rest describe its ups and downs. An
// arrow walks over the G vectors and a side panel shows the wave each one stands for. Keeping only the G inside a circle and transforming back gives a smoothed density: what a plane-wave cutoff
// does. Parseval's rule says the squared coefficients add up to the mean square density, so the kept share is exact.
// @source S-068 (Numerical Recipes: the discrete Fourier transform and Parseval's theorem), S-113 (Payne et al.: FFTs
// between real and reciprocal space in plane-wave codes), S-019 (VASP wiki: NGX, NGY, NGZ)
import { grown, seconds, smooth } from '../../figure/board';
import { arrow2, dot2, line, rect, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { fmt } from '../../viewer3d/kit';
import type { Params } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const A = 4; // cell edge, Angstrom
const ATOMS = [
  { x: 0, y: 0, z: 4, w: 0.45 },
  { x: A / 2, y: A / 2, z: 2, w: 0.7 },
];

/** The model density (electrons per square Angstrom): normalised Gaussians, periodic images summed. */
export function density(x: number, y: number): number {
  let s = 0;
  for (const a of ATOMS)
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const dx = x - a.x - i * A;
        const dy = y - a.y - j * A;
        s += (a.z / (2 * Math.PI * a.w * a.w)) * Math.exp(-(dx * dx + dy * dy) / (2 * a.w * a.w));
      }
  return s;
}

export interface Coeff {
  m: number;
  n: number;
  re: number;
  im: number;
}

const tables = new Map<number, { cos: number[]; sin: number[] }>();
/** cos and sin of 2 pi q / N: on the grid every phase is one of these N values. */
function table(N: number) {
  let t = tables.get(N);
  if (!t) {
    const q = Array.from({ length: N }, (_, i) => (2 * Math.PI * i) / N);
    tables.set(N, (t = { cos: q.map(Math.cos), sin: q.map(Math.sin) }));
  }
  return t;
}

const cache = new Map<number, { grid: number[]; c: Coeff[] }>();

/** Density on the N x N grid and its discrete Fourier coefficients c(m, n) = (1/N^2) sum rho e^{-2 pi i (m i + n j) / N}. */
export function transform(N: number): { grid: number[]; c: Coeff[] } {
  const hit = cache.get(N);
  if (hit) return hit;
  const grid: number[] = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) grid.push(density((A * i) / N, (A * j) / N));
  const c: Coeff[] = [];
  const h = N / 2;
  const { cos, sin } = table(N);
  for (let n = -h; n < h; n++)
    for (let m = -h; m < h; m++) {
      let re = 0;
      let im = 0;
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const q = (((m * i + n * j) % N) + N) % N;
          re += grid[i + N * j]! * cos[q]!;
          im -= grid[i + N * j]! * sin[q]!;
        }
      c.push({ m, n, re: re / (N * N), im: im / (N * N) });
    }
  const out = { grid, c };
  cache.set(N, out);
  return out;
}

/** Coefficients inside the cutoff circle |(m, n)| <= g. */
export const kept = (N: number, g: number) => transform(N).c.filter((k) => Math.hypot(k.m, k.n) <= g + 1e-9);

/** Share of sum |c|^2 inside the cutoff (Parseval: the total is the mean of rho^2 over the grid). */
export function keptShare(N: number, g: number): number {
  const all = transform(N).c.reduce((s, k) => s + k.re * k.re + k.im * k.im, 0);
  return kept(N, g).reduce((s, k) => s + k.re * k.re + k.im * k.im, 0) / all;
}

/** The density rebuilt from the kept coefficients, at any point. */
export function rebuilt(cs: Coeff[], x: number, y: number): number {
  let s = 0;
  for (const k of cs) {
    const ph = (2 * Math.PI * (k.m * x + k.n * y)) / A;
    s += k.re * Math.cos(ph) - k.im * Math.sin(ph);
  }
  return s;
}

/** The same sum on the N x N grid, each coefficient times a weight, by table. */
export function rebuiltGrid(N: number, cs: readonly Coeff[], weight: (k: Coeff) => number): Float64Array {
  const { cos, sin } = table(N);
  const out = new Float64Array(N * N);
  for (const k of cs) {
    const w = weight(k);
    if (w <= 0) continue;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const q = (((k.m * i + k.n * j) % N) + N) % N;
        out[i + N * j]! += w * (k.re * cos[q]! - k.im * sin[q]!);
      }
  }
  return out;
}

const size = (k: Coeff) => Math.hypot(k.re, k.im);

/** The G vectors the arrow visits: the strongest first, one of each pair G and -G. */
function tour(N: number, g: number): Coeff[] {
  return kept(N, g)
    .filter((k) => k.n > 0 || (k.n === 0 && k.m >= 0))
    .sort((a, b) => size(b) - size(a) || Math.hypot(a.m, a.n) - Math.hypot(b.m, b.n))
    .slice(0, 9);
}

function active(p: Params): Coeff {
  const t = tour(Number(p.N), smooth(p, 'stage') > 1 ? Number(p.gmax) : 8);
  return t[Math.floor(seconds(p) / 1.6) % t.length]!;
}

const signed = (v: number) => String(v).replace('-', '−');

function draw(p: Params) {
  const N = Number(p.N);
  const st = smooth(p, 'stage');
  const g = Number(p.gmax);
  const { grid, c } = transform(N);
  const cut = st > 1;
  const cs = kept(N, g);
  // a coefficient fades in over the last bit before the circle takes it, so the surface moves without a jump
  const z = cut
    ? rebuiltGrid(N, c, (k) => Math.min(1, Math.max(0, (g - Math.hypot(k.m, k.n)) / 0.08 + 1)))
    : grid;
  const out: Prim[] = [];

  // left: the density as a solid sheet over the cell, one node per point of the FFT grid. The cell is shown shifted by a
  // quarter of its edge, so both atoms are whole.
  const CX = 146;
  const u = 8 * (16 / N);
  const v = 4 * (16 / N);
  const at = (i: number, j: number) => z[((i + (3 * N) / 4) % N) + N * ((j + (3 * N) / 4) % N)]!;
  const P = (i: number, j: number, h = at(i, j)): [number, number] => [
    CX + (i - j) * u,
    222 + (i + j) * v - 50 * h,
  ];
  const top = 3.2;
  const surf = cut ? 'back' : 'rho';
  for (let s = 0; s <= 2 * N - 2; s++)
    for (let i = Math.max(0, s - N + 1); i <= Math.min(N - 1, s); i++) {
      const j = s - i;
      const q = [...P(i, j), ...P(i + 1, j), ...P(i + 1, j + 1), ...P(i, j + 1)];
      const h = (at(i, j) + at(i + 1, j) + at(i + 1, j + 1) + at(i, j + 1)) / 4;
      out.push(
        { k: 'path', p: q, closed: true, fill: 'teal', stroke: 'teal', w: 0.6, g: surf },
        {
          k: 'path',
          p: q,
          closed: true,
          fill: 'paper',
          stroke: 'teal',
          w: 0.8,
          op: 0.6 * Math.max(0, 1 - Math.sqrt(Math.max(0, h) / top)) + 0.08,
          g: surf,
        },
      );
    }
  // the two front walls give the sheet a body
  for (const side of [0, 1]) {
    const rim: number[] = [];
    for (let i = 0; i <= N; i++) rim.push(...(side ? P(N, i) : P(i, N)));
    const [a, b] = side ? [P(N, 0, 0), P(N, N, 0)] : [P(0, N, 0), P(N, N, 0)];
    const wall = [...rim, b[0], b[1] + 12, a[0], a[1] + 12];
    out.push(
      { k: 'path', p: wall, closed: true, fill: 'teal', stroke: 'ink', w: 1.2, g: surf },
      { k: 'path', p: wall, closed: true, fill: 'paper', op: side ? 0.18 : 0.4, g: surf },
    );
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const [x, y] = P(i, j);
      out.push({ k: 'circle', x, y, r: 1.35, fill: 'ink', op: 0.75, g: 'grid' });
    }
  if (st < 1) {
    // the transform is a sum over every grid point: a marker reads them row after row
    const q = Math.floor(seconds(p) * 26) % (N * N);
    out.push(dot2(...P(q % N, Math.floor(q / N)), 5.5, 'amber', { g: 'grid' }));
  }
  if (!cut) {
    const [x1, y1] = P(N / 4, N / 4);
    const [x2, y2] = P((3 * N) / 4, (3 * N) / 4);
    out.push(
      text('sharp atom', x1 + 22, y1 + 14, 14, { g: surf }),
      text('soft atom', x2, y2 - 8, 14, { anchor: 'middle', halo: true, g: surf }),
    );
  }
  const edge = P(N, N / 2, 0);
  out.push(
    text(`${A} Å, ${N} points`, edge[0] + 4, edge[1] + 34, 14),
    text('real space, $rho(r)$', CX, 24, 16, { anchor: 'middle', weight: 600, fill: 'teal' }),
  );

  // right: one disc per G vector, its area the size of the coefficient
  const GX = 446;
  const GY = 214;
  const d = 256 / N;
  out.push(
    text('reciprocal space, $c(G)$', GX, 24, 16, { anchor: 'middle', weight: 600, fill: 'blue' }),
    rect(GX - 136, GY - 136, 272, 272, { stroke: 'muted', w: 1 }),
    line(GX - 136, GY, GX + 136, GY, 'muted', 0.8),
    line(GX, GY - 136, GX, GY + 136, 'muted', 0.8),
    text('$G_x$', GX + 134, GY + 154, 14, { anchor: 'end' }),
    text('$G_y$', GX - 144, GY - 122, 14, { anchor: 'end' }),
  );
  if (cut)
    out.push(
      { k: 'circle', x: GX, y: GY, r: g * d, fill: 'crimson', op: 0.13, g: 'cut' },
      { k: 'circle', x: GX, y: GY, r: g * d, stroke: 'crimson', w: 3, g: 'cut' },
    );
  const c0 = 0.375;
  for (const k of c) {
    const far = Math.hypot(k.m, k.n);
    const on = grown((st > 1 ? 99 : st * 14) - far, 0);
    if (on <= 0) continue;
    const inside = !cut || far <= g + 1e-9;
    out.push({
      k: 'circle',
      x: GX + k.m * d,
      y: GY - k.n * d,
      r: Math.max(1.4, 10.5 * (16 / N) * Math.sqrt(size(k) / c0)) * on,
      fill: inside ? 'blue' : 'muted',
      ...(inside && size(k) > 0.01 ? { stroke: 'ink' as const, w: 1 } : {}),
      op: inside ? 1 : 0.5,
      g: inside ? 'coeffs' : 'dropped',
    });
  }
  if (st >= 1) {
    const k = active(p);
    const [x, y] = [GX + k.m * d, GY - k.n * d];
    out.push(...arrow2(GX, GY, x, y, 'crimson', 3.2, { g: 'pick' }), {
      k: 'circle',
      x,
      y,
      r: 12,
      stroke: 'crimson',
      w: 2.6,
      g: 'pick',
    });
  } else if (st <= 0) out.push(text('?', GX, GY + 16, 48, { anchor: 'middle', fill: 'muted', halo: true }));
  if (cut)
    out.push(
      text(`${cs.length} of ${N * N} kept`, GX, GY + 154, 15, {
        anchor: 'middle',
        fill: 'crimson',
        weight: 600,
        g: 'cut',
      }),
    );

  // the two directions of the transform
  const go = Math.min(1, st * 2);
  out.push(
    ...arrow2(256, 60, 302, 60, 'ink', 4.5, { g: 'fft', op: 0.25 + 0.75 * go }),
    text('FFT', 276, 48, 14, { anchor: 'middle', weight: 600, g: 'fft', op: 0.25 + 0.75 * go }),
  );
  if (cut)
    out.push(
      ...arrow2(302, 372, 236, 372, 'crimson', 4.5, { g: 'cut' }),
      text('and back', 270, 393, 14, { anchor: 'middle', weight: 600, fill: 'crimson', g: 'cut' }),
    );

  return {
    prims: out,
    describe:
      `Left, a model density in a 4 Angstrom square cell, a sheet with one node per point of the ${N} by ${N} FFT grid.` +
      (st >= 1
        ? ` Right, its Fourier transform: ${N * N} coefficients, one disc per G vector, area by size; the one at G = 0 is the average, ${fmt(c.find((k) => !k.m && !k.n)!.re, 3)} electrons per square Angstrom.`
        : ' The reciprocal side is still empty.') +
      (cut
        ? ` Only the ${cs.length} inside the circle of radius ${fmt(g, 1)} are kept; they carry ${fmt(100 * keptShare(N, g), 1)} percent of the weight, and the sheet is the density rebuilt from them.`
        : ''),
    readouts: [
      { label: 'grid', value: `${N} x ${N}` },
      { label: 'G kept', value: cut ? `${cs.length} of ${N * N}` : `${N * N}` },
      { label: 'weight kept', value: cut ? `${fmt(100 * keptShare(N, g), 1)} %` : '100 %' },
    ],
  };
}

/** The plane wave of the G vector under the arrow, over the same (shifted) cell. */
function drawWave(p: Params, { H }: { W: number; H: number }) {
  const on = smooth(p, 'stage') >= 1;
  const k = active(p);
  const M = 14;
  const L = H - 26;
  const s = L / M;
  const X0 = 14;
  const Y0 = 13;
  const out: Prim[] = [];
  if (on)
    for (let j = 0; j < M; j++)
      for (let i = 0; i < M; i++) {
        const x = ((i + 0.5) / M - 0.25) * 2 * Math.PI;
        const y = ((j + 0.5) / M - 0.25) * 2 * Math.PI;
        const w = Math.cos(k.m * x + k.n * y);
        if (Math.abs(w) > 0.04)
          out.push(
            rect(X0 + i * s, Y0 + L - (j + 1) * s, s + 0.4, s + 0.4, {
              fill: w > 0 ? 'orange' : 'blue',
              op: 0.9 * Math.abs(w),
              g: 'pick',
            }),
          );
      }
  out.push(rect(X0, Y0, L, L, { stroke: 'ink', w: 1.4 }));
  const x = X0 + L + 14;
  if (on)
    out.push(
      text(`$G$ = (${signed(k.m)}, ${signed(k.n)})`, x, 40, 16, { fill: 'crimson', weight: 600, g: 'pick' }),
      text('in 2$pi$/$a$', x, 58, 13, { fill: 'muted' }),
      text(`$c$ = ${fmt(k.re, 3)}`, x, 92, 16, { fill: 'blue', weight: 600, g: 'coeffs' }),
      rect(x, 120, 13, 13, { fill: 'orange' }),
      text('crest', x + 19, 131, 13),
      rect(x, 142, 13, 13, { fill: 'blue' }),
      text('trough', x + 19, 153, 13),
    );
  else out.push(text('no $G$ yet', X0 + L / 2, Y0 + L / 2 + 5, 14, { anchor: 'middle', fill: 'muted' }));
  return {
    prims: out,
    describe: on
      ? `The plane wave of the picked G vector (${k.m}, ${k.n}), drawn over the cell; the density holds ${fmt(k.re, 3)} of it.`
      : 'The wave of one G vector will be drawn here after the transform.',
  };
}

const shares = new Map<number, [number, number][]>();
function shareCurve(N: number): [number, number][] {
  let hit = shares.get(N);
  if (!hit) {
    hit = Array.from({ length: 161 }, (_, i): [number, number] => [i / 20, 100 * keptShare(N, i / 20)]);
    shares.set(N, hit);
  }
  return hit;
}

export const explainer: ExplainerDef = {
  id: 'fft-grid',
  title: 'Real space and reciprocal space',
  summary:
    'The FFT turns the density on its grid into one coefficient per G vector and back; a cutoff keeps only the G inside a circle.',
  badge: 'toy-model',
  banner:
    'A model density of two smeared atoms in a 2D cell. The transform and the cutoff are computed exactly.',
  sources: ['S-068', 'S-113', 'S-019'],
  params: [
    { kind: 'step', id: 'stage', label: 'Stage', min: 0, max: 2, value: 0, physics: true },
    {
      kind: 'slider',
      id: 'gmax',
      label: 'Cutoff radius (in units of 2 pi / a)',
      min: 1,
      max: 8,
      step: 0.1,
      value: 8,
      digits: 1,
      physics: true,
    },
    {
      kind: 'select',
      id: 'N',
      label: 'Grid points per side',
      options: [
        { value: '8', label: '8' },
        { value: '16', label: '16' },
        { value: '24', label: '24' },
      ],
      value: '16',
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=c}{c(\mathbf{G})} = \frac{1}{N}\htmlData{term=sum}{\sum_{\mathbf{r}}}\, \htmlData{term=rho}{\rho(\mathbf{r})}\, e^{-i\mathbf{G}\cdot\mathbf{r}}, \qquad \htmlData{term=cut}{|\mathbf{G}| \le G_{\text{cut}}}`,
  terms: [
    {
      id: 'rho',
      color: 'teal',
      label: 'rho(r)',
      meaning: 'The density, known on the points of the FFT grid.',
      groups: ['rho', 'back'],
    },
    {
      id: 'sum',
      color: 'amber',
      label: 'sum over r',
      meaning: 'A sum over the NGX x NGY grid points.',
      groups: ['grid'],
    },
    {
      id: 'c',
      color: 'blue',
      label: 'c(G)',
      meaning: 'One Fourier coefficient per G vector: how much of that wave the density holds.',
      groups: ['coeffs', 'fft', 'pick'],
    },
    {
      id: 'cut',
      color: 'crimson',
      label: 'cutoff',
      meaning: 'Only the G inside the circle are kept, like an energy cutoff.',
      groups: ['cut', 'dropped', 'share'],
    },
  ],
  views: [],
  lead: 'pair',
  art: [
    { id: 'pair', title: 'Density and its Fourier coefficients', build: draw },
    { id: 'wave', title: 'The wave of the picked $G$', build: drawWave },
  ],
  plots: [
    {
      id: 'share',
      title: 'Weight inside the circle',
      build(p) {
        const N = Number(p.N);
        const g = Number(p.gmax);
        const cut = smooth(p, 'stage') > 1;
        const now = 100 * keptShare(N, g);
        return {
          xLabel: '$G_cut$ (2$pi$/$a$)',
          yLabel: 'weight kept (%)',
          xRange: [0, 8],
          yRange: [0, 105],
          series: [{ id: 'share', label: '', points: shareCurve(N), color: 'blue', fill: true }],
          markers: cut
            ? [
                { id: 'cut', x: g, color: 'crimson' },
                { id: 'cut', x: g, y: now, label: `${fmt(now, 1)} %`, color: 'crimson' },
              ]
            : [],
          describe:
            'The share of the squared coefficients inside a circle, against its radius: it climbs in steps and is almost complete by radius 4.' +
            (cut ? ` At radius ${fmt(g, 1)} it is ${fmt(now, 1)} percent.` : ''),
        };
      },
    },
  ],
  beats: [
    {
      id: 'real',
      narration:
        'The density of two smeared atoms in a 4 Å cell, known only on a 16 by 16 grid: the FFT grid, NGX by NGY. The transform will read every point of it.',
      to: { stage: 0, gmax: 8, N: '16' },
      ms: 0,
      hold: 5000,
      terms: ['rho', 'sum'],
    },
    {
      id: 'fft',
      narration:
        'The FFT turns the 256 numbers into 256 coefficients, one per G vector. The big disc at G = 0 is the average density, 0.375 electrons per square Å; every other disc says how much of one wave the density holds.',
      to: { stage: 1 },
      ms: 2600,
      hold: 8000,
      terms: ['c'],
    },
    {
      id: 'cut',
      narration:
        'Keep only the G inside a circle of radius 2 and transform back. 13 coefficients carry 89.4 percent of the weight; the rebuilt density is smoother and loses the sharp peak.',
      to: { stage: 2, gmax: 2 },
      ms: 6000,
      hold: 4200,
      terms: ['cut', 'rho'],
    },
    {
      id: 'wider',
      narration:
        'Widen the circle to radius 5 and the sharp atom comes back: 81 coefficients keep more than 99.99 percent of the weight.',
      to: { gmax: 5 },
      ms: 5000,
      hold: 4600,
      terms: ['cut', 'c', 'rho'],
    },
  ],
};
