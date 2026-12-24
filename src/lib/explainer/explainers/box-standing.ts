// E10: the particle in a box as a standing wave (M17.5, D-177). A wave running right and one running left, each half the
// height, add into psi_n = sin(n pi x / L) cos(omega t): the sum no longer travels, it only breathes, and it is zero at
// both walls. Raising n adds nodes; the energy ladder beside it grows as n squared and falls as 1 / L squared.
// @source S-047 (Griffiths and Schroeter: infinite square well, E_n = n^2 pi^2 hbar^2 / (2 m L^2), standing waves)
// @source S-031 (hbar^2 / 2m = 3.80998 eV Angstrom^2)
import { boxEnergyEV, boxInteriorNodes } from '../../physics/box';
import { PLANCK_EV_S } from '../../physics/constants';
import { grown, seconds, smooth } from '../../figure/board';
import { arrow2, line, rect, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { curtain } from '../../figure/shapes3d';
import { arrows, atoms, curve, fmt, graph1d, labels, lines } from '../../viewer3d/kit';
import type { Color, Layer, MeshLayer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const LANE = { right: 2.5, left: 0.2, sum: -2.3 }; // depth of the three waves in the box
const H = 1.55; // drawn height of a wave of unit amplitude
const TAU = 2 * Math.PI;
const SLOW = 3; // seconds of story time per period, for every n (slow motion, said on the figure)
const NMAX = 4;
/** The walls and the floor of the box: one grey stone on light and dark pages. */
const STONE: [Color, Color, Color] = ['#8f8c84', '#a9a69e', '#c2bfb7'];

export interface BoxState {
  n: number;
  L: number;
  k: number;
  energy: number;
  /** Interior node positions, Angstrom from the left wall. */
  nodes: number[];
}

export function boxState(p: Params): BoxState {
  const n = Math.round(Number(p.n));
  const L = Number(p.L);
  const nodes: number[] = [];
  for (let j = 1; j <= boxInteriorNodes(n); j++) nodes.push((j * L) / n);
  return { n, L, k: (n * Math.PI) / L, energy: boxEnergyEV(n, L), nodes };
}

/** The right- and left-running halves and their sum at x (Angstrom) and time t (periods). */
export function parts(s: BoxState, x: number, t: number): { right: number; left: number; sum: number } {
  const w = TAU * t;
  const right = 0.5 * Math.sin(s.k * x - w);
  const left = 0.5 * Math.sin(s.k * x + w);
  return { right, left, sum: right + left };
}

/** Time in periods: the parameter plus the slow-motion clock of the story. */
const clock = (p: Params) => Number(p.t) + seconds(p) / SLOW;

/** One real period h / E_n in femtoseconds (energies counted from the floor of the box). */
export const periodFs = (s: BoxState): number => (PLANCK_EV_S / s.energy) * 1e15;

/** While n steps up, the drawing glides from one standing wave to the next. */
function blended(p: Params, s: BoxState): (x: number, t: number) => ReturnType<typeof parts> {
  const v = smooth(p, 'n');
  const lo = Math.floor(v);
  const g = v - lo;
  const at = (n: number) => boxState({ ...p, n: Math.min(NMAX, n) });
  if (g < 1e-6) return (x, t) => parts(s, x, t);
  const [a, b] = [at(lo), at(lo + 1)];
  return (x, t) => {
    const [u, w] = [parts(a, x, t), parts(b, x, t)];
    const mix = (k: 'right' | 'left' | 'sum') => (1 - g) * u[k] + g * w[k];
    return { right: mix('right'), left: mix('left'), sum: mix('sum') };
  };
}

/** A block cut into strips along its depth, so each strip sorts correctly against the waves beside it. */
function slab(
  [xa, xb]: [number, number],
  [ya, yb]: [number, number],
  [za, zb]: [number, number],
  color: Color,
): MeshLayer {
  const positions: number[] = [];
  const indices: number[] = [];
  const face = (...q: Vec3[]) => {
    const n = positions.length / 3;
    for (const v of q) positions.push(...v);
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const N = 8;
  for (let i = 0; i < N; i++) {
    const [u, v] = [ya + ((yb - ya) * i) / N, ya + ((yb - ya) * (i + 1)) / N];
    face([xa, u, zb], [xb, u, zb], [xb, v, zb], [xa, v, zb]);
    if (zb === za) continue;
    for (const x of [xa, xb]) face([x, u, za], [x, v, za], [x, v, zb], [x, u, zb]);
  }
  if (zb > za) for (const y of [ya, yb]) face([xa, y, za], [xb, y, za], [xb, y, zb], [xa, y, zb]);
  return { kind: 'mesh', positions, indices, color, group: 'walls', outline: true };
}

function build(p: Params) {
  const s = boxState(p);
  const t = clock(p);
  const f = blended(p, s);
  const added = grown(smooth(p, 'added'), 0);
  const x0 = -s.L / 2;
  const lane = (y: number) => (x: number, v: number) => [x0 + x, y, H * v] as Vec3;
  const flat = (q: Vec3): Vec3 => [q[0], q[1], 0];
  const wave = (
    k: 'right' | 'left' | 'sum',
    y: number,
    color: Color,
    body: Color,
    group: string,
    name: string,
  ): Layer[] => {
    const pts = graph1d((x) => (k === 'sum' ? added : 1) * f(x, t)[k], 0, s.L, 48, lane(y));
    // two rows, so the edge of the body lies as deep as the line drawn on it
    const mid = (q: Vec3): Vec3 => [q[0], q[1], q[2] * 0.75];
    const near = pts.map((q): Vec3 => [q[0], q[1] - 0.08, q[2]]);
    return [
      { ...curtain(pts, mid, body, group, { opacity: 1 }), name },
      curtain(pts.map(mid), flat, body, group, { opacity: 1 }),
      curve(near, color, group, { name, px: k === 'sum' ? 4 : 3 }),
    ];
  };
  const [front, back, low, high] = [LANE.sum - 1, LANE.right + 0.9, -1.75, 1.75];
  const wall = (x: number) => slab([x, x + 0.32], [front, back], [low, high], STONE[1]);
  const layers: Layer[] = [
    { ...slab([x0, -x0], [front, back], [low, low], '#c9c6be'), name: 'Floor and walls of the box' },
    wall(x0 - 0.32),
    wall(-x0),
    lines(
      [LANE.right, LANE.left, ...(added > 0 ? [LANE.sum] : [])].map((y): [Vec3, Vec3] => [
        [x0, y, 0],
        [-x0, y, 0],
      ]),
      'muted',
      'axis',
      { name: 'Zero line of each wave' },
    ),
    ...wave('right', LANE.right, 'amber', '#efca6e', 'right', 'Wave running right'),
    ...wave('left', LANE.left, 'green', '#84c09e', 'left', 'Wave running left'),
    arrows([[-0.75, LANE.right, 1.25]], [[1.5, 0, 0]], 'amber', 'right', {
      name: 'Direction of the right-running wave',
      px: 4.5,
    }),
    arrows([[0.75, LANE.left, 1.25]], [[-1.5, 0, 0]], 'green', 'left', {
      name: 'Direction of the left-running wave',
      px: 4.5,
    }),
  ];
  if (added > 0)
    layers.push(
      ...wave('sum', LANE.sum, 'pos', '#f0a062', 'psi', 'Their sum: the standing wave'),
      atoms(
        [[x0, LANE.sum, 0], ...s.nodes.map((u) => [x0 + u, LANE.sum, 0] as Vec3), [-x0, LANE.sum, 0]],
        0.15,
        'crimson',
        'nodes',
        {
          name: 'Nodes (always zero)',
        },
      ),
      labels(
        [{ text: `sum = $psi_${s.n}$`, at: [0, LANE.sum - 1, low - 0.45], color: 'pos', size: 17 }],
        'psi',
      ),
    );
  layers.push(
    labels(
      [{ text: '$L$ = ' + fmt(s.L, 1) + ' Å', at: [0, back, high + 0.55], color: 'blue', size: 17 }],
      'width',
    ),
    arrows(
      [
        [0.75, back, high + 0.1],
        [-0.75, back, high + 0.1],
      ],
      [
        [-x0 - 0.75, 0, 0],
        [x0 + 0.75, 0, 0],
      ],
      'blue',
      'width',
      { px: 2 },
    ),
  );
  return {
    layers,
    describe:
      `A box ${fmt(s.L, 1)} Angstrom wide between two solid walls. At the back a wave runs right, in the middle an equal ` +
      'wave runs left' +
      (added > 0
        ? `; in front is their sum, sin(${s.n} pi x / L) times cos(omega t). The sum does not travel: it is zero at both ` +
          `walls and at ${s.nodes.length} node${s.nodes.length === 1 ? '' : 's'} inside, and only its height changes in time. `
        : '. Their sum is not drawn yet. ') +
      `Its energy is ${fmt(s.energy)} eV. Time is slowed down: one period takes ${SLOW} seconds on screen for every n, and ` +
      `${fmt(periodFs(s))} femtoseconds in reality.`,
    readouts: [
      { label: 'nodes inside', value: String(s.nodes.length) },
      { label: '$E_n$', value: `${fmt(s.energy)} eV` },
      { label: 'one period $h/E_n$', value: `${fmt(periodFs(s))} fs, shown in ${SLOW} s` },
    ],
    camera: { eye: [1.6, -14, 7.5] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: Math.max(5.5, s.L * 0.62) },
    axes: ['x (Å)', 'wave', 'psi'] as [string, string, string],
  };
}

/** The levels as rungs inside the box, drawn to one energy scale; the lit rung carries its wave. */
function ladder(p: Params, size: { W: number; H: number }) {
  const s = boxState(p);
  const top = boxEnergyEV(NMAX, 5) * 1.1;
  const [T, B] = [30, size.H - 14];
  const y = (e: number) => B - (Math.min(e, top) / top) * (B - T);
  const mid = size.W * 0.375;
  const half = size.W * 0.026 * s.L;
  const [xl, xr] = [mid - half, mid + half];
  const lv = Array.from({ length: NMAX }, (_, i) => i + 1);
  // names beside the rungs, moved apart where the rungs crowd
  const names: number[] = [];
  for (const n of lv) names.push(Math.min(y(boxEnergyEV(n, s.L)) + 4, (names[n - 2] ?? Infinity) - 15.5));
  names.forEach((v, i) => (names[i] = Math.min(v, B + 5 - 15.5 * i)));
  const f = blended(p, s);
  const e = boxEnergyEV(1, s.L) * smooth(p, 'n') ** 2;
  const wave: number[] = [];
  for (let i = 0; i <= 60; i++) {
    const x = (s.L * i) / 60;
    wave.push(xl + (2 * half * i) / 60, y(e) - 13 * f(x, clock(p)).sum);
  }
  const prims: Prim[] = [
    rect(xl - 9, T - 4, 9, B - T + 13, { fill: STONE[0], stroke: 'ink', w: 1, g: 'walls' }),
    rect(xr, T - 4, 9, B - T + 13, { fill: STONE[0], stroke: 'ink', w: 1, g: 'walls' }),
    rect(xl - 9, B, xr - xl + 18, 9, { fill: STONE[0], stroke: 'ink', w: 1, g: 'walls' }),
    ...arrow2(26, B, 26, T - 10, 'ink', 1.2),
    text('$E$ (eV)', 10, 14, 13),
    ...[0, 10, 20].flatMap((v) => [
      line(22, y(v), 26, y(v), 'ink', 1),
      text(String(v), 19, y(v) + 4, 11.5, { anchor: 'end', fill: 'muted' }),
    ]),
  ];
  for (const n of lv) {
    const on = n === s.n;
    const E = boxEnergyEV(n, s.L);
    const g = on ? 'level-now' : 'levels';
    prims.push(line(xl, y(E), xr, y(E), 'purple', on ? 4.5 : 2, { g, op: on ? 1 : 0.55 }));
    prims.push(line(xr + 11, y(E), size.W - 128, names[n - 1]! - 4, 'muted', 0.8, { g }));
    prims.push(
      text(`$n$ = ${n}:  ${fmt(E)} eV`, size.W - 122, names[n - 1]!, on ? 14.5 : 13, {
        fill: on ? 'purple' : 'muted',
        weight: on ? 600 : 400,
        g,
      }),
    );
  }
  if (smooth(p, 'added') > 0)
    prims.push(
      { k: 'path', p: [xl, y(e), ...wave, xr, y(e)], closed: true, fill: 'pos', op: 0.4, g: 'psi' },
      { k: 'path', p: wave, stroke: 'pos', w: 2, g: 'psi' },
    );
  return {
    prims,
    describe:
      `The first ${NMAX} energy levels of a box ${fmt(s.L, 1)} Angstrom wide, as rungs between its walls: ` +
      lv.map((m) => `${fmt(boxEnergyEV(m, s.L))} eV`).join(', ') +
      `. Level ${s.n} is lit. Each level is n squared times the lowest one.`,
  };
}

export const explainer: ExplainerDef = {
  id: 'box-standing',
  title: 'Standing waves in a box',
  summary:
    'Two waves running opposite ways add into a standing wave that fits the box; more nodes cost energy as n squared.',
  badge: 'computed',
  sources: ['S-047', 'S-031'],
  params: [
    { kind: 'step', id: 'n', label: 'Quantum number n', min: 1, max: NMAX, value: 1, physics: true },
    {
      kind: 'slider',
      id: 'L',
      label: 'Box width L',
      min: 3,
      max: 10,
      step: 0.5,
      value: 5,
      unit: 'Å',
      digits: 1,
      physics: true,
    },
    { kind: 'step', id: 'added', label: 'Add the two waves', min: 0, max: 1, value: 0, physics: true },
    { kind: 'time', id: 't', label: 'Time (periods)', period: 1, value: 0.08, physics: true },
  ],
  equation: String.raw`\htmlData{term=psi}{\sin\tfrac{n\pi x}{L}\,\cos\omega t} = \tfrac12\htmlData{term=right}{\sin(kx-\omega t)} + \tfrac12\htmlData{term=left}{\sin(kx+\omega t)}, \qquad \htmlData{term=energy}{E_n} = \frac{\htmlData{term=n}{n^2}\,\pi^2\hbar^2}{2m\,\htmlData{term=width}{L^2}}`,
  terms: [
    {
      id: 'psi',
      color: 'pos',
      label: 'psi_n',
      meaning: 'The standing wave: the sum of the two running waves.',
      groups: ['psi', 'nodes'],
    },
    {
      id: 'right',
      color: 'amber',
      label: 'right-running',
      meaning: 'Half a wave moving to the right.',
      groups: ['right'],
    },
    {
      id: 'left',
      color: 'green',
      label: 'left-running',
      meaning: 'Half a wave moving to the left.',
      groups: ['left'],
    },
    {
      id: 'energy',
      color: 'purple',
      label: 'E_n',
      meaning: 'The energy of level n: the thick rung of the ladder.',
      groups: ['level-now'],
    },
    {
      id: 'n',
      color: 'crimson',
      label: 'n^2',
      meaning: 'The quantum number squared. The wave has n minus 1 nodes (the balls) inside the box.',
      groups: ['nodes', 'levels', 'level-now'],
    },
    {
      id: 'width',
      color: 'blue',
      label: 'L^2',
      meaning: 'The width of the box, squared.',
      groups: ['width', 'walls'],
    },
  ],
  views: [{ id: 'main', title: 'Two running waves and their sum', build, sway: 5 }],
  art: [{ id: 'ladder', title: 'Energy ladder', build: ladder }],
  beats: [
    {
      id: 'two',
      narration:
        'Two equal waves run through a box in opposite directions. The walls send each one back into the other. This is slow motion: one real period is only 2.75 fs.',
      to: { n: 1, L: 5, added: 0 },
      ms: 0,
      hold: 4500,
      terms: ['right', 'left'],
    },
    {
      id: 'stand',
      narration:
        'Add the two, point by point. The sum in front no longer travels: it only swings up and down, and it stays zero at both walls. That is a standing wave.',
      to: { added: 1 },
      ms: 1500,
      hold: 6000,
      terms: ['psi'],
    },
    {
      id: 'n2',
      narration:
        'The next wave that fits has one node in the middle, a point that never moves. Its energy is 4 times the lowest: 6.02 eV against 1.50 eV in a 5 Å box.',
      to: { n: 2 },
      ms: 1200,
      hold: 4500,
      terms: ['n', 'energy'],
    },
    {
      id: 'n3',
      narration:
        'Two nodes, and 9 times the lowest energy. The rungs climb as n squared, so the gaps between them keep growing.',
      to: { n: 3 },
      ms: 1200,
      hold: 4500,
      terms: ['n', 'energy'],
    },
    {
      id: 'wider',
      narration:
        'Double the width of the box and every rung drops to a quarter: the lowest level falls from 1.50 eV to 0.38 eV. More room means less energy.',
      to: { L: 10 },
      ms: 3000,
      hold: 4500,
      terms: ['width', 'energy'],
    },
  ],
};
