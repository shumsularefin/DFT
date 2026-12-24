// E31: a phonon is an eigenvector (M17.7, D-177). Six equal balls on a ring of equal springs. The dynamical matrix D
// (here k/m times 2 on the diagonal and -1 for each neighbour) acts on the list of displacements u. Its eigenvectors
// are the normal modes: patterns in which every ball moves at the same frequency, and D u = omega^2 u. Picking a mode
// lights its eigenvector beside the 6 x 6 grid of D while the balls vibrate in it. The frequencies are those of the
// monatomic chain, omega = 2 sqrt(k/m) |sin(q a / 2)| with q = 2 pi n / (6 a).
// @source S-050 (Kittel: the monatomic chain and its normal modes), S-036 (Ashcroft and Mermin: the dynamical matrix,
// D u = omega^2 u), S-083 (Togo and Tanaka: phonons from the dynamical matrix)
import { monatomicOmega } from '../../physics/phononchain';
import { seconds } from '../../figure/board';
import { drawMatrix, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { numbers } from '../../figure/shapes3d';
import { arrows, atoms, curve, fmt } from '../../viewer3d/kit';
import type { Color, Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const N = 6;
const R = 2.4; // ring radius
const BALL = 0.46;
const UK = 0.55; // drawn displacement per unit
const RATE = 2.1; // units of sqrt(m/k) that pass per second of the story
const DRIFT = 0.2; // speed given to the mode without a frequency
const ARROW = 1.7; // drawn arrow length per drawn displacement
export const SPAN = 4 * Math.PI; // length of the time plot, in sqrt(m/k)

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

const modeOf = (p: Params) => Math.round(Number(p.mode));
/**
 * Model time in units of sqrt(m/k), read by the ring and the plot alike. A mode that swings starts over after the last
 * whole period that fits in the plot, so nothing jumps; the drift of mode 0 has its own time, which starts at 0.
 */
export const clock = (p: Params): number => {
  const { omega } = mode(modeOf(p));
  if (omega < 1e-9) return Number(p.drift);
  const period = (2 * Math.PI) / omega;
  return (RATE * seconds(p)) % (period * Math.floor(SPAN / period + 1e-9));
};

/** The factor on u at a time: cos(omega t), or a steady drift from 0 when omega is 0 (both solve u'' = -omega^2 u). */
export const swing = (n: number, time: number): number => {
  const { omega } = mode(n);
  return omega > 1e-9 ? Math.cos(omega * time) : DRIFT * time;
};
/** Displacement of ball j (0 to 5) at a model time, as the ring and the plot both show it. */
export const displacement = (p: Params, j: number, time = clock(p)): number =>
  Number(p.amp) * Math.sqrt(N) * mode(modeOf(p)).u[j % N]! * swing(modeOf(p), time);

/** Balls that move one way are orange, those that move the other way blue, for this eigenvector. */
const tone = (v: number): Color => (v > 1e-9 ? 'orange' : v < -1e-9 ? 'blue' : 'muted');
/** The row of D u being worked out, one ball after the other. */
const rowOf = (p: Params) => Math.floor(seconds(p) / 1.5) % N;

function build(p: Params) {
  const n = modeOf(p);
  const { u, omega } = mode(n);
  const row = rowOf(p);
  // the first ball starts at the back left, so ball numbers run round the ring
  const rest = (j: number) => (2 * Math.PI * j) / N;
  const ang = (j: number) => rest(j) + (UK * displacement(p, j)) / R;
  const at = (a: number, r = R): Vec3 => [r * Math.cos(a), r * Math.sin(a), 0];
  const js = Array.from({ length: N }, (_, j) => j);
  const spring = (j: number): Vec3[] => {
    const a = ang(j) + (BALL / R) * 0.9;
    const b = ang(j + 1) - (BALL / R) * 0.9;
    return Array.from({ length: 19 }, (_, i) => {
      const f = i / 18;
      const wind = i < 2 || i > 16 ? 0 : i % 2 ? 0.2 : -0.2;
      return at(a + f * (b - a), R + wind);
    });
  };
  const layers: Layer[] = [
    ...js.map((j) =>
      curve(spring(j), j === row || (j + 1) % N === row ? 'crimson' : 'ink', 'springs', {
        ...(j ? {} : { name: 'Springs between neighbours' }),
        px: j === row || (j + 1) % N === row ? 3 : 2,
      }),
    ),
    atoms(
      // a little away from the reader, so a ball is never dimmed by its own shadow
      js.map((j) => at(rest(j)).map((v, k) => v + [0, 0.7, -0.83][k]!) as Vec3),
      BALL,
      'muted',
      'rest',
      { name: 'Where the balls rest', opacity: 0.25 },
    ),
    atoms(
      js.map((j) => at(ang(j))),
      BALL,
      u.map(tone),
      'balls',
      { name: 'Six equal balls', highlight: [row] },
    ),
    numbers(
      js.map((j) => {
        const q = at(ang(j));
        return {
          text: String(j + 1),
          at: [q[0], q[1] - 0.5, q[2] + 0.55] as Vec3,
          color: 'paper' as const,
          size: 17,
        };
      }),
      'balls',
    ),
  ];
  const moving = js.filter((j) => Math.abs(displacement(p, j)) > 0.05);
  if (moving.length)
    layers.push(
      arrows(
        moving.map((j) => at(rest(j), R + 0.95)),
        moving.map((j) => {
          const d = ARROW * UK * displacement(p, j);
          return [-Math.sin(rest(j)) * d, Math.cos(rest(j)) * d, 0] as Vec3;
        }),
        moving.map((j) => tone(u[j]!)),
        'u',
        { name: 'Displacement of each ball right now', px: 5 },
      ),
    );
  return {
    layers,
    describe:
      `Six numbered balls on a ring of springs in mode ${n}: displacements ${u.map((v) => fmt(v)).join(', ')} (the ` +
      `eigenvector u), at omega = ${fmt(omega, 3)} times sqrt(k/m). Orange balls move one way while blue balls move the other. Arrows are ${ARROW} times as long as the displacements.` +
      (n === 0 ? ' Every ball moves the same way: the whole ring turns, and nothing stretches.' : ''),
    readouts: [
      { label: 'mode', value: String(n) },
      { label: 'omega', value: `${fmt(omega, 3)} √(k/m)` },
      { label: 'omega^2', value: fmt(omega * omega, 3) },
    ],
    camera: { eye: [0, -8, 9.5] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 4 },
    axes: ['', '', ''] as [string, string, string],
  };
}

const num = (v: number, d = 2) => fmt(Math.abs(v) < 5e-9 ? 0 : v, d).replace('-', '−');

/** D u = omega^2 u in numbers, with the row being worked out lit and spelled out below. */
function product(p: Params, { W, H }: { W: number; H: number }) {
  const { u, omega } = mode(modeOf(p));
  const row = rowOf(p);
  const s = Math.min(W / 440, H / 210);
  const x0 = W / 2 - 220 * s;
  const y = H / 2 - 8 * s;
  const cell: [number, number] = [27 * s, 25 * s];
  const used = D[row]!.map((v, j) => ({ v, j })).filter(({ v }) => v !== 0);
  const column = (x: number, v: number[], g: string, hot: (r: number) => number): Prim[] =>
    drawMatrix({
      x: x0 + x * s,
      y,
      cell: [50 * s, 25 * s],
      size: 14 * s,
      cells: v.map((q) => [num(q)]),
      tint: (r) => (hot(r) ? { fill: tone(u[r]!), op: hot(r) } : undefined),
      ink: (r) => ({ g, fill: Math.abs(u[r]!) < 1e-9 ? 'muted' : tone(u[r]!) }),
    });
  const sum = used
    .map(({ v, j }, i) => {
      const q = v * u[j]!;
      return `${i ? (q < 0 ? ' − ' : ' + ') : q < 0 ? '−' : ''}${num(Math.abs(q))}`;
    })
    .join('');
  return {
    prims: [
      ...drawMatrix({
        x: x0 + 100 * s,
        y,
        cell,
        size: 14 * s,
        cells: D.map((r) => r.map((v) => num(v, 0))),
        tint: (r, c) =>
          r === row && D[r]![c]
            ? { fill: 'crimson', op: 0.35 }
            : r === row
              ? { fill: 'crimson', op: 0.1 }
              : undefined,
        ink: (r, c) => ({ g: 'D', fill: D[r]![c] ? 'ink' : 'muted' }),
      }),
      ...column(222, u, 'u', (r) => (D[row]![r] ? 0.3 : 0)),
      text('=', x0 + 266 * s, y + 6 * s, 19 * s, { anchor: 'middle' }),
      text(num(omega * omega), x0 + 306 * s, y + 7 * s, 20 * s, {
        anchor: 'middle',
        fill: 'purple',
        weight: 600,
        g: 'now',
      }),
      ...column(374, u, 'u', (r) => (r === row ? 0.45 : 0)),
      text('$D$', x0 + 100 * s, H - 26 * s + 3, 16 * s, { anchor: 'middle', fill: 'crimson', g: 'D' }),
      text('$*u*$', x0 + 222 * s, H - 26 * s + 3, 16 * s, { anchor: 'middle', g: 'u' }),
      text('$omega^2$', x0 + 306 * s, H - 26 * s + 3, 16 * s, { anchor: 'middle', fill: 'purple', g: 'now' }),
      text('$*u*$', x0 + 374 * s, H - 26 * s + 3, 16 * s, { anchor: 'middle', g: 'u' }),
      text(`row ${row + 1}:  ${sum} = ${num(omega * omega * u[row]!)}`, W / 2, H - 6 * s, 14 * s, {
        anchor: 'middle',
        g: 'D',
      }),
    ],
    describe: `The matrix D times u, row by row: every entry of the result is ${fmt(omega * omega, 2)} times the same entry of u. Row ${row + 1} is being worked out.`,
  };
}

export const explainer: ExplainerDef = {
  id: 'phonon-mode',
  title: 'A phonon is an eigenvector',
  summary:
    'Each eigenvector of the dynamical matrix is a pattern in which every atom vibrates at one frequency: a phonon mode.',
  badge: 'toy-model',
  banner:
    'A model: six equal masses on a ring of equal springs. Frequencies in units of √(k/m); the motion is slowed and enlarged, and the arrows are 1.7 times as long as the displacements.',
  sources: ['S-050', 'S-036', 'S-083'],
  params: [
    { kind: 'step', id: 'mode', label: 'Mode', min: 0, max: 3, value: 1, physics: true },
    {
      kind: 'slider',
      id: 'amp',
      label: 'Amplitude',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'drift',
      label: 'Time since mode 0 was let go',
      min: 0,
      max: SPAN,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=d}{D}\,\htmlData{term=u}{\mathbf{u}} = \htmlData{term=w}{\omega^2}\,\mathbf{u}, \qquad \htmlData{term=disp}{\omega(q) = 2\sqrt{k/m}\,\left|\sin\tfrac{qa}{2}\right|}`,
  terms: [
    {
      id: 'd',
      color: 'crimson',
      label: '$D$',
      meaning: 'The dynamical matrix: how a push on one ball pulls on the others.',
      groups: ['D', 'springs'],
    },
    {
      id: 'u',
      color: 'orange',
      label: '$*u*$',
      meaning: 'The eigenvector: how far each ball moves in this mode.',
      groups: ['u', 'balls', 'one', 'four'],
    },
    {
      id: 'w',
      color: 'purple',
      label: '$omega^2$',
      meaning: "The eigenvalue: the square of the mode's frequency.",
      groups: ['now'],
    },
    {
      id: 'disp',
      color: 'purple',
      label: '$omega(q)$',
      meaning: 'The same frequencies on the dispersion curve of the chain.',
      groups: ['curve', 'modes'],
    },
  ],
  views: [{ id: 'main', title: 'Six balls on a ring of springs', build }],
  art: [{ id: 'matrix', title: 'The equation in numbers', build: product }],
  plots: [
    {
      id: 'time',
      title: 'Two balls in time',
      build(p) {
        const n = modeOf(p);
        const { omega } = mode(n);
        const t = clock(p);
        const y = (j: number, x: number) => displacement(p, j, x);
        const pts = (j: number) =>
          Array.from({ length: 101 }, (_, i): [number, number] => [(SPAN * i) / 100, y(j, (SPAN * i) / 100)]);
        return {
          xLabel: 'time',
          yLabel: 'displacement',
          xRange: [0, SPAN],
          yRange: [-2, 2.6],
          xTicks: [],
          series: [
            { id: 'one', label: 'ball 1', points: pts(0), color: 'orange' },
            { id: 'four', label: 'ball 4', points: pts(3), color: 'blue', dashed: true },
          ],
          markers: [
            { id: 'one', x: t, y: y(0, t), color: 'orange' },
            { id: 'four', x: t, y: y(3, t), color: 'blue' },
          ],
          describe:
            omega > 1e-9
              ? `The displacements of balls 1 and 4 in time: both swing at omega = ${fmt(omega, 3)}, so they pass through zero together.`
              : 'The displacements of balls 1 and 4 in time: both drift the same way at a steady speed from where they rest and never swing back.',
        };
      },
    },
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
          xLabel: '$q a$',
          yLabel: '$omega$ (√(k/m))',
          xRange: [0, Math.PI],
          yRange: [0, 2.2],
          xTicks: [
            [0, '0'],
            [Math.PI / 3, 'π/3'],
            [(2 * Math.PI) / 3, '2π/3'],
            [Math.PI, 'π'],
          ],
          series: [{ id: 'curve', label: 'omega(q)', points: pts, color: 'purple' }],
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
              color: 'crimson' as const,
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
        'Six equal balls on a ring of springs. A pushed ball pulls on its two neighbours: that is a row of the matrix D, 2 on the diagonal and -1 for each neighbour.',
      to: { mode: 1, amp: 0 },
      ms: 0,
      hold: 3600,
      terms: ['d'],
    },
    {
      id: 'swing',
      narration:
        'Let go in the pattern u, and every ball swings at the same frequency, omega = 1.000 in units of √(k/m). D times u gives omega squared times u: u is an eigenvector of D.',
      to: { amp: 1 },
      ms: 1600,
      hold: 9000,
      terms: ['u', 'w'],
    },
    {
      id: 'top',
      narration:
        'In the highest mode neighbours move against each other, stretching every spring: omega = 2.000, the top of the dispersion curve.',
      to: { mode: 3 },
      ms: 0,
      ease: 'cut',
      hold: 7600,
      terms: ['w', 'disp'],
    },
    {
      id: 'zero',
      narration:
        'In mode 0 every entry of u is the same. All balls move together, no spring stretches, and every row of D times u is 0: omega is 0.',
      to: { mode: 0 },
      ms: 0,
      ease: 'cut',
      hold: 3600,
      terms: ['d', 'u'],
    },
    {
      id: 'drift',
      narration:
        'Give it a push: nothing pulls back, so the ring just drifts round at a steady speed. This is the acoustic mode at q = 0.',
      to: { drift: SPAN },
      ms: 6000,
      ease: 'linear',
      hold: 1800,
      terms: ['u', 'disp'],
    },
  ],
};
