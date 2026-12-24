// E18: building a function from plane waves (M17.4, D-177). A sharp bump repeated in every cell (like the density near an
// atom) is rebuilt from plane waves e^{iGx}, G = 2 pi n / a, smallest |G| first. The coefficients of a periodic Gaussian
// are exact: c_G = (w sqrt(2 pi) / a) exp(-G^2 w^2 / 2). Stopping at |G| <= G_max is the plane-wave cutoff, ENCUT.
// @source S-049 (Martin: periodic functions as sums of plane waves e^{iG.r}; the cutoff), S-031 (hbar^2/2m)
import { smooth } from '../../figure/board';
import { curtain } from '../../figure/shapes3d';
import { kineticEnergy } from '../../physics/planewaves';
import { arrows, curve, fmt, labels, lines } from '../../viewer3d/kit';
import type { Color, Layer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn } from '../plot';
import type { ExplainerDef } from '../types';

export const A = 6; // cell length, Angstrom
export const N_MAX = 12; // largest n in G = 2 pi n / a
const G1 = (2 * Math.PI) / A;
const X0 = -A / 2; // two whole cells are drawn, with a bump at x = 0 and at x = a
const X1 = 1.5 * A;
const HIGH = 3.8; // drawn height of the value 1 in the sum
const TALL = 2; // the waves that wait are drawn this many times higher than the sum
const WAITING = 4; // how many of them are shown
const BAR = 3; // distance from the sum to the cutoff bar
const FRONT = 5.2; // and to the first wave behind it
const RIGHT = 2.9; // where the names on the right end
const LANE = 2.3; // distance between waiting waves

/** The target: Gaussians of width w at every lattice point m a. */
export function target(x: number, w: number): number {
  let s = 0;
  for (let m = -4; m <= 4; m++) s += Math.exp(-((x - m * A) ** 2) / (2 * w * w));
  return s;
}

/** Exact Fourier coefficient of the target for G = 2 pi n / a (the same for +G and -G). */
export const coefficient = (n: number, w: number): number =>
  ((w * Math.sqrt(2 * Math.PI)) / A) * Math.exp(-((n * G1) ** 2) * w * w * 0.5);

/** The sum over |n| <= nMax (real, since the target is even). */
export function partialSum(x: number, nMax: number, w: number): number {
  let s = coefficient(0, w);
  for (let n = 1; n <= nMax; n++) s += 2 * coefficient(n, w) * Math.cos(n * G1 * x);
  return s;
}

/** The sum on its way from one n to the next: the last pair of waves counts for the fraction of v beyond a whole number. */
export function growingSum(x: number, v: number, w: number): number {
  const n = Math.floor(v + 1e-9);
  const part = Math.max(0, v - n);
  const s = partialSum(x, n, w);
  return part > 1e-9 ? s + part * 2 * coefficient(n + 1, w) * Math.cos((n + 1) * G1 * x) : s;
}

/** Largest error of the sum over one cell. */
export function maxError(nMax: number, w: number, samples = 241): number {
  let e = 0;
  for (let i = 0; i < samples; i++) {
    const x = -A / 2 + (A * i) / (samples - 1);
    e = Math.max(e, Math.abs(target(x, w) - partialSum(x, nMax, w)));
  }
  return e;
}

/** ENCUT (eV) that keeps exactly the waves with |n| <= nMax: hbar^2 G_max^2 / 2m. */
export const encutFor = (nMax: number): number => kineticEnergy(nMax * G1);

/** Number of plane waves in the sum: G = 0 and the pairs +G, -G. */
export const waveCount = (nMax: number): number => 2 * nMax + 1;

/** Points along x for the sum: close together at the bumps, wide apart between them. */
const XS: number[] = (() => {
  const cell = [
    0, 0.04, 0.08, 0.12, 0.17, 0.23, 0.3, 0.38, 0.47, 0.58, 0.7, 0.85, 1, 1.2, 1.45, 1.7, 2, 2.3, 2.65, 3,
  ];
  const one = [
    ...cell
      .slice(1)
      .reverse()
      .map((x) => -x),
    ...cell,
  ];
  return [...one, ...one.slice(1).map((x) => x + A)];
})();

/** A curve with a solid body down to its zero line; in two rows if `rows`, so the edge keeps its line. */
function body(
  pts: Vec3[],
  line: Color,
  fill: Color,
  group: string,
  name: string,
  px: number,
  rows = false,
  base = 0,
): Layer[] {
  const down = (q: Vec3): Vec3 => [q[0], q[1], base];
  const mid = (q: Vec3): Vec3 => [q[0], q[1], q[2] * 0.75];
  const o = { opacity: 1, max: 200 };
  return [
    { ...curtain(pts, rows ? mid : down, fill, group, o), name },
    ...(rows ? [curtain(pts.map(mid), down, fill, group, o)] : []),
    curve(
      pts.map((q): Vec3 => [q[0], q[1] - 0.06, q[2]]),
      line,
      group,
      { name, px },
    ),
  ];
}

function build(p: Params) {
  const v = smooth(p, 'n');
  const w = Number(p.w);
  const nMax = Math.round(Number(p.n));
  const n0 = Math.floor(v + 1e-9); // the last wave that is fully in
  const coming = Math.max(0, v - n0); // how far the next one has come
  const wave = (n: number, y: number, tall: number, up = 0): Vec3[] => {
    const m = 2 * n * (n < 4 ? 14 : n < 9 ? 8 : 6);
    return Array.from({ length: m + 1 }, (_, i) => {
      const x = X0 + ((X1 - X0) * i) / m;
      return [x, y, up + HIGH * tall * 2 * coefficient(n, w) * Math.cos(n * G1 * x)];
    });
  };
  const layers: Layer[] = [];
  for (let k = 1; k <= WAITING + 1; k++) {
    const n = n0 + k;
    const place = k - 1 - coming; // 0 is the front of the queue
    const name = `G = ${n} x 2 pi / a`;
    if (k === 1) {
      // the next wave: it waits in front, then passes the bar and melts into the sum
      const up = 1.2 * Math.sin(Math.PI * coming);
      const left = Math.min(1, 4 * (1 - coming));
      const pts = wave(n, FRONT * (1 - coming) + 0.2, (TALL + (1 - TALL) * coming) * left, up);
      layers.push(...body(pts, 'rust', '#dd7f68', 'next', name, 2.6, false, up));
    } else {
      const seen = k > WAITING ? coming : 1; // the last one rises as the queue moves up
      if (seen > 0.02)
        layers.push(
          ...body(wave(n, FRONT + LANE * place, TALL * seen), 'amber', '#efca6e', 'waiting', name, 2.2),
        );
    }
  }
  const err = maxError(nMax, w);
  const xs = XS;
  const sum = xs.map((x): Vec3 => [x, 0, HIGH * growingSum(x, v, w)]);
  const aim = xs.map((x): Vec3 => [x, 0, HIGH * target(x, w)]);
  const peak = growingSum(0, v, w);
  const back = FRONT + LANE * (WAITING - 1);
  layers.push(
    lines(
      [
        [
          [X0 - 0.3, BAR, 0],
          [X1 + 0.3, BAR, 0],
        ],
      ],
      'crimson',
      'cutoff',
      { name: 'Cutoff', px: 6 },
    ),
    labels(
      [
        { text: 'cutoff', at: [X1 + RIGHT, BAR, 0.1], color: 'crimson', size: 18, anchor: 'end' },
        {
          text: `${fmt(encutFor(nMax), 0)} eV`,
          at: [X1 + RIGHT, BAR, -0.9],
          color: 'crimson',
          size: 18,
          anchor: 'end',
        },
      ],
      'cutoff',
    ),
    ...body(sum, 'pos', '#f0a062', 'sum', 'Sum of plane waves', 3.4, true),
    // the part of the target that the sum does not reach yet
    {
      ...curtain(
        aim.map((q, i): Vec3 => [q[0], 0, Math.max(q[2], sum[i]![2])]),
        (q) => [q[0], 0, HIGH * growingSum(q[0], v, w)],
        '#3fa3a5',
        'target',
        { opacity: 1, max: 200 },
      ),
      name: 'Still missing',
    },
    curve(
      aim.map((q): Vec3 => [q[0], -0.1, q[2]]),
      'teal',
      'target',
      { name: 'Target', px: 2.8 },
    ),
    labels(
      [
        { text: 'left out', at: [X1 + RIGHT, back - LANE, 0], color: 'amber', size: 18, anchor: 'end' },
        {
          text: `(${TALL}× high)`,
          at: [X1 + RIGHT, back - LANE, -1],
          color: 'amber',
          size: 15,
          anchor: 'end',
        },
      ],
      'waiting',
    ),
    labels([{ text: 'target', at: [X1 + RIGHT, 0, 0.9], color: 'teal', size: 18, anchor: 'end' }], 'target'),
    labels([{ text: 'sum', at: [X1 + RIGHT, 0, -0.2], color: 'pos', size: 18, anchor: 'end' }], 'sum'),
  );
  if (1 - peak > 0.06)
    layers.push(
      arrows([[-1, -0.1, HIGH * peak]], [[0, 0, HIGH * (1 - peak)]], 'teal', 'target', {
        name: 'Still missing',
        px: 3,
      }),
      labels(
        [
          {
            text: 'missing',
            at: [-1.2, -0.1, (HIGH * (1 + peak)) / 2],
            color: 'teal',
            size: 16,
            anchor: 'end',
          },
        ],
        'target',
      ),
    );
  return {
    layers,
    describe:
      `Two cells of length ${A} Angstrom. In front, in orange, the sum of ${waveCount(nMax)} plane waves, G from 0 to ` +
      `${nMax} times 2 pi / a. In teal, the target, a bump of width ${fmt(w)} Angstrom in each cell: solid where the sum ` +
      `does not reach it. Behind the crimson cutoff bar stand the next ${WAITING} waves, which are left out, each with its ` +
      `weight and drawn ${TALL} times higher than the sum; +G and -G are drawn as one. The largest error over a cell is ` +
      `${fmt(err, 3)}; this set of waves is what an ENCUT of ${fmt(encutFor(nMax), 0)} eV keeps.`,
    readouts: [
      { label: 'plane waves', value: String(waveCount(nMax)) },
      { label: 'ENCUT', value: `${fmt(encutFor(nMax), 0)} eV` },
      { label: 'largest error', value: fmt(err, 3) },
    ],
    camera: { eye: [0.6, -14, 11] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [4.9, 5.4, 0.5] as Vec3, radius: 10.2 },
    axes: ['x (Å)', 'G', 'value'] as [string, string, string],
  };
}

/** The error after each step, for one width: asked for on every frame, so the last answer is kept. */
let known: { w: number; pts: [number, number][] } | undefined;
function errorCurve(w: number): [number, number][] {
  if (known?.w !== w)
    known = { w, pts: Array.from({ length: N_MAX + 1 }, (_, n) => [waveCount(n), maxError(n, w)]) };
  return known.pts;
}

export const explainer: ExplainerDef = {
  id: 'fourier-build',
  title: 'Building a function from plane waves',
  summary:
    'Any periodic function is a sum of plane waves; keeping only the waves up to a cutoff is what ENCUT does.',
  badge: 'computed',
  sources: ['S-049', 'S-031'],
  params: [
    {
      kind: 'step',
      id: 'n',
      label: 'Largest G (in units of 2 pi / a)',
      min: 0,
      max: N_MAX,
      value: 0,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'w',
      label: 'Width of the bump',
      min: 0.1,
      max: 0.8,
      step: 0.01,
      value: 0.3,
      unit: 'Å',
      digits: 2,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=psi}{f(x)} = \htmlData{term=sum}{\sum_{G}} \htmlData{term=c}{c_G}\,\htmlData{term=wave}{e^{iGx}}, \qquad \htmlData{term=cutoff}{\frac{\hbar^2 G^2}{2m} \le E_{\mathrm{cut}}}`,
  terms: [
    {
      id: 'psi',
      color: 'teal',
      label: '$f(x)$',
      meaning: 'The function to build: the teal bump in every cell. Solid teal is what the sum still misses.',
      groups: ['target'],
    },
    {
      id: 'sum',
      color: 'orange',
      label: '$Σ_G$',
      meaning: 'Add waves point by point: the orange sum in front holds every wave let through so far.',
      groups: ['sum'],
    },
    {
      id: 'c',
      color: 'amber',
      label: '$c_G$',
      meaning:
        'How much of each wave goes in: the bars. The waves left out are drawn twice as high as the sum, so you can see them.',
      groups: ['coeffs', 'waiting'],
    },
    {
      id: 'wave',
      color: 'rust',
      label: '$e^{iGx}$',
      meaning: 'One plane wave that fits the cell a whole number of times. The next one to join is marked.',
      groups: ['next'],
    },
    {
      id: 'cutoff',
      color: 'crimson',
      label: '$E_{cut}$',
      meaning:
        'Keep only waves whose kinetic energy is below ENCUT: the bar that holds the other waves back.',
      groups: ['cutoff'],
    },
  ],
  views: [{ id: 'main', title: 'Waves let through into the sum', build, sway: 4 }],
  plots: [
    {
      id: 'coeffs',
      title: 'Weights',
      build(p) {
        const v = smooth(p, 'n');
        const nMax = Math.round(Number(p.n));
        const next = Math.floor(v + 1e-9) + 1; // the wave that joins now
        const w = Number(p.w);
        const xMax = (N_MAX + 1) * G1;
        return {
          xLabel: '$G$ (per Å)',
          yLabel: 'weight $c_G$',
          xRange: [-xMax, xMax],
          yRange: [0, 0.14],
          series: [
            {
              id: 'coeffs-all',
              label: 'all weights',
              points: sampleFn(
                (g) => ((w * Math.sqrt(2 * Math.PI)) / A) * Math.exp(-g * g * w * w * 0.5),
                -xMax,
                xMax,
                120,
              ),
              color: 'muted',
              dashed: true,
            },
          ],
          bars: Array.from({ length: 2 * N_MAX + 1 }, (_, i) => {
            const n = Math.abs(i - N_MAX);
            return {
              id: 'coeffs',
              x: (i - N_MAX) * G1,
              y: coefficient(n, w) * Math.min(1, Math.max(0, v - n + 1)),
              color: (n === next ? 'rust' : 'amber') as Color,
            };
          }),
          markers: [
            { id: 'cutoff', x: -(v + 0.5) * G1, color: 'crimson' },
            { id: 'cutoff', x: (v + 0.5) * G1, label: 'cutoff', color: 'crimson' },
          ],
          describe:
            `The weights kept, ${waveCount(nMax)} bars at G = 2 pi n / a for |n| up to ${nMax}, under the dashed curve of ` +
            `all weights. A bump of width ${fmt(w)} Angstrom has weights that fall to 1 percent of the first by ` +
            `G = ${fmt(Math.sqrt((2 * Math.log(100)) / (w * w)))} per Angstrom.`,
        };
      },
    },
    {
      id: 'error',
      title: 'Largest error against waves kept',
      build(p) {
        const v = smooth(p, 'n');
        const nMax = Math.round(Number(p.n));
        const w = Number(p.w);
        const pts = errorCurve(w);
        const n = Math.min(N_MAX, Math.floor(v + 1e-9));
        const next = pts[Math.min(N_MAX, n + 1)]!;
        const at = pts[n]!;
        return {
          xLabel: 'plane waves',
          yLabel: 'largest error',
          xRange: [0, waveCount(N_MAX) + 1],
          yRange: [0, 1.05],
          series: [{ id: 'error', label: 'error', points: pts, color: 'rust' }],
          markers: [
            {
              id: 'error',
              x: at[0] + (v - n) * (next[0] - at[0]),
              y: at[1] + (v - n) * (next[1] - at[1]),
              label: 'now',
              color: 'rust',
            },
          ],
          describe:
            `The largest error over a cell falls as waves are added, from ${fmt(pts[0]![1])} with one wave to ` +
            `${fmt(pts[N_MAX]![1], 3)} with ${waveCount(N_MAX)}. Now: ${waveCount(nMax)} waves, error ` +
            `${fmt(pts[nMax]![1], 3)}.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'average',
      narration:
        'The target, in teal, is a bump repeated in every cell, like the electron density near each atom. So far the sum in front has one wave, G = 0. It is flat: only the average.',
      to: { n: 0, w: 0.3 },
      ms: 0,
      hold: 4600,
      terms: ['psi', 'sum'],
    },
    {
      id: 'first',
      narration:
        'The other waves that fit the cell wait behind a bar, the cutoff. Raise it a little and the longest one comes through: the sum rises at the atoms and sinks between them.',
      to: { n: 1 },
      ms: 3600,
      hold: 2800,
      terms: ['wave', 'cutoff'],
    },
    {
      id: 'add',
      narration:
        'Let more waves in, smallest G first, each with its own weight. The solid teal is what the sum still misses, and it shrinks with every wave.',
      to: { n: 4 },
      ms: 7200,
      ease: 'linear',
      hold: 2800,
      terms: ['c', 'psi'],
    },
    {
      id: 'more',
      narration:
        'With 25 waves the sum fills the bump, and the waves left out are almost flat: they no longer matter. This cutoff is an ENCUT of 602 eV, set by hbar squared G squared over 2m.',
      to: { n: N_MAX },
      ms: 9600,
      ease: 'linear',
      hold: 4200,
      terms: ['cutoff', 'sum'],
    },
    {
      id: 'sharper',
      narration:
        'Now make the bump sharper, like the density of a tightly bound electron. The waves left out grow, and the same 25 waves miss the peak: a harder pseudopotential needs a higher ENCUT.',
      to: { w: 0.12 },
      ms: 4000,
      hold: 4800,
      terms: ['c', 'psi'],
    },
  ],
};
