// E28: real space and reciprocal space by FFT (M17.7, D-177). A model density in a square cell is sampled on an
// N x N grid, the FFT grid of NGX x NGY points. Its discrete Fourier transform gives one coefficient per G vector, drawn
// as columns on the reciprocal grid: the big column at G = 0 is the average density, the rest describe its ups and
// downs. Keeping only the G inside a circle and transforming back gives a smoothed density: what a plane-wave cutoff
// does. Parseval's rule says the squared coefficients add up to the mean square density, so the kept share is exact.
// @source S-068 (Numerical Recipes: the discrete Fourier transform and Parseval's theorem), S-113 (Payne et al.: FFTs
// between real and reciprocal space in plane-wave codes), S-019 (VASP wiki: NGX, NGY, NGZ)
import { arrows, fmt, labels, lines, points, surfaceLayer } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const A = 4; // cell edge, Angstrom
const ATOMS = [
  { x: 0, y: 0, z: 4, w: 0.45 },
  { x: A / 2, y: A / 2, z: 2, w: 0.7 },
];
const RX = -5.2; // centre of the real-space panel
const GX = 5.2; // centre of the reciprocal panel
const DZ = 0.9; // drawn height per electron per square Angstrom
const CZ = 9; // drawn height per unit of |c|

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

const cache = new Map<number, { grid: number[]; c: Coeff[] }>();

/** Density on the N x N grid and its discrete Fourier coefficients c(m, n) = (1/N^2) sum rho e^{-2 pi i (m i + n j) / N}. */
export function transform(N: number): { grid: number[]; c: Coeff[] } {
  const hit = cache.get(N);
  if (hit) return hit;
  const grid: number[] = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) grid.push(density((A * i) / N, (A * j) / N));
  const c: Coeff[] = [];
  const h = N / 2;
  for (let n = -h; n < h; n++)
    for (let m = -h; m < h; m++) {
      let re = 0;
      let im = 0;
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const ph = (-2 * Math.PI * (m * i + n * j)) / N;
          re += grid[i + N * j]! * Math.cos(ph);
          im += grid[i + N * j]! * Math.sin(ph);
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

function build(p: Params) {
  const N = Number(p.N);
  const stage = Math.round(Number(p.stage));
  const g = Number(p.gmax);
  const { grid, c } = transform(N);
  const h = A / 2;
  const layers: Layer[] = [];
  const cs = kept(N, g);
  if (stage < 2)
    layers.push(
      surfaceLayer(
        (x, y) => DZ * Math.min(4, density(x - RX + h, y + h)),
        [RX - h, RX + h],
        [-h, h],
        40,
        40,
        {
          group: 'rho',
          name: 'The density in real space',
          colormap: 'sequential',
          opacity: 0.75,
        },
      ),
    );
  else
    layers.push(
      surfaceLayer(
        (x, y) => DZ * Math.min(4, rebuilt(cs, x - RX + h, y + h)),
        [RX - h, RX + h],
        [-h, h],
        40,
        40,
        {
          group: 'back',
          name: 'The density rebuilt from the kept G',
          colormap: 'sequential',
          opacity: 0.75,
        },
      ),
    );
  layers.push(
    points(
      grid.map(
        (v, k) => [RX - h + (A * (k % N)) / N, -h + (A * Math.floor(k / N)) / N, DZ * Math.min(4, v)] as Vec3,
      ),
      'ink',
      0.06,
      'grid',
      { name: `The ${N} by ${N} FFT grid` },
    ),
  );
  if (stage >= 1) {
    const step = 4.6 / N;
    const col = (k: Coeff): [Vec3, Vec3] => {
      const x = GX + k.m * step;
      const y = k.n * step;
      return [
        [x, y, 0],
        [x, y, CZ * Math.sqrt(Math.hypot(k.re, k.im))],
      ];
    };
    const inside = stage >= 2 ? cs : c;
    const outside = stage >= 2 ? c.filter((k) => Math.hypot(k.m, k.n) > g + 1e-9) : [];
    layers.push(
      lines(inside.map(col), 'accent', 'coeffs', { name: 'Fourier coefficients |c(G)|, one per G vector' }),
    );
    if (outside.length)
      layers.push(lines(outside.map(col), 'muted', 'dropped', { name: 'Coefficients outside the cutoff' }));
    layers.push(
      arrows([[RX + h + 0.4, 0, 1.2]], [[GX - RX - 2 * h - 2.4, 0, 0]], 'muted', 'fft', {
        name: 'FFT',
        thickness: 0.04,
      }),
    );
    if (stage >= 2) {
      const ring: [Vec3, Vec3][] = [];
      for (let k = 0; k < 64; k++) {
        const a = (2 * Math.PI * k) / 64;
        const b = (2 * Math.PI * (k + 1)) / 64;
        ring.push([
          [GX + g * step * Math.cos(a), g * step * Math.sin(a), 0.02],
          [GX + g * step * Math.cos(b), g * step * Math.sin(b), 0.02],
        ]);
      }
      layers.push(lines(ring, 'neg', 'cut', { name: 'The cutoff circle' }));
    }
  }
  layers.push(
    labels(
      [
        { text: 'real space', at: [RX, h + 0.8, 0] },
        ...(stage >= 1 ? [{ text: 'reciprocal space', at: [GX, h + 0.8, 0] as Vec3 }] : []),
      ],
      'labels',
    ),
  );
  return {
    layers,
    describe:
      `A model density in a 4 Angstrom square cell sampled on a ${N} by ${N} grid.` +
      (stage >= 1
        ? ` Its Fourier transform gives ${N * N} coefficients, drawn as columns; the one at G = 0 is the average, ${fmt(transform(N).c.find((k) => !k.m && !k.n)!.re, 3)} electrons per square Angstrom.`
        : '') +
      (stage >= 2
        ? ` Only the ${cs.length} inside the circle of radius ${fmt(g, 1)} are kept; they carry ${fmt(100 * keptShare(N, g), 1)} percent of the weight, and the density rebuilt from them is smoother.`
        : ''),
    readouts: [
      { label: 'grid', value: `${N} x ${N}` },
      { label: 'G kept', value: stage >= 2 ? `${cs.length} of ${N * N}` : `${N * N}` },
      { label: 'weight kept', value: stage >= 2 ? `${fmt(100 * keptShare(N, g), 1)} %` : '100 %' },
    ],
    camera: { eye: [0, -13, 9] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 1] as Vec3, radius: 9 },
    axes: ['', '', ''] as [string, string, string],
  };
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
      label: 'rho(r)',
      meaning: 'The density, known on the points of the FFT grid.',
      groups: ['rho', 'back'],
    },
    { id: 'sum', label: 'sum over r', meaning: 'A sum over the NGX x NGY grid points.', groups: ['grid'] },
    {
      id: 'c',
      label: 'c(G)',
      meaning: 'One Fourier coefficient per G vector: how much of that wave the density holds.',
      groups: ['coeffs', 'fft'],
    },
    {
      id: 'cut',
      label: 'cutoff',
      meaning: 'Only the G inside the circle are kept, like an energy cutoff.',
      groups: ['cut', 'dropped'],
    },
  ],
  views: [{ id: 'main', title: 'Density and its Fourier coefficients', build }],
  beats: [
    {
      id: 'real',
      narration:
        'The density of two smeared atoms in a 4 Angstrom cell, known only on a 16 by 16 grid: the FFT grid, NGX by NGY.',
      to: { stage: 0, gmax: 8, N: '16' },
      ms: 0,
      hold: 2200,
      terms: ['rho', 'sum'],
    },
    {
      id: 'fft',
      narration:
        'The FFT turns the 256 numbers into 256 coefficients, one per G vector. The tall column at G = 0 is the average density, 0.375 electrons per square Angstrom.',
      to: { stage: 1 },
      ms: 0,
      ease: 'cut',
      hold: 2800,
      terms: ['c'],
    },
    {
      id: 'cut',
      narration:
        'Keep only the G inside a circle of radius 2 and transform back. 13 coefficients carry 89.4 percent of the weight; the rebuilt density is smoother and loses the sharp peak.',
      to: { stage: 2, gmax: 2 },
      ms: 2400,
      terms: ['cut', 'rho'],
    },
    {
      id: 'wider',
      narration:
        'Widen the circle to radius 5 and the sharp atom comes back: 81 coefficients keep more than 99.99 percent of the weight.',
      to: { gmax: 5 },
      ms: 2400,
      terms: ['cut', 'c'],
    },
  ],
};
