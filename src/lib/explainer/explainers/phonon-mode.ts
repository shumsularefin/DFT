// E31: a phonon is an eigenvector (M17.7, D-177). Six equal balls on a ring of equal springs. The dynamical matrix D
// (here k/m times 2 on the diagonal and -1 for each neighbour) acts on the list of displacements u. Its eigenvectors
// are the normal modes: patterns in which every ball moves at the same frequency, and D u = omega^2 u. Picking a mode
// lights its eigenvector beside the 6 x 6 grid of D while the balls vibrate in it. The frequencies are those of the
// monatomic chain, omega = 2 sqrt(k/m) |sin(q a / 2)| with q = 2 pi n / (6 a).
// @source S-050 (Kittel: the monatomic chain and its normal modes), S-036 (Ashcroft and Mermin: the dynamical matrix,
// D u = omega^2 u), S-083 (Togo and Tanaka: phonons from the dynamical matrix)
import { monatomicOmega } from '../../physics/phononchain';
import { fmt, labels, lines, points } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const N = 6;
const R = 2.4; // ring radius
const UK = 0.55; // drawn displacement per unit
const GX = 5.8; // centre of the matrix grid
const STEP = 0.55;
const ZK = 0.45;

/** The dynamical matrix of the ring, in units of k / m. */
export const D: number[][] = Array.from({ length: N }, (_, i) =>
  Array.from({ length: N }, (_, j) =>
    i === j ? 2 : (i - j + N) % N === 1 || (j - i + N) % N === 1 ? -1 : 0,
  ),
);

/** Mode n (0 to 3): a standing wave cos(2 pi n j / N), normalised. Its q is 2 pi n / N per spacing. */
export function mode(n: number): { u: number[]; omega: number } {
  const u = Array.from({ length: N }, (_, j) => Math.cos((2 * Math.PI * n * j) / N));
  const norm = Math.hypot(...u);
  return { u: u.map((v) => v / norm), omega: monatomicOmega((2 * Math.PI * n) / N) };
}

export const apply = (M: number[][], u: number[]) =>
  M.map((row) => row.reduce((s, v, k) => s + v * u[k]!, 0));

function build(p: Params) {
  const n = Math.round(Number(p.mode));
  const t = Number(p.t);
  const { u, omega } = mode(n);
  const amp = Math.cos(2 * Math.PI * t);
  const ang = (j: number) => (2 * Math.PI * j) / N;
  const at = (j: number): Vec3 => {
    const a = ang(j) + (UK * amp * u[j]! * Math.sqrt(N)) / R;
    return [-GX * 0.55 + R * Math.cos(a), R * Math.sin(a), 0];
  };
  const springs: [Vec3, Vec3][] = Array.from({ length: N }, (_, j) => [at(j), at((j + 1) % N)]);
  const grid: [Vec3, Vec3][] = [];
  const dots: Vec3[] = [];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const x = GX + (j - 2.5) * STEP;
      const y = (2.5 - i) * STEP;
      dots.push([x, y, 0]);
      if (D[i]![j])
        grid.push([
          [x, y, 0],
          [x, y, ZK * D[i]![j]!],
        ]);
    }
  const vec: [Vec3, Vec3][] = u.map((v, i) => {
    const x = GX + 4 * STEP;
    const y = (2.5 - i) * STEP;
    return [
      [x, y, 0],
      [x, y, 1.4 * v],
    ];
  });
  const layers: Layer[] = [
    lines(springs, 'muted', 'springs', { name: 'Springs between neighbours' }),
    points(
      Array.from({ length: N }, (_, j) => at(j)),
      'ink',
      0.24,
      'balls',
      { name: 'Six equal balls' },
    ),
    points(dots, 'muted', 0.05, 'grid', { name: 'The 6 by 6 dynamical matrix' }),
    lines(grid, 'pos', 'D', { name: 'Entries of D: 2 on the diagonal, -1 for neighbours' }),
    lines(vec, 'accent', 'u', { name: 'The eigenvector u of this mode' }),
    labels(
      [
        { text: 'D', at: [GX, 2.2, 0] },
        { text: 'u', at: [GX + 4 * STEP, 2.2, 0] },
      ],
      'labels',
    ),
  ];
  return {
    layers,
    describe:
      `Six balls on a ring of springs vibrating in mode ${n}: displacements ${u.map((v) => fmt(v)).join(', ')} (the ` +
      `eigenvector, drawn beside the 6 by 6 matrix D), at omega = ${fmt(omega, 3)} times sqrt(k/m).` +
      (n === 0 ? ' Every ball moves the same way: the whole ring turns, and nothing stretches.' : ''),
    readouts: [
      { label: 'mode', value: String(n) },
      { label: 'omega', value: `${fmt(omega, 3)} sqrt(k/m)` },
      { label: 'omega^2', value: fmt(omega * omega, 3) },
    ],
    camera: { eye: [0, -11, 9] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [1, 0, 0.3] as Vec3, radius: 7.5 },
    axes: ['', '', ''] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'phonon-mode',
  title: 'A phonon is an eigenvector',
  summary:
    'Each eigenvector of the dynamical matrix is a pattern in which every atom vibrates at one frequency: a phonon mode.',
  badge: 'toy-model',
  banner:
    'A model: six equal masses on a ring of equal springs. Frequencies in units of sqrt(k/m); the motion is slowed and enlarged.',
  sources: ['S-050', 'S-036', 'S-083'],
  params: [
    { kind: 'step', id: 'mode', label: 'Mode', min: 0, max: 3, value: 1, physics: true },
    { kind: 'time', id: 't', label: 'Time (periods)', period: 1, value: 0, physics: true },
  ],
  equation: String.raw`\htmlData{term=d}{D}\,\htmlData{term=u}{\mathbf{u}} = \htmlData{term=w}{\omega^2}\,\mathbf{u}, \qquad \htmlData{term=disp}{\omega(q) = 2\sqrt{k/m}\,\left|\sin\tfrac{qa}{2}\right|}`,
  terms: [
    {
      id: 'd',
      label: 'D',
      meaning: 'The dynamical matrix: how a push on one ball pulls on the others.',
      groups: ['D', 'grid'],
    },
    {
      id: 'u',
      label: 'u',
      meaning: 'The eigenvector: how far each ball moves in this mode.',
      groups: ['u', 'balls'],
    },
    {
      id: 'w',
      label: 'omega^2',
      meaning: "The eigenvalue: the square of the mode's frequency.",
      groups: ['now'],
    },
    {
      id: 'disp',
      label: 'omega(q)',
      meaning: 'The same frequencies on the dispersion curve of the chain.',
      groups: ['curve', 'modes'],
    },
  ],
  views: [{ id: 'main', title: 'Balls, springs and the matrix', build }],
  plots: [
    {
      id: 'dispersion',
      title: 'Frequency against q',
      build(p) {
        const n = Math.round(Number(p.mode));
        const pts: [number, number][] = [];
        for (let k = 0; k <= 100; k++) {
          const q = (Math.PI * k) / 100;
          pts.push([q, monatomicOmega(q)]);
        }
        return {
          xLabel: 'q a',
          yLabel: 'omega / sqrt(k/m)',
          xRange: [0, Math.PI],
          yRange: [0, 2.2],
          series: [{ id: 'curve', label: 'omega(q)', points: pts, color: 'muted' }],
          markers: [
            ...[0, 1, 2, 3]
              .filter((m) => m !== n)
              .map((m) => ({
                id: 'modes',
                x: (2 * Math.PI * m) / N,
                y: mode(m).omega,
                label: '',
                color: 'ink' as const,
              })),
            {
              id: 'now',
              x: (2 * Math.PI * n) / N,
              y: mode(n).omega,
              label: `mode ${n}`,
              color: 'accent' as const,
            },
          ],
          describe: `The chain's dispersion curve with the ring's four distinct modes on it; mode ${n} sits at q a = ${fmt((2 * Math.PI * n) / N)} and omega = ${fmt(mode(n).omega, 3)}.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'one',
      narration:
        'Six balls on a ring of springs, vibrating in one normal mode. The bars beside the matrix D are its eigenvector u: how far each ball moves.',
      to: { mode: 1, t: 0 },
      ms: 0,
      hold: 1200,
      terms: ['d', 'u'],
    },
    {
      id: 'swing',
      narration:
        'Every ball swings at the same frequency, omega = 1.000 in units of sqrt(k/m). D times u gives omega squared times u: u is an eigenvector of D.',
      to: { t: 2 },
      ms: 4000,
      ease: 'linear',
      terms: ['u', 'w'],
    },
    {
      id: 'top',
      narration:
        'In the highest mode neighbours move against each other, stretching every spring: omega = 2.000, the top of the dispersion curve.',
      to: { mode: 3, t: 4 },
      ms: 4000,
      ease: 'linear',
      terms: ['w', 'disp'],
    },
    {
      id: 'zero',
      narration:
        'Mode 0 moves every ball the same way. No spring stretches, so omega is 0: a whole-crystal shift, the acoustic mode at q = 0.',
      to: { mode: 0, t: 5 },
      ms: 2000,
      ease: 'linear',
      terms: ['u', 'disp'],
    },
  ],
};
