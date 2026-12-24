// E13: from wavefunction to density (M17.5, D-177). Two electrons on a line (the soft-Coulomb model atom, solved exactly
// on a grid): Psi(x1, x2) is a hill over the plane of both positions. Squared, it is the chance of each pair of places.
// The hill is cut into slabs like a loaf, one per place x1; pushed together along x2, every slab becomes one bar whose
// height is the sum over the other electron: the density n(x1), whose area is 2.
// @source S-143 (soft-Coulomb 1D model atom), S-048 (two-electron singlet; the density from the wavefunction),
// S-049 (n(r) = N integral |Psi|^2 over the other coordinates)
import { densityOf, solveTwoElectron, type TwoElectronState } from '../../physics/twoelectron1d';
import { arrows, curve, fmt, labels, lines } from '../../viewer3d/kit';
import type { Color, Layer, MeshLayer, Params, Vec3 } from '../../viewer3d/types';
import { smooth } from '../../figure/board';
import { sampleFn } from '../plot';
import type { ExplainerDef } from '../types';

const L = 8; // half-width of the box, bohr
const M = 61; // interior grid points per axis
const W = 4; // the drawn window reaches 4 bohr each way; the electrons are almost never outside it
const SLABS = 16; // slabs along x1
const CUTS = 18; // pieces along x2
const ZS = 4.2; // drawn height of the hill (both of Psi and of |Psi|^2)
const NS = 4.4; // drawn height of the tallest density
const WALL = 0.9; // depth of the finished bars
/** Teal shades of the slabs (across x1, across x2) and of the one slab the story follows. */
const TONES = {
  psi: ['#d9731a', '#eb9a55'],
  square: ['#0b7f83', '#3fa3a5'],
  slab: ['#dda21a', '#efc55f'],
} as const;

export interface Model {
  s: TwoElectronState;
  n: Float64Array;
  psi2Max: number;
  /** Largest |Psi|, and the one sign Psi has everywhere (the singlet ground state has no node). */
  psiMax: number;
  sign: 1 | -1;
}

const cache = new Map<string, Model>();

/** The exact two-electron ground state with the repulsion on (lambda 1) or off (lambda 0), solved once. */
export function model(repulsion: string): Model {
  const hit = cache.get(repulsion);
  if (hit) return hit;
  const s = solveTwoElectron({ L, M, lambda: repulsion === 'off' ? 0 : 1 });
  let psi2Max = 0;
  let total = 0;
  for (const v of s.psi) {
    psi2Max = Math.max(psi2Max, v * v);
    total += v;
  }
  const m: Model = {
    s,
    n: densityOf(s.psi, s.M, s.h),
    psi2Max,
    psiMax: Math.sqrt(psi2Max),
    sign: total < 0 ? -1 : 1,
  };
  cache.set(repulsion, m);
  return m;
}

/** Linear interpolation of a grid function at x (zero at the walls, which the interior grid leaves out). */
function lerp1(m: Model, f: (i: number) => number, x: number): number {
  const { x: xs, h } = m.s;
  const u = (x - xs[0]!) / h;
  const i = Math.floor(u);
  const a = (k: number) => (k < 0 || k >= m.s.M ? 0 : f(k));
  return a(i) * (1 - (u - i)) + a(i + 1) * (u - i);
}

/** |Psi(x1, x2)|^2 by bilinear interpolation. */
export function psi2(m: Model, x1: number, x2: number): number {
  const { x: xs, h, M: n } = m.s;
  const v = (x2 - xs[0]!) / h;
  const j = Math.floor(v);
  const row = (k: number) => (k < 0 || k >= n ? 0 : lerp1(m, (i) => m.s.psi[i + n * k]! ** 2, x1));
  return row(j) * (1 - (v - j)) + row(j + 1) * (v - j);
}

/** Psi(x1, x2) by bilinear interpolation, with the overall sign (which carries no physics) chosen positive. */
export function psi(m: Model, x1: number, x2: number): number {
  const { x: xs, h, M: n } = m.s;
  const v = (x2 - xs[0]!) / h;
  const j = Math.floor(v);
  const row = (k: number) => (k < 0 || k >= n ? 0 : lerp1(m, (i) => m.s.psi[i + n * k]!, x1));
  return m.sign * (row(j) * (1 - (v - j)) + row(j + 1) * (v - j));
}

/** n(x) by interpolation. */
export const density = (m: Model, x: number): number => lerp1(m, (i) => m.n[i]!, x);

/** The integral of n over the line (2 for two electrons). */
export function electrons(m: Model): number {
  let s = 0;
  for (const v of m.n) s += v * m.s.h;
  return s;
}

/** The slice x1 fixed, summed over x2: 2 h sum |Psi(x1, x2_j)|^2 on the grid. Equals n at a grid point. */
export function sliceSum(m: Model, i: number): number {
  let s = 0;
  for (let j = 0; j < m.s.M; j++) s += 2 * m.s.h * m.s.psi[i + m.s.M * j]! ** 2;
  return s;
}

const mixHex = (a: string, b: string, k: number): Color => {
  const c = [1, 3, 5].map((i) => {
    const [x, y] = [parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16)];
    return Math.round(x + (y - x) * k)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${c.join('')}`;
};

/** Heights of Psi and |Psi|^2 at the middle of every piece, and the bar of every slab: they do not move, so once each. */
const tables = new Map<Model, { psi: number[][]; sq: number[][]; bar: number[] }>();
const DX = (2 * W) / SLABS;
const xOf = (i: number) => -W + (i + 0.5) * DX;
function table(m: Model) {
  let t = tables.get(m);
  if (!t) {
    const on = model('on');
    const nk = NS / Math.max(...on.n);
    const at = (f: (a: number, b: number) => number) =>
      Array.from({ length: SLABS }, (_, i) =>
        Array.from({ length: CUTS }, (_, j) => f(xOf(i), -W + ((j + 0.5) * 2 * W) / CUTS)),
      );
    t = {
      psi: at((a, b) => (ZS / on.psiMax) * psi(m, a, b)),
      sq: at((a, b) => (ZS / on.psi2Max) * psi2(m, a, b)),
      bar: Array.from({ length: SLABS }, (_, i) => nk * density(m, xOf(i))),
    };
    tables.set(m, t);
  }
  return t;
}

/** The slab that holds x1. */
export const slabOf = (x1: number): number => Math.min(SLABS - 1, Math.max(0, Math.floor((x1 + W) / DX)));

function build(p: Params) {
  const m = model(String(p.repulsion));
  const sq = Number(p.square);
  const s = Number(p.squash);
  const x1 = Number(p.probe);
  const t = table(m);
  const hot = Number(p.slab) > 0 || smooth(p, 'slab') > 0 ? slabOf(x1) : -1;
  // height over the plane, and where a point at x2 stands while everything is pushed to the back wall
  const z = (i: number, j: number) =>
    i < 0 || i >= SLABS || j < 0 || j >= CUTS
      ? 0
      : (1 - s) * ((1 - sq) * t.psi[i]![j]! + sq * t.sq[i]![j]!) + s * t.bar[i]!;
  const back = (j: number) => {
    const u = j / CUTS;
    return (1 - s) * (-W + 2 * W * u) + s * (W - WALL * (1 - u));
  };
  const mesh = (color: Color, group: string, name?: string): MeshLayer & { indices: number[] } => ({
    kind: 'mesh',
    positions: [],
    indices: [],
    color,
    group,
    flat: true,
    outline: false,
    ...(name ? { name } : {}),
  });
  const side = mesh(
    mixHex(TONES.psi[0], TONES.square[0], sq),
    'surface',
    'Psi over both positions, cut into slabs',
  );
  const top = mesh(mixHex(TONES.psi[1], TONES.square[1], sq), 'surface');
  const hs = mesh(TONES.slab[0], 'slice', 'The slab at x1');
  const ht = mesh(TONES.slab[1], 'slice');
  const face = (l: MeshLayer & { indices: number[] }, ...q: Vec3[]) => {
    const n = l.positions.length / 3;
    for (const v of q) l.positions.push(...v);
    l.indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const FLAT = 0.02; // pieces lower than this are left to the floor
  const ridge: Layer[] = [];
  for (let i = 0; i <= SLABS; i++) {
    const xa = -W + i * DX;
    const xb = xa + DX;
    const edge: Vec3[] = [];
    for (let j = 0; j < CUTS; j++) {
      const [ya, yb] = [back(j), back(j + 1)];
      const h = z(i, j);
      const before = z(i - 1, j);
      // the step between this slab and the one before it
      if (Math.abs(h - before) > FLAT) {
        const l = i - 1 === hot || i === hot ? hs : side;
        const lo = Math.min(h, before);
        const hi = Math.max(h, before);
        face(l, [xa, ya, lo], [xa, yb, lo], [xa, yb, hi], [xa, ya, hi]);
      }
      // the higher of the two gives the outline of the step
      if (before > h + FLAT) edge.push([xa, ya, before], [xa, yb, before]);
      if (i < SLABS && h > FLAT)
        face(i === hot ? ht : top, [xa, ya, h], [xb, ya, h], [xb, yb, h], [xa, yb, h]);
      // the front end and the steps along x2
      const step = z(i, j - 1);
      if (i < SLABS && Math.abs(h - step) > FLAT)
        face(
          i === hot ? hs : side,
          [xa, ya, Math.min(h, step)],
          [xb, ya, Math.min(h, step)],
          [xb, ya, Math.max(h, step)],
          [xa, ya, Math.max(h, step)],
        );
    }
    if (edge.length > 1) ridge.push(curve(edge, 'ink', i - 1 === hot ? 'slice' : 'surface', { px: 1 }));
  }
  const c0 = -W - 0.05;
  const layers: Layer[] = [
    lines(
      [
        [
          [c0, c0, 0],
          [W, c0, 0],
        ],
        [
          [W, c0, 0],
          [W, W, 0],
        ],
        [
          [W, W, 0],
          [c0, W, 0],
        ],
        [
          [c0, W, 0],
          [c0, c0, 0],
        ],
      ],
      'muted',
      'axis',
      { name: 'The plane of both positions', px: 1.4 },
    ),
    arrows(
      [
        [c0, c0 - 0.5, 0],
        [W + 0.5, c0, 0],
      ],
      [
        [2 * W + 0.4, 0, 0],
        [0, 2 * W + 0.4, 0],
      ],
      'ink',
      'axis',
      { px: 1.8 },
    ),
    ...[side, top, hs, ht].filter((l) => l.indices.length),
    ...ridge,
    labels(
      [
        { text: '$x_1$ (electron 1)', at: [0, -W - 1.5, 0], size: 16 },
        { text: '$x_2$ (electron 2)', at: [W + 1.9, 0, 0], size: 16 },
      ],
      'axis',
    ),
  ];
  const lift = NS + 0.55;
  // Psi, |Psi|^2 and n are each drawn to their own height, so the picture names the real one
  const own = (peak: number, unit: string, at: Vec3, color: Color) => ({
    text: `(own scale: peak ${fmt(peak, 2)} per ${unit})`,
    at,
    color,
    size: 14,
  });
  if (s < 0.5) {
    const at: Vec3 = [0, 0.8, lift + 0.95];
    const under: Vec3 = [0, 0.8, lift + 0.2];
    layers.push(
      labels(
        sq < 0.5
          ? [
              { text: '$Psi(x_1, x_2)$', at, color: 'orange', size: 21 },
              own(m.psiMax, 'bohr', under, 'orange'),
            ]
          : [
              { text: '$|Psi(x_1, x_2)|^2$', at, color: 'teal', size: 21 },
              own(m.psi2Max, 'bohr²', under, 'teal'),
            ],
        'surface',
      ),
    );
  } else
    layers.push(
      labels(
        [
          { text: '$n(x)$', at: [0, W, lift + 1.4], color: 'teal', size: 21 },
          own(Math.max(...m.n), 'bohr', [0, W, lift + 0.65], 'teal'),
        ],
        'density',
      ),
    );
  // the push along x2
  if (Number(p.slab) > 0 && s < 0.96)
    layers.push(
      arrows(
        [-3, 3].map((x) => [x, -W + 0.4 + 5.2 * s, 0.35] as Vec3),
        [-3, 3].map(() => [0, 5.6 - 4.4 * s, 0] as Vec3),
        'crimson',
        'sweep',
        { name: 'Adding up along x2', px: 5 },
      ),
    );
  if (s > 0.98)
    layers.push(
      curve(
        sampleFn((a) => (NS / Math.max(...model('on').n)) * density(m, a), -W, W, 80).map(
          ([a, q]) => [a, W - WALL - 0.18, q] as Vec3,
        ),
        'ink',
        'density',
        { name: 'Density n(x)', px: 2.4 },
      ),
    );
  const what = sq < 0.5 ? 'Psi(x1, x2)' : '|Psi(x1, x2)|^2';
  return {
    layers,
    describe:
      `Two electrons on a line, ${p.repulsion === 'off' ? 'with their repulsion switched off' : 'repelling each other'}. ` +
      (s < 0.02
        ? `A hill over the plane of both positions shows ${what}, cut into ${SLABS} slabs along x1 and drawn from ` +
          `-${W} to ${W} bohr. `
        : `The ${SLABS} slabs of |Psi|^2 are pushed together along x2, ${fmt(100 * s, 0)} percent of the way; each becomes ` +
          'a bar as high as its sum. ') +
      `The density at x = ${fmt(x1)} bohr is ${fmt(density(m, x1), 3)} per bohr, and the area under the whole density is ` +
      `${fmt(electrons(m), 3)} electrons.`,
    readouts: [
      { label: `$n$ at $x$ = ${fmt(x1)}`, value: `${fmt(density(m, x1), 3)} per bohr` },
      { label: 'area under $n$', value: fmt(electrons(m), 3) },
    ],
    camera: { eye: [12, -13, 11] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 1.2] as Vec3, radius: 7 },
    axes: ['x1 (bohr)', 'x2 (bohr)', '|Psi|^2'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'wavefunction-to-density',
  title: 'From a wavefunction to a density',
  summary:
    'Adding up |Psi|^2 over every position of the other electrons turns a surface over many coordinates into one curve: the density.',
  badge: 'toy-model',
  banner:
    'A model: two electrons on a line around a soft nucleus, solved exactly on a grid. Lengths in bohr.',
  sources: ['S-143', 'S-048', 'S-049'],
  params: [
    {
      kind: 'slider',
      id: 'square',
      label: 'Square the wavefunction',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
    { kind: 'step', id: 'slab', label: 'Follow one slab', min: 0, max: 1, value: 0, physics: true },
    {
      kind: 'slider',
      id: 'squash',
      label: 'Add up along x2',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'probe',
      label: 'Position x1',
      min: -3.9,
      max: 3.9,
      step: 0.1,
      value: 0,
      unit: 'bohr',
      digits: 1,
      physics: true,
    },
    {
      kind: 'select',
      id: 'repulsion',
      label: 'Electron repulsion',
      options: [
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
      ],
      value: 'on',
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=n}{n(x)} = \htmlData{term=two}{2} \htmlData{term=sum}{\int dx_2}\, \htmlData{term=psi}{|\Psi(x, x_2)|^2}`,
  terms: [
    {
      id: 'n',
      color: 'teal',
      label: 'n(x)',
      meaning: 'The density: how many electrons per bohr at x.',
      groups: ['density', 'n-plot'],
    },
    {
      id: 'two',
      color: 'rust',
      label: '2',
      meaning: 'Either electron can be the one at x, so the count is doubled; the area under n is 2.',
      groups: ['probe', 'n-plot'],
    },
    {
      id: 'sum',
      color: 'crimson',
      label: '$∫ dx_2$',
      meaning: 'Adding up over every position of the other electron.',
      groups: ['sweep', 'slice', 'slice-mark'],
    },
    {
      id: 'psi',
      color: 'orange',
      label: '$|Psi|^2$',
      meaning: 'The probability of finding electron 1 at x1 and electron 2 at x2 at the same time.',
      groups: ['surface'],
    },
  ],
  views: [{ id: 'main', title: 'The wavefunction over both positions', build }],
  plots: [
    {
      id: 'n',
      title: 'Density',
      build(p) {
        const m = model(String(p.repulsion));
        const x1 = Number(p.probe);
        return {
          xLabel: 'x (bohr)',
          yLabel: '$n$ (per bohr)',
          xRange: [-W, W],
          yRange: [0, 1.2],
          series: [
            {
              id: 'n-plot',
              label: '$n(x)$',
              points: sampleFn((a) => density(m, a), -W, W, 200),
              color: 'teal',
              fill: true,
            },
            ...(p.repulsion === 'off'
              ? [
                  {
                    id: 'n-other',
                    label: 'with repulsion',
                    points: sampleFn((a) => density(model('on'), a), -W, W, 200),
                    color: 'muted' as const,
                    dashed: true,
                  },
                ]
              : []),
          ],
          markers:
            Number(p.slab) > 0
              ? [
                  { id: 'slice-mark', x: x1, color: 'amber' },
                  { id: 'probe', x: x1, y: density(m, x1), label: '$n(x_1)$', color: 'amber' },
                ]
              : [],
          describe:
            p.repulsion === 'off'
              ? `The density n(x) without the repulsion (filled) and with it (dashed). At the centre n is ` +
                `${fmt(density(m, 0), 2)} per bohr against ${fmt(density(model('on'), 0), 2)}; the area under each curve is 2.`
              : `The density n(x) of the two electrons. At the centre n is ${fmt(density(m, 0), 2)} per bohr, and the area ` +
                `under the curve is 2.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'surface',
      narration:
        'Two electrons on a line share one wavefunction, Psi. It needs both positions at once, so it is a hill over a plane: along one side where electron 1 is, along the other where electron 2 is.',
      to: { square: 0, squash: 0, probe: 0, slab: 0, repulsion: 'on' },
      ms: 0,
      hold: 4200,
      terms: ['psi'],
    },
    {
      id: 'square',
      narration:
        'Square it. The low slopes sink and the hill gets steeper: its height is now the chance of finding electron 1 here and electron 2 there at the same time.',
      to: { square: 1 },
      ms: 2600,
      hold: 3000,
      terms: ['psi'],
    },
    {
      id: 'slice',
      narration:
        'Fix electron 1 at one place: that is one slab of the hill. Electron 2 may be anywhere along it, so its chances must be added up along the slab.',
      to: { slab: 1, probe: 0.75 },
      ms: 2600,
      hold: 3200,
      terms: ['sum', 'psi'],
    },
    {
      id: 'collapse',
      narration:
        'Push every slab together along the second axis. Each one becomes a single bar, and the row of bars is the density n(x). Its area is 2: the two electrons.',
      to: { squash: 1 },
      ms: 4200,
      hold: 4200,
      terms: ['sum', 'n', 'two'],
    },
    {
      id: 'repulsion',
      narration:
        'Switch the repulsion off and the electrons crowd the centre: n there rises from 0.92 to 1.06 per bohr. The density keeps a trace of how they avoid each other.',
      to: { repulsion: 'off' },
      ms: 0,
      ease: 'cut',
      hold: 4800,
      terms: ['n'],
    },
  ],
};
