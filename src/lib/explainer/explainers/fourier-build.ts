// E18: building a function from plane waves (M17.4, D-171). A sharp bump repeated in every cell (like the density near an
// atom) is rebuilt from plane waves e^{iGx}, G = 2 pi n / a, smallest |G| first. The coefficients of a periodic Gaussian
// are exact: c_G = (w sqrt(2 pi) / a) exp(-G^2 w^2 / 2). Stopping at |G| <= G_max is the plane-wave cutoff, ENCUT.
// @source S-049 (Martin: periodic functions as sums of plane waves e^{iG.r}; the cutoff), S-031 (hbar^2/2m)
import { kineticEnergy } from '../../physics/planewaves';
import { curve, fmt, labels } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn } from '../plot';
import type { ExplainerDef } from '../types';

export const A = 6; // cell length, Angstrom
export const N_MAX = 12; // largest n in G = 2 pi n / a
const G1 = (2 * Math.PI) / A;
const XR = 1.5 * A; // drawn half range: three cells
const FAN = 0.6;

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

function build(p: Params) {
  const nMax = Math.round(Number(p.n));
  const w = Number(p.w);
  const xs = Array.from({ length: 361 }, (_, i) => -XR + (2 * XR * i) / 360);
  const parts: Layer[] = [];
  for (let n = 0; n <= nMax; n++) {
    const c = coefficient(n, w) * (n === 0 ? 1 : 2);
    parts.push(
      curve(
        xs.map((x): Vec3 => [x, 1.4 + FAN * n, c * Math.cos(n * G1 * x)]),
        'muted',
        'parts',
        { name: n === 0 ? 'G = 0 (average)' : `G = ${n} x 2 pi / a` },
      ),
    );
  }
  const err = maxError(nMax, w);
  const layers: Layer[] = [
    ...parts,
    curve(
      xs.map((x): Vec3 => [x, 0, target(x, w)]),
      'ink',
      'target',
      { name: 'Target' },
    ),
    curve(
      xs.map((x): Vec3 => [x, 0, partialSum(x, nMax, w)]),
      'pos',
      'sum',
      { name: 'Sum of plane waves', tube: 0.04 },
    ),
    labels(
      [
        { text: 'sum and target', at: [-XR - 1, 0, 0.5] },
        { text: `${waveCount(nMax)} plane waves`, at: [-XR - 1, 1.4 + FAN * nMax, 0] },
      ],
      'labels',
    ),
  ];
  return {
    layers,
    describe:
      `Three cells of length ${A} Angstrom with a bump of width ${fmt(w)} Angstrom in each (black), and in orange the sum of ` +
      `${waveCount(nMax)} plane waves, G from 0 to ${nMax} times 2 pi / a. Behind it each wave is drawn with its weight. ` +
      `The largest error over a cell is ${fmt(err, 3)}; this set of waves is what an ENCUT of ${fmt(encutFor(nMax), 0)} eV keeps.`,
    readouts: [
      { label: 'plane waves', value: String(waveCount(nMax)) },
      { label: 'ENCUT (hbar^2 G_max^2 / 2m)', value: `${fmt(encutFor(nMax), 0)} eV` },
      { label: 'largest error', value: fmt(err, 3) },
    ],
    camera: { eye: [-5, -20, 10] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 3.5, 0.4] as Vec3, radius: 11 },
    axes: ['x (A)', 'G (fan)', 'value'] as [string, string, string],
  };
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
      unit: 'Angstrom',
      digits: 2,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=psi}{f(x)} = \htmlData{term=sum}{\sum_{G}} \htmlData{term=c}{c_G}\,\htmlData{term=wave}{e^{iGx}}, \qquad \htmlData{term=cutoff}{\frac{\hbar^2 G^2}{2m} \le E_{\mathrm{cut}}}`,
  terms: [
    {
      id: 'psi',
      label: 'f(x)',
      meaning: 'The function being built: black is the target, orange the sum so far.',
      groups: ['target', 'sum', 'sum-plot'],
    },
    { id: 'sum', label: 'sum over G', meaning: 'Add the waves behind, point by point.', groups: ['parts'] },
    {
      id: 'c',
      label: 'c_G',
      meaning: 'How much of each wave goes in: the bars. A sharp bump needs large G.',
      groups: ['coeffs'],
    },
    {
      id: 'wave',
      label: 'e^{iGx}',
      meaning: 'One plane wave that fits the cell: G is 2 pi n / a.',
      groups: ['parts'],
    },
    {
      id: 'cutoff',
      label: 'cutoff',
      meaning: 'Keep only waves whose kinetic energy is below ENCUT: the dashed line on the bars.',
      groups: ['cutoff'],
    },
  ],
  views: [{ id: 'main', title: 'Plane waves adding up', build }],
  plots: [
    {
      id: 'coeffs',
      title: 'Weights c_G',
      build(p) {
        const nMax = Math.round(Number(p.n));
        const w = Number(p.w);
        const bars = [];
        for (let n = -N_MAX; n <= N_MAX; n++)
          if (Math.abs(n) <= nMax)
            bars.push({ id: 'coeffs', x: n * G1, y: coefficient(n, w), color: 'accent' as const });
        return {
          xLabel: 'G (1/A)',
          yLabel: 'c_G',
          xRange: [-(N_MAX + 0.5) * G1, (N_MAX + 0.5) * G1],
          yRange: [0, 0.35],
          series: [
            {
              id: 'coeffs-all',
              label: 'all weights',
              points: sampleFn(
                (g) => ((w * Math.sqrt(2 * Math.PI)) / A) * Math.exp(-g * g * w * w * 0.5),
                -(N_MAX + 0.5) * G1,
                (N_MAX + 0.5) * G1,
                200,
              ),
              color: 'muted',
              dashed: true,
            },
          ],
          bars,
          markers: [{ id: 'cutoff', x: (nMax + 0.5) * G1, label: 'cutoff', color: 'neg' }],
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
        const nMax = Math.round(Number(p.n));
        const w = Number(p.w);
        const pts: [number, number][] = [];
        for (let n = 0; n <= N_MAX; n++) pts.push([waveCount(n), maxError(n, w)]);
        return {
          xLabel: 'plane waves',
          yLabel: 'largest error',
          xRange: [0, waveCount(N_MAX) + 1],
          yRange: [0, 1.05],
          series: [{ id: 'error', label: 'error', points: pts, color: 'pos' }],
          markers: [{ id: 'sum-plot', x: waveCount(nMax), y: maxError(nMax, w), label: 'now', color: 'ink' }],
          describe:
            `The largest error over a cell falls as waves are added, from ${fmt(maxError(0, w))} with one wave to ` +
            `${fmt(maxError(N_MAX, w), 3)} with ${waveCount(N_MAX)}. Now: ${waveCount(nMax)} waves, error ` +
            `${fmt(maxError(nMax, w), 3)}.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'average',
      narration:
        'The target is a bump repeated in every cell, like the electron density near each atom. Start with one wave, G = 0: it is only the average.',
      to: { n: 0, w: 0.3 },
      ms: 0,
      hold: 2000,
      terms: ['psi', 'wave'],
    },
    {
      id: 'add',
      narration:
        'Add the plane waves that fit the cell, smallest G first. Each one corrects the shape a little more: the sum sharpens toward the bump.',
      to: { n: 4 },
      ms: 3600,
      ease: 'linear',
      terms: ['sum', 'c'],
    },
    {
      id: 'more',
      narration:
        'With 25 waves the sum matches the bump closely. Stopping at a largest G is the cutoff: here an ENCUT of 602 eV, set by hbar squared G squared over 2m.',
      to: { n: N_MAX },
      ms: 4000,
      ease: 'linear',
      terms: ['cutoff', 'c'],
    },
    {
      id: 'sharper',
      narration:
        'Now make the bump sharper, like the density of a tightly bound electron. Its weights reach much larger G, and the same 25 waves miss the peak: a harder pseudopotential needs a higher ENCUT.',
      to: { w: 0.12 },
      ms: 2800,
      terms: ['c', 'cutoff'],
    },
  ],
};
