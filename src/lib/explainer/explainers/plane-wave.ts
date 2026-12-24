// E7: a plane wave and its wave vector (M17.4, D-177). The real part of psi = exp(i (k.r - omega t)) is a corrugated
// sheet over a square of the plane, with its crest lines (k.r - omega t = 2 pi n) drawn on the ridges. Above it run the
// arrows of the equation: k across the crests, the point r, and the wavelength from crest to crest. A 1D cut along k
// shows Re psi and Im psi with the same point.
// @source S-047 (free particle, plane wave e^{ikx}, lambda = 2 pi / k), S-049 (plane waves e^{i k.r} in solids)
import { arrows, atoms, fmt, labels, lines } from '../../viewer3d/kit';
import type { Layer, MeshLayer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn } from '../plot';
import type { ExplainerDef } from '../types';

const H = 5; // half side of the square, Angstrom
const FLOOR = -1.6; // height of the floor drawings
const ARROW = 2.4; // drawn length of k per 1/Angstrom
const UP = 1.6; // height of the arrows, just above the crests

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

/**
 * The sheet, cut into strips that run along the crests and travel with them: few shapes, sharp folds. The narrow strip
 * on top of each ridge is the crest line.
 */
function sheet(s: PlaneWaveState, u: Vec3, shift: number): MeshLayer[] {
  const reach = H * (Math.abs(u[0]) + Math.abs(u[1])) - 1e-6;
  const line = 0.07; // half width of a crest line
  const PER = 12; // strips per wavelength
  const ACROSS = 8;
  const cuts: { d: number; crest: boolean }[] = [];
  const first = Math.floor((-reach * s.kmag - shift) / TAU);
  for (let n = first; (n * TAU + shift) / s.kmag < reach + line; n++) {
    const c = (n * TAU + shift) / s.kmag;
    cuts.push({ d: c - line, crest: true });
    for (let i = 0; i < PER; i++)
      cuts.push({ d: c + line + ((s.lambda - 2 * line) * i) / PER, crest: false });
  }
  const make = (group: string, color: MeshLayer['color'], name: string) => ({
    kind: 'mesh' as const,
    positions: [] as number[],
    indices: [] as number[],
    color,
    group,
    name,
    outline: false,
  });
  const wave = make('wave', 'orange', 'Re psi (sheet)');
  const crests = make('crests', '#6b2a06', 'Crests (phase 2 pi n)');
  const row = (d: number): Vec3[] => {
    const [a, b] = clipToSquare(u, d)!;
    const z = Math.cos(s.kmag * d - shift);
    return Array.from({ length: ACROSS + 1 }, (_, j) => {
      const t = j / ACROSS;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z];
    });
  };
  cuts.forEach(({ d, crest }, i) => {
    const lo = Math.max(-reach, d);
    const hi = Math.min(reach, cuts[i + 1]?.d ?? reach);
    if (hi - lo < 1e-6) return;
    const m = crest ? crests : wave;
    const at = m.positions.length / 3;
    for (const q of [...row(lo), ...row(hi)]) m.positions.push(...q);
    for (let j = 0; j < ACROSS; j++) {
      const [a, b] = [at + j, at + j + ACROSS + 1];
      m.indices.push(a, b, b + 1, a, b + 1, a + 1);
    }
  });
  return [wave, crests];
}

function build(p: Params) {
  const s = planeWave(p);
  const u: Vec3 = [s.k[0] / s.kmag, s.k[1] / s.kmag, 0];
  const shift = TAU * Number(p.t);
  const d = Number(p.d);
  // a point a distance `along` k and `aside` of it
  const at = (along: number, aside: number, z: number): Vec3 => [
    along * u[0] - aside * u[1],
    along * u[1] + aside * u[0],
    z,
  ];
  // the wavelength bracket: between the first two crests at or beyond the origin
  const c0 = s.crests.find((c) => c >= -1e-9) ?? s.crests[0]!;
  const [K, R, LAM] = [2.4, 0, -2.4]; // the three arrows run side by side along k
  const mid = at(c0 + s.lambda / 2, LAM, UP);
  const re = Math.cos(s.kmag * d - shift);
  const tipK = at(s.kmag * ARROW, K, UP);
  const layers: Layer[] = [
    ...sheet(s, u, shift),
    arrows([at(0, K, UP)], [at(s.kmag * ARROW, 0, 0)], 'crimson', 'k', { name: 'Wave vector k', px: 7 }),
    arrows([mid, mid], [at(s.lambda / 2, 0, 0), at(-s.lambda / 2, 0, 0)], 'green', 'lambda', {
      name: 'Wavelength',
      px: 3.4,
    }),
    lines(
      [c0, c0 + s.lambda].map((c): [Vec3, Vec3] => [at(c, LAM, 1), at(c, LAM, UP + 0.35)]),
      'green',
      'lambda',
      { px: 2 },
    ),
    atoms([at(d, R, re + 0.6)], 0.36, 'amber', 'probe', { name: 'psi at r' }),
    labels(
      [
        {
          text: '$*k*$',
          at: [tipK[0] + 0.55 * u[0], tipK[1] + 0.55 * u[1], UP + 0.25],
          color: 'crimson',
          size: 26,
        },
      ],
      'k',
    ),
    labels(
      [
        {
          text: `$lambda$ = ${fmt(s.lambda)} Å`,
          at: at(c0 + s.lambda / 2, LAM - 1.2, UP),
          color: 'green',
          size: 17,
        },
      ],
      'lambda',
    ),
  ];
  if (d > 0.3)
    layers.push(
      atoms([at(0, R, UP)], 0.16, 'ink', 'r', { name: 'Origin' }),
      arrows([at(0, R, UP)], [at(d, 0, 0)], 'amber', 'r', { name: 'Position r', px: 4.5 }),
      lines([[at(d, R, UP), at(d, R, re)]], 'amber', 'r', { px: 1.6 }),
    );
  layers.push(labels([{ text: '$*r*$', at: at(d, R, UP + 1.05), color: 'amber', size: 21 }], 'r'));
  const deg = Number(p.angle);
  return {
    layers,
    describe:
      `A plane wave over a 10 by 10 Angstrom square. The sheet's height is the real part of psi; dark lines mark its ` +
      `crests. The wave vector k (thick arrow) has length ${fmt(s.kmag)} per Angstrom and points ${fmt(deg, 0)} degrees ` +
      `from x, so the crests stand at right angles to it, ${fmt(s.lambda)} Angstrom apart. The point r is ` +
      `${fmt(d)} Angstrom along k, where the phase k.r minus omega t is ${fmt(s.phase)} radians.`,
    readouts: [
      { label: '$|*k*|$', value: `${fmt(s.kmag)} per Å` },
      { label: '$lambda = 2 pi / |*k*|$', value: `${fmt(s.lambda)} Å` },
      { label: 'phase at $*r*$', value: `${fmt(s.phase)} rad` },
    ],
    camera: { eye: [9, -13, 13] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 7.6 },
    axes: ['x (Å)', 'y (Å)', 'Re psi'] as [string, string, string],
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
      unit: 'per Å',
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
      unit: 'Å',
      digits: 2,
      physics: true,
    },
    { kind: 'time', id: 't', label: 'Time (periods)', period: 1, value: 0, physics: true },
  ],
  equation: String.raw`\htmlData{term=psi}{\psi(\mathbf{r},t)} = e^{\,i\,(\htmlData{term=k}{\mathbf{k}}\cdot\htmlData{term=r}{\mathbf{r}} \,-\, \htmlData{term=omega}{\omega t})}, \qquad \htmlData{term=lambda}{\lambda} = \frac{2\pi}{|\mathbf{k}|}`,
  terms: [
    {
      id: 'psi',
      color: 'orange',
      label: 'psi',
      meaning: 'The wavefunction. The sheet shows its real part; the plot also shows its imaginary part.',
      groups: ['wave', 're', 'im'],
    },
    {
      id: 'k',
      color: 'crimson',
      label: '$*k*$',
      meaning: 'The wave vector: it points across the crests.',
      groups: ['k'],
    },
    {
      id: 'r',
      color: 'amber',
      label: '$*r*$',
      meaning: 'A position in space, here the yellow ball.',
      groups: ['r', 'probe', 'probe-cut'],
    },
    {
      id: 'omega',
      color: 'rust',
      label: 'omega t',
      meaning: 'The phase that time adds: it moves the crests along k.',
      groups: ['crests'],
    },
    {
      id: 'lambda',
      color: 'green',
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
          xLabel: 'distance along $*k*$ (Å)',
          yLabel: 'psi',
          xRange: [-1, 7],
          yRange: [-1.25, 1.25],
          series: [
            {
              id: 're',
              label: 'Re psi',
              points: sampleFn((x) => Math.cos(s.kmag * x - shift), -1, 7, 240),
              color: 'orange',
            },
            {
              id: 'im',
              label: 'Im psi',
              points: sampleFn((x) => Math.sin(s.kmag * x - shift), -1, 7, 240),
              color: 'blue',
              dashed: true,
            },
          ],
          markers: [
            { id: 'probe-cut', x: d, y: Math.cos(s.kmag * d - shift), label: '$*r*$', color: 'amber' },
            ...(c0 + s.lambda <= 7
              ? [{ id: 'lambda-cut', x: c0 + s.lambda, label: '$lambda$', color: 'green' as const }]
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
        'This sheet is a plane wave: its height is the real part of psi. The dark lines are its crests. The red arrow is the wave vector k, which holds everything there is to know about the shape.',
      to: { kmag: 1, angle: 0, d: 0, t: 0 },
      ms: 0,
      hold: 3800,
      terms: ['psi'],
    },
    {
      id: 'turn',
      narration:
        'Turn k and the whole pattern turns with it. The crests always stand at right angles to k: k says which way the wave runs.',
      to: { angle: 60 },
      ms: 3200,
      hold: 2400,
      terms: ['k'],
    },
    {
      id: 'shorten',
      narration:
        'Make k twice as long and the crests come twice as close. The wavelength is 2 pi over the length of k: 6.28 Å becomes 3.14 Å.',
      to: { kmag: 2 },
      ms: 3000,
      hold: 2600,
      terms: ['k', 'lambda'],
    },
    {
      id: 'walk',
      narration:
        'Walk the point r along k. The phase k dot r grows steadily, and after one wavelength it has gained 2 pi, so psi is back where it started.',
      to: { d: 3.14 },
      ms: 4200,
      ease: 'linear',
      hold: 2200,
      terms: ['r'],
    },
    {
      id: 'travel',
      narration:
        'Let time run. The phase omega t slides every crest along k, yet the size of psi is 1 everywhere: a plane wave favours no place in space.',
      to: { t: 3 },
      ms: 9000,
      ease: 'linear',
      hold: 600,
      terms: ['omega', 'psi'],
    },
  ],
};
