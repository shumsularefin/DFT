// E7: a plane wave and its wave vector (M17.4, D-177). The real part of psi = exp(i (k.r - omega t)) is drawn as a
// corrugated sheet over a square of the plane; crest lines on the floor mark k.r - omega t = 2 pi n; the k arrow, the point r
// and the wavelength bracket are the terms of the equation. A 1D cut along k shows Re psi and Im psi with the same point.
// @source S-047 (free particle, plane wave e^{ikx}, lambda = 2 pi / k), S-049 (plane waves e^{i k.r} in solids)
import { arrows, atoms, fmt, labels, lines, surfaceLayer } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn } from '../plot';
import type { ExplainerDef } from '../types';

const H = 5; // half side of the square, Angstrom
const FLOOR = -1.6; // height of the floor drawings
const ARROW = 2; // drawn length of k per 1/Angstrom

export interface PlaneWaveState {
  k: Vec3;
  kmag: number;
  lambda: number;
  /** Probe point r and its phase k.r - omega t, wrapped into [0, 2 pi). */
  r: Vec3;
  phase: number;
  /** Signed distances along k of the crest lines that cross the square. */
  crests: number[];
}

const TAU = 2 * Math.PI;

/** The numbers every panel draws, from the parameters. Pure and tested. */
export function planeWave(p: Params): PlaneWaveState {
  const kmag = Number(p.kmag);
  const th = (Number(p.angle) * Math.PI) / 180;
  const dir: Vec3 = [Math.cos(th), Math.sin(th), 0];
  const k: Vec3 = [kmag * dir[0], kmag * dir[1], 0];
  const lambda = TAU / kmag;
  const shift = TAU * Number(p.t); // omega t, as a fraction of a period
  const d = Number(p.d);
  const r: Vec3 = [d * dir[0], d * dir[1], 0];
  const phase = (((kmag * d - shift) % TAU) + TAU) % TAU;
  // crest: kmag * s - shift = 2 pi n, so s = (2 pi n + shift) / kmag, within the square's reach along k
  const reach = H * (Math.abs(dir[0]) + Math.abs(dir[1]));
  const crests: number[] = [];
  for (let n = Math.ceil((-reach * kmag - shift) / TAU); (TAU * n + shift) / kmag <= reach; n++)
    crests.push((TAU * n + shift) / kmag);
  return { k, kmag, lambda, r, phase, crests };
}

/** The part of the line {x : x . u = s} inside the square |x|, |y| <= H, or null. */
export function clipToSquare(u: Vec3, s: number): [Vec3, Vec3] | null {
  const perp: Vec3 = [-u[1], u[0], 0];
  const base: Vec3 = [s * u[0], s * u[1], 0];
  let lo = -Infinity;
  let hi = Infinity;
  for (const i of [0, 1]) {
    const b = base[i]!;
    const q = perp[i]!;
    if (Math.abs(q) < 1e-12) {
      if (Math.abs(b) > H) return null;
      continue;
    }
    const a1 = (-H - b) / q;
    const a2 = (H - b) / q;
    lo = Math.max(lo, Math.min(a1, a2));
    hi = Math.min(hi, Math.max(a1, a2));
  }
  if (!(hi > lo)) return null;
  return [
    [base[0] + lo * perp[0], base[1] + lo * perp[1], FLOOR],
    [base[0] + hi * perp[0], base[1] + hi * perp[1], FLOOR],
  ];
}

function build(p: Params) {
  const s = planeWave(p);
  const u: Vec3 = [s.k[0] / s.kmag, s.k[1] / s.kmag, 0];
  const shift = TAU * Number(p.t);
  const re = (x: number, y: number) => Math.cos(s.k[0] * x + s.k[1] * y - shift);
  const crestSegs = s.crests.map((c) => clipToSquare(u, c)).filter((x): x is [Vec3, Vec3] => !!x);
  // the wavelength bracket: between the first two crests at or beyond the origin
  const c0 = s.crests.find((c) => c >= -1e-9) ?? s.crests[0]!;
  const a: Vec3 = [c0 * u[0], c0 * u[1], FLOOR + 0.05];
  const lam: Vec3 = [s.lambda * u[0], s.lambda * u[1], 0];
  const layers: Layer[] = [
    surfaceLayer(re, [-H, H], [-H, H], 60, 60, {
      group: 'wave',
      name: 'Re psi (sheet)',
      colormap: 'diverging',
    }),
    lines(crestSegs, 'pos', 'crests', { name: 'Crests (phase 2 pi n)' }),
    arrows([[0, 0, FLOOR]], [[s.k[0] * ARROW, s.k[1] * ARROW, 0]], 'accent', 'k', {
      name: 'Wave vector k',
      thickness: 0.05,
    }),
    arrows([a], [lam], 'ink', 'lambda', { name: 'Wavelength', thickness: 0.03 }),
    arrows([[0, 0, FLOOR]], [[s.r[0], s.r[1], 0]], 'neg', 'r', { name: 'Position r', thickness: 0.035 }),
    atoms([[s.r[0], s.r[1], Math.cos(s.kmag * Number(p.d) - shift)]], 0.22, 'neg', 'probe', {
      name: 'psi at r',
    }),
    labels(
      [
        { text: 'k', at: [s.k[0] * ARROW * 1.08, s.k[1] * ARROW * 1.08, FLOOR + 0.3] },
        { text: `lambda = ${fmt(s.lambda)} A`, at: [a[0] + lam[0] / 2, a[1] + lam[1] / 2, FLOOR - 0.45] },
      ],
      'labels',
    ),
  ];
  const deg = Number(p.angle);
  return {
    layers,
    describe:
      `A plane wave over a 10 by 10 Angstrom square. The sheet's height is the real part of psi; orange crest lines on the ` +
      `floor mark where it peaks. The wave vector k has length ${fmt(s.kmag)} per Angstrom and points ${fmt(deg, 0)} degrees ` +
      `from x, so the crests stand at right angles to it, ${fmt(s.lambda)} Angstrom apart. The point r is ` +
      `${fmt(Number(p.d))} Angstrom along k, where the phase k.r minus omega t is ${fmt(s.phase)} radians.`,
    readouts: [
      { label: '|k|', value: `${fmt(s.kmag)} 1/A` },
      { label: 'lambda = 2 pi / |k|', value: `${fmt(s.lambda)} A` },
      { label: 'phase at r', value: `${fmt(s.phase)} rad` },
    ],
    camera: { eye: [9, -13, 9] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 7.6 },
    axes: ['x (A)', 'y (A)', 'Re psi'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'plane-wave',
  title: 'A plane wave and its wave vector',
  summary:
    'The wave vector k points across the crests, and its length sets how close they are: lambda = 2 pi / |k|.',
  badge: 'computed',
  sources: ['S-047', 'S-049'],
  params: [
    {
      kind: 'slider',
      id: 'kmag',
      label: 'Length of k',
      min: 0.5,
      max: 3,
      step: 0.05,
      value: 1,
      unit: '1/Angstrom',
      digits: 2,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'angle',
      label: 'Direction of k',
      min: 0,
      max: 180,
      step: 1,
      value: 0,
      unit: 'degree',
      digits: 0,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'd',
      label: 'Point r along k',
      min: 0,
      max: 6,
      step: 0.05,
      value: 0,
      unit: 'Angstrom',
      digits: 2,
      physics: true,
    },
    { kind: 'time', id: 't', label: 'Time (periods)', period: 1, value: 0, physics: true },
  ],
  equation: String.raw`\htmlData{term=psi}{\psi(\mathbf{r},t)} = e^{\,i\,(\htmlData{term=k}{\mathbf{k}}\cdot\htmlData{term=r}{\mathbf{r}} \,-\, \htmlData{term=omega}{\omega t})}, \qquad \htmlData{term=lambda}{\lambda} = \frac{2\pi}{|\mathbf{k}|}`,
  terms: [
    {
      id: 'psi',
      label: 'psi',
      meaning: 'The wavefunction. The sheet shows its real part; the plot also shows its imaginary part.',
      groups: ['wave', 're', 'im'],
    },
    { id: 'k', label: 'k', meaning: 'The wave vector: it points across the crests.', groups: ['k'] },
    {
      id: 'r',
      label: 'r',
      meaning: 'A position in space, here the blue point.',
      groups: ['r', 'probe', 'probe-cut'],
    },
    {
      id: 'omega',
      label: 'omega t',
      meaning: 'The phase that time adds: it moves the crests along k.',
      groups: ['crests'],
    },
    {
      id: 'lambda',
      label: 'lambda',
      meaning: 'The wavelength: the distance between neighbouring crests.',
      groups: ['lambda', 'crests', 'lambda-cut'],
    },
  ],
  views: [{ id: 'main', title: 'Re psi over the plane', build }],
  plots: [
    {
      id: 'cut',
      title: 'Along k',
      build(p) {
        const s = planeWave(p);
        const shift = TAU * Number(p.t);
        const d = Number(p.d);
        const c0 = s.crests.find((c) => c >= -1e-9) ?? 0;
        return {
          xLabel: 'distance along k (A)',
          yLabel: 'psi',
          xRange: [-1, 7],
          yRange: [-1.25, 1.25],
          series: [
            {
              id: 're',
              label: 'Re psi',
              points: sampleFn((x) => Math.cos(s.kmag * x - shift), -1, 7, 240),
              color: 'pos',
            },
            {
              id: 'im',
              label: 'Im psi',
              points: sampleFn((x) => Math.sin(s.kmag * x - shift), -1, 7, 240),
              color: 'neg',
              dashed: true,
            },
          ],
          markers: [
            { id: 'probe-cut', x: d, y: Math.cos(s.kmag * d - shift), label: 'r', color: 'neg' },
            ...(c0 + s.lambda <= 7
              ? [{ id: 'lambda-cut', x: c0 + s.lambda, label: 'next crest', color: 'muted' as const }]
              : []),
          ],
          describe:
            `Along the direction of k, the real part (solid) and imaginary part (dashed) of psi are waves of wavelength ` +
            `${fmt(s.lambda)} Angstrom, a quarter period apart. At the point r, ${fmt(d)} Angstrom along k, Re psi is ` +
            `${fmt(Math.cos(s.kmag * d - shift))} and Im psi is ${fmt(Math.sin(s.kmag * d - shift))}; |psi| squared is 1 everywhere.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'sheet',
      narration:
        'This sheet is a plane wave: its height is the real part of psi. The orange lines on the floor mark the crests, where the wave peaks.',
      to: { kmag: 1, angle: 0, d: 0, t: 0 },
      ms: 0,
      hold: 1800,
      terms: ['psi'],
    },
    {
      id: 'turn',
      narration:
        'Turn the wave vector k and the whole pattern turns with it. The crests always stand at right angles to k: k says which way the wave runs.',
      to: { angle: 60 },
      ms: 2200,
      terms: ['k'],
    },
    {
      id: 'shorten',
      narration:
        'Make k twice as long and the crests come twice as close. The wavelength is 2 pi over the length of k: 6.28 Angstrom becomes 3.14 Angstrom.',
      to: { kmag: 2 },
      ms: 2400,
      terms: ['k', 'lambda'],
    },
    {
      id: 'walk',
      narration:
        'Walk the point r along k. The phase k dot r grows steadily, and after one wavelength it has gained 2 pi, so psi is back where it started.',
      to: { d: 3.14 },
      ms: 3000,
      ease: 'linear',
      terms: ['r'],
    },
    {
      id: 'travel',
      narration:
        'Let time run. The phase omega t slides every crest along k, yet the size of psi is 1 everywhere: a plane wave favours no place in space.',
      to: { t: 1 },
      ms: 3200,
      ease: 'linear',
      terms: ['omega', 'psi'],
    },
  ],
};
