// E10: the particle in a box as a standing wave (M17.5, D-177). A wave running right and one running left, each half the
// height, add into psi_n = sin(n pi x / L) cos(omega t): the sum no longer travels, it only breathes, and it is zero at
// both walls. Raising n adds nodes; the energy ladder beside it grows as n squared and falls as 1 / L squared.
// @source S-047 (Griffiths and Schroeter: infinite square well, E_n = n^2 pi^2 hbar^2 / (2 m L^2), standing waves)
// @source S-031 (hbar^2 / 2m = 3.80998 eV Angstrom^2)
import { boxEnergyEV, boxInteriorNodes } from '../../physics/box';
import { arrows, curve, fmt, graph1d, labels, lines, points } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const LANE = 1.6; // y offset of the two running waves
const H = 1.3; // drawn height of a wave of unit amplitude
const TAU = 2 * Math.PI;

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

function build(p: Params) {
  const s = boxState(p);
  const t = Number(p.t);
  const x0 = -s.L / 2;
  const at = (lane: number) => (x: number, y: number) => [x0 + x, lane, H * 2 * y] as Vec3;
  const wall = (x: number): [Vec3, Vec3][] => [
    [
      [x, -LANE - 0.4, -H * 1.2],
      [x, -LANE - 0.4, H * 1.2],
    ],
    [
      [x, LANE + 0.4, -H * 1.2],
      [x, LANE + 0.4, H * 1.2],
    ],
    [
      [x, -LANE - 0.4, -H * 1.2],
      [x, LANE + 0.4, -H * 1.2],
    ],
  ];
  const layers: Layer[] = [
    lines([...wall(x0), ...wall(-x0)], 'ink', 'walls', { name: 'Walls of the box' }),
    curve(
      graph1d((x) => parts(s, x, t).right, 0, s.L, 160, at(LANE)),
      'pos',
      'right',
      { name: 'Wave running right' },
    ),
    curve(
      graph1d((x) => parts(s, x, t).left, 0, s.L, 160, at(-LANE)),
      'neg',
      'left',
      { name: 'Wave running left' },
    ),
    curve(
      graph1d((x) => parts(s, x, t).sum, 0, s.L, 200, at(0)),
      'accent',
      'psi',
      { name: 'Their sum: the standing wave', tube: 0.05 },
    ),
    arrows([[x0 + s.L * 0.15, LANE, H * 1.15]], [[0.9, 0, 0]], 'pos', 'right', {
      name: 'Direction of the right-running wave',
      thickness: 0.03,
    }),
    arrows([[-x0 - s.L * 0.15, -LANE, H * 1.15]], [[-0.9, 0, 0]], 'neg', 'left', {
      name: 'Direction of the left-running wave',
      thickness: 0.03,
    }),
    points([[x0, 0, 0], ...s.nodes.map((u) => [x0 + u, 0, 0] as Vec3), [-x0, 0, 0]], 'ink', 0.16, 'nodes', {
      name: 'Nodes (always zero)',
    }),
    labels(
      [
        { text: 'right', at: [x0 - 0.6, LANE, 0] },
        { text: 'left', at: [x0 - 0.6, -LANE, 0] },
        { text: `sum, n = ${s.n}`, at: [x0 - 0.9, 0, 0] },
        { text: `L = ${fmt(s.L, 1)} A`, at: [0, LANE + 0.6, -H * 1.3] },
      ],
      'labels',
    ),
  ];
  return {
    layers,
    describe:
      `A box ${fmt(s.L, 1)} Angstrom wide. At the back a wave runs right, at the front an equal wave runs left; in the ` +
      `middle is their sum, sin(${s.n} pi x / L) times cos(omega t). The sum does not travel: it is zero at both walls ` +
      `and at ${s.nodes.length} node${s.nodes.length === 1 ? '' : 's'} inside, and only its height breathes in time. ` +
      `Its energy is ${fmt(s.energy)} eV.`,
    readouts: [
      { label: 'n', value: String(s.n) },
      { label: 'nodes inside', value: String(s.nodes.length) },
      { label: 'E_n', value: `${fmt(s.energy)} eV` },
    ],
    camera: { eye: [2, -14, 7] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: Math.max(5.5, s.L * 0.62) },
    axes: ['x (A)', 'lane', 'psi'] as [string, string, string],
  };
}

const NMAX = 4;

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
      unit: 'Angstrom',
      digits: 1,
      physics: true,
    },
    { kind: 'time', id: 't', label: 'Time (periods)', period: 1, value: 0, physics: true },
  ],
  equation: String.raw`\htmlData{term=psi}{\sin\tfrac{n\pi x}{L}\,\cos\omega t} = \tfrac12\htmlData{term=right}{\sin(kx-\omega t)} + \tfrac12\htmlData{term=left}{\sin(kx+\omega t)}, \qquad \htmlData{term=energy}{E_n} = \frac{\htmlData{term=n}{n^2}\,\pi^2\hbar^2}{2m\,\htmlData{term=width}{L^2}}`,
  terms: [
    {
      id: 'psi',
      label: 'psi_n',
      meaning: 'The standing wave: the sum of the two running waves.',
      groups: ['psi', 'nodes'],
    },
    { id: 'right', label: 'right-running', meaning: 'Half a wave moving to the right.', groups: ['right'] },
    { id: 'left', label: 'left-running', meaning: 'Half a wave moving to the left.', groups: ['left'] },
    {
      id: 'energy',
      label: 'E_n',
      meaning: 'The energy of level n: the rung of the ladder that is lit.',
      groups: ['level-now'],
    },
    {
      id: 'n',
      label: 'n squared',
      meaning: 'The quantum number: n minus 1 nodes inside.',
      groups: ['nodes', 'levels'],
    },
    { id: 'width', label: 'L squared', meaning: 'The width of the box.', groups: ['walls'] },
  ],
  views: [{ id: 'main', title: 'Two running waves and their sum', build }],
  plots: [
    {
      id: 'ladder',
      title: 'Energy ladder',
      build(p) {
        const s = boxState(p);
        const top = boxEnergyEV(NMAX, 3) * 1.08;
        const lv = Array.from({ length: NMAX }, (_, i) => i + 1);
        return {
          xLabel: 'level',
          yLabel: 'E (eV)',
          xRange: [0, 1],
          yRange: [0, top],
          series: [],
          markers: [
            ...lv
              .filter((m) => m !== s.n)
              .map((m) => ({
                id: 'levels',
                h: boxEnergyEV(m, s.L),
                label: `n = ${m}`,
                color: 'muted' as const,
              })),
            { id: 'level-now', h: s.energy, label: `n = ${s.n}: ${fmt(s.energy)} eV`, color: 'accent' },
          ],
          describe:
            `The first ${NMAX} energy levels of a box ${fmt(s.L, 1)} Angstrom wide: ` +
            lv.map((m) => `${fmt(boxEnergyEV(m, s.L))} eV`).join(', ') +
            `. Level ${s.n} is lit. Each level is n squared times the lowest one.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'two',
      narration:
        'Two equal waves run through the box in opposite directions: one to the right at the back, one to the left at the front.',
      to: { n: 1, L: 5, t: 0.08 },
      ms: 0,
      hold: 1600,
      terms: ['right', 'left'],
    },
    {
      id: 'stand',
      narration:
        'Add them and the sum stops travelling. It only breathes up and down, and it is always zero at the walls: a standing wave.',
      to: { t: 1.08 },
      ms: 3600,
      ease: 'linear',
      terms: ['psi'],
    },
    {
      id: 'n2',
      narration:
        'The next wave that fits has one node in the middle. Its energy is 4 times the lowest: 6.02 eV against 1.50 eV in a 5 Angstrom box.',
      to: { n: 2 },
      ms: 0,
      ease: 'cut',
      hold: 2200,
      terms: ['n', 'energy'],
    },
    {
      id: 'n3',
      narration: 'Two nodes, and 9 times the lowest energy: the ladder grows as n squared.',
      to: { n: 3 },
      ms: 0,
      ease: 'cut',
      hold: 2200,
      terms: ['n', 'energy'],
    },
    {
      id: 'wider',
      narration:
        'Double the width of the box and every rung drops to a quarter: the lowest level falls from 1.50 eV to 0.38 eV.',
      to: { n: 1, L: 10 },
      ms: 2400,
      terms: ['width', 'energy'],
    },
  ],
};
