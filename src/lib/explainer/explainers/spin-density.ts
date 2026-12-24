// E29: spin up, spin down (M17.7, D-177). In a spin-polarised calculation each spin has its own density. On a chain of
// eight atoms with two electrons each, moving electrons from spin down to spin up builds a magnetisation density
// m = n_up - n_down, drawn as arrows along z (collinear, ISPIN = 2). Alternate the signs for an antiferromagnet. Free the
// arrows and the moment can turn from atom to atom (non-collinear): a flat helix from the library's spin textures.
// @source S-059 (Blundell: spin densities, magnetisation, ferro- and antiferromagnetic order, helices), S-065 (VASP
// wiki: ISPIN, MAGMOM, LNONCOLLINEAR)
import { textureSpin } from '../../physics/spintexture';
import { arrow2, line, rect, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { curtain } from '../../figure/shapes3d';
import { arrows, atoms, curve, fmt, labels, lines } from '../../viewer3d/kit';
import type { Color, Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const SITES = 8;
const A = 1.6; // drawn spacing, also the length unit
const W = 0.35; // width of an atom's density
const NZ = 1.25; // drawn height per electron per length
const AK = 1.6; // drawn arrow length per Bohr magneton
const UP = 3.6; // height of the axis the densities stand on

const g = (x: number, c: number) => Math.exp(-((x - c) ** 2) / (2 * W * W)) / (Math.sqrt(2 * Math.PI) * W);
const site = (j: number) => (j - (SITES - 1) / 2) * A;

/** Direction of the moment on atom j for an order. */
export function moment(order: string, j: number): Vec3 {
  if (order === 'afm') return [0, 0, j % 2 === 0 ? 1 : -1];
  if (order === 'helix') {
    const s = textureSpin({ kind: 'helix', angle: 0, q: 1 / SITES }, j);
    return [s[0], s[1], s[2]];
  }
  return [0, 0, 1];
}

/** Spin densities along the chain for moment mu (Bohr magnetons per atom, 0 to 2) and an order; collinear only. */
export function spinDensities(mu: number, order: string, x: number): { up: number; down: number } {
  let up = 0;
  let down = 0;
  for (let j = 0; j < SITES; j++) {
    const s = moment(order, j)[2];
    up += ((2 + s * mu) / 2) * g(x, site(j));
    down += ((2 - s * mu) / 2) * g(x, site(j));
  }
  return { up, down };
}

/** Total moment vector of the chain (sum of the site moments, Bohr magnetons). */
export const totalMoment = (mu: number, order: string): Vec3 =>
  [0, 1, 2].map((k) =>
    Array.from({ length: SITES }, (_, j) => mu * moment(order, j)[k]!).reduce((a, b) => a + b, 0),
  ) as Vec3;

function build(p: Params) {
  const mu = Number(p.mu);
  const order = String(p.order);
  const half = ((SITES + 0.6) / 2) * A;
  const collinear = order !== 'helix';
  const js = Array.from({ length: SITES }, (_, j) => j);
  const layers: Layer[] = [
    lines(
      [
        [
          [-half, 0, 0],
          [half, 0, 0],
        ],
      ],
      'ink',
      'atoms',
      { px: 2 },
    ),
    atoms(
      js.map((j) => [site(j), 0, 0] as Vec3),
      0.42,
      'amber',
      'atoms',
      { name: 'Eight atoms, two electrons each' },
    ),
  ];
  const T = totalMoment(mu, order);
  if (collinear) {
    const xs = Array.from({ length: 145 }, (_, i) => -half + (i / 144) * 2 * half);
    const d = xs.map((x) => spinDensities(mu, order, x));
    const up = xs.map((x, i): Vec3 => [x, 0, UP + NZ * d[i]!.up]);
    // spin down hangs below the axis, so the two are told apart by side as well as by tone
    const down = xs.map((x, i): Vec3 => [x, 0, UP - NZ * d[i]!.down]);
    const base = (q: Vec3): Vec3 => [q[0], 0, UP];
    layers.push(
      curtain(up, base, 'orange', 'up', { opacity: 1, max: 100 }),
      curve(up, 'orange', 'up', { name: 'Spin-up density, above the line', px: 2.6 }),
      curtain(down, base, 'blue', 'down', { opacity: 1, max: 100 }),
      curve(down, 'blue', 'down', { name: 'Spin-down density, below the line', px: 2.6 }),
      lines(
        [
          [
            [-half, 0, UP],
            [half, 0, UP],
          ],
        ],
        'ink',
        'axis',
        { px: 1.6 },
      ),
      labels([{ text: '$n_{↑}$', at: [-half - 0.75, 0, UP + 0.6], color: 'orange', size: 20 }], 'up'),
      labels([{ text: '$n_{↓}$', at: [-half - 0.75, 0, UP - 0.6], color: 'blue', size: 20 }], 'down'),
    );
  }
  if (mu > 0.01) {
    const tips = js.map((j) => moment(order, j).map((v) => v * mu * AK) as Vec3);
    layers.push(
      arrows(
        // a little towards the reader so the ball never hides it
        js.map(
          (j) =>
            [
              site(j),
              -0.5 - (collinear ? tips[j]![1] / 2 : 0),
              0.2 - (collinear ? tips[j]![2] / 2 : 0),
            ] as Vec3,
        ),
        tips,
        js.map((j) => (collinear ? (moment(order, j)[2] > 0 ? 'orange' : 'blue') : 'teal')),
        'm',
        { name: 'Magnetisation on each atom', px: collinear ? 6 : 5.5 },
      ),
      labels([{ text: '$*m*$', at: [-half - 0.75, 0, 0], color: 'teal', size: 20 }], 'm'),
    );
    if (!collinear) {
      // the tips lie on a helix: one full turn over eight atoms
      const r = mu * AK;
      const path = Array.from({ length: 97 }, (_, i): Vec3 => {
        const j = ((SITES - 1) * i) / 96;
        const m = moment(order, j);
        return [site(j), -0.5 + r * m[1], 0.2 + r * m[2]];
      });
      layers.push(
        curtain(path, (q) => [q[0], -0.5, 0.2], 'teal', 'm', { opacity: 0.3, max: 64 }),
        curve(path, 'teal', 'm', { px: 2 }),
      );
    }
  }
  return {
    layers,
    describe:
      `Eight atoms in a row, each with two electrons and a moment of ${fmt(mu)} Bohr magnetons. ` +
      (order === 'fm'
        ? mu > 0.01
          ? 'All moments point up (ferromagnet).'
          : 'Spin up and spin down balance, so no moment is drawn.'
        : order === 'afm'
          ? 'The moments alternate up and down (antiferromagnet).'
          : 'The moments turn by 45 degrees from atom to atom in the yz plane (a helix, non-collinear).') +
      (collinear
        ? ' Above the row the spin-up density stands on a line and the spin-down density hangs below it.'
        : '') +
      ` The total moment is (${T.map((v) => fmt(v)).join(', ')}) Bohr magnetons.`,
    readouts: [
      { label: 'moment per atom', value: `${fmt(mu)} μB` },
      { label: 'total moment', value: `${fmt(Math.hypot(...T))} μB` },
    ],
    camera: { eye: (collinear ? [-1.5, -12, 2.2] : [-5.5, -10.5, 3.6]) as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 1] as Vec3, radius: 7.5 },
    axes: ['x', 'y', 'z'] as [string, string, string],
  };
}

/** Two columns of charge: how the two electrons of one atom are shared between the spins, or the arrows added tip to tail. */
function count(p: Params, { W, H }: { W: number; H: number }) {
  const mu = Number(p.mu);
  const order = String(p.order);
  const T = totalMoment(mu, order);
  const prims: Prim[] = [];
  const y0 = H - 40;
  const u = (H - 92) / 2; // pixels per electron
  const bar = (x: number, n: number, fill: Color, name: string, g: string) =>
    prims.push(
      rect(x - 24, y0 - n * u, 48, n * u, { fill, stroke: 'ink', w: 1.2, g }),
      text(fmt(n, 1), x, y0 - n * u - 8, 14, { anchor: 'middle', weight: 600, fill, g }),
      text(name, x, y0 + 20, 15, { anchor: 'middle', fill, g }),
    );
  if (order !== 'helix') {
    const flip = order === 'afm';
    const [hi, lo] = [(2 + mu) / 2, (2 - mu) / 2];
    for (const [k, c] of (flip ? [W * 0.27, W * 0.73] : [W * 0.42]).entries()) {
      bar(c - 30, k ? lo : hi, 'orange', '$n_{↑}$', 'up');
      bar(c + 30, k ? hi : lo, 'blue', '$n_{↓}$', 'down');
    }
    prims.push(line(flip ? 14 : W * 0.42 - 68, y0, flip ? W - 14 : W * 0.42 + 68, y0, 'ink', 1.4));
    if (flip)
      prims.push(
        text('odd atoms', W * 0.27, 18, 12.5, { anchor: 'middle' }),
        text('even atoms', W * 0.73, 18, 12.5, { anchor: 'middle' }),
      );
    else
      prims.push(
        text(`$m$ = ${fmt(mu)}`, W - 12, H * 0.44, 16, { anchor: 'end', fill: 'teal', g: 'm' }),
        text(`total ${fmt(T[2])} $mu_B$`, W - 12, H * 0.44 + 20, 12.5, { anchor: 'end', g: 'm' }),
      );
  } else {
    // seen along the row, the eight moments are the sides of a closed octagon
    const side = Math.min(W, H) * 0.24;
    const pts: [number, number][] = [[0, 0]];
    for (let j = 0; j < SITES; j++) {
      const m = moment(order, j);
      const q = pts[pts.length - 1]!;
      pts.push([q[0] + m[1] * side * mu, q[1] - m[2] * side * mu]);
    }
    const mid = (k: 0 | 1) => (Math.max(...pts.map((q) => q[k])) + Math.min(...pts.map((q) => q[k]))) / 2;
    const [ox, oy] = [W * 0.36 - mid(0), H / 2 - mid(1)];
    for (let j = 0; j < SITES; j++)
      prims.push(
        ...arrow2(pts[j]![0] + ox, pts[j]![1] + oy, pts[j + 1]![0] + ox, pts[j + 1]![1] + oy, 'teal', 3, {
          g: 'm',
        }),
      );
    prims.push(
      text('tip to tail they', W - 12, H / 2 - 10, 12.5, { anchor: 'end' }),
      text('close: total 0', W - 12, H / 2 + 8, 12.5, { anchor: 'end' }),
    );
  }
  return {
    prims,
    describe:
      order === 'helix'
        ? 'The eight moments drawn tip to tail close into an octagon: their sum is zero.'
        : `The two electrons of one atom are shared as ${fmt((2 + mu) / 2, 1)} of the larger spin and ${fmt((2 - mu) / 2, 1)} of the other.`,
  };
}

export const explainer: ExplainerDef = {
  id: 'spin-density',
  title: 'Spin up, spin down',
  summary:
    'Each spin has its own density; their difference is the magnetisation, collinear along one axis or free to turn.',
  badge: 'illustrative',
  banner: 'Invented smooth atomic densities on a chain; the counting of moments and the helix are exact.',
  sources: ['S-059', 'S-065'],
  params: [
    {
      kind: 'slider',
      id: 'mu',
      label: 'Moment per atom',
      min: 0,
      max: 2,
      step: 0.05,
      value: 0,
      unit: 'μB',
      digits: 2,
      physics: true,
    },
    {
      kind: 'select',
      id: 'order',
      label: 'Order',
      options: [
        { value: 'fm', label: 'Ferromagnet' },
        { value: 'afm', label: 'Antiferromagnet' },
        { value: 'helix', label: 'Helix (non-collinear)' },
      ],
      value: 'fm',
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=m}{m(\mathbf{r})} = \htmlData{term=up}{n_\uparrow(\mathbf{r})} - \htmlData{term=down}{n_\downarrow(\mathbf{r})}, \qquad \htmlData{term=vec}{\mathbf{m}(\mathbf{r})\ \text{free to turn}}`,
  terms: [
    {
      id: 'up',
      color: 'orange',
      label: '$n_{↑}$',
      meaning: 'The density of spin-up electrons.',
      groups: ['up', 'p-up'],
    },
    {
      id: 'down',
      color: 'blue',
      label: '$n_{↓}$',
      meaning: 'The density of spin-down electrons.',
      groups: ['down', 'p-down'],
    },
    {
      id: 'm',
      color: 'teal',
      label: '$m$',
      meaning: 'The magnetisation: how many more up than down.',
      groups: ['m', 'p-m'],
    },
    {
      id: 'vec',
      color: 'teal',
      label: '$*m*$',
      meaning: 'Non-collinear: the magnetisation is a vector that can point anywhere.',
      groups: ['m'],
    },
  ],
  views: [{ id: 'main', title: 'Spin densities and moments', build }],
  plots: [
    {
      id: 'profile',
      title: 'Along the chain',
      build(p) {
        const mu = Number(p.mu);
        const order = String(p.order);
        const lo = -((SITES + 1) / 2) * A;
        const xs = Array.from({ length: 201 }, (_, i) => lo + (i / 200) * (SITES + 1) * A);
        const collinear = order !== 'helix';
        const series = collinear
          ? [
              {
                id: 'p-up',
                label: '$n_{↑}$',
                points: xs.map((x): [number, number] => [x, spinDensities(mu, order, x).up]),
                color: 'orange' as const,
              },
              {
                id: 'p-down',
                label: '$n_{↓}$',
                points: xs.map((x): [number, number] => [x, spinDensities(mu, order, x).down]),
                color: 'blue' as const,
                dashed: true,
              },
              {
                id: 'p-m',
                label: '$m$',
                points: xs.map((x): [number, number] => {
                  const d = spinDensities(mu, order, x);
                  return [x, d.up - d.down];
                }),
                color: 'teal' as const,
                fill: true,
              },
            ]
          : [
              {
                id: 'p-m',
                label: '$m_z$',
                points: xs.map((x): [number, number] => [
                  x,
                  Array.from({ length: SITES }, (_, j) => mu * moment(order, j)[2] * g(x, site(j))).reduce(
                    (a, b) => a + b,
                    0,
                  ),
                ]),
                color: 'teal' as const,
                fill: true,
              },
            ];
        return {
          xLabel: 'atom',
          yLabel: 'electrons per length',
          xTicks: Array.from({ length: SITES }, (_, j): [number, string] => [site(j), String(j + 1)]),
          xRange: [lo, -lo],
          yRange: [-2.5, 2.5], // two electrons of one spin on an atom peak at 2.28
          series,
          markers: [],
          describe: collinear
            ? `Spin-up and spin-down densities along the chain and their difference m, with ${fmt(mu)} Bohr magnetons per atom.`
            : 'The z part of the turning magnetisation along the chain: it swings from up to down and back over the eight atoms.',
        };
      },
    },
  ],
  art: [{ id: 'count', title: 'Electrons on one atom', build: count }],
  beats: [
    {
      id: 'none',
      narration:
        'Eight atoms with two electrons each, one of each spin: the up density above the line and the down density below it are equal, and m is zero everywhere.',
      to: { mu: 0, order: 'fm' },
      ms: 0,
      hold: 3400,
      terms: ['up', 'down'],
    },
    {
      id: 'fm',
      narration:
        'Move charge from down to up: 1.5 electrons up and 0.5 down per atom. m = n up minus n down is 1.00 Bohr magneton per atom, 8.00 in total: a ferromagnet.',
      to: { mu: 1 },
      ms: 3600,
      hold: 3600,
      terms: ['m', 'up', 'down'],
    },
    {
      id: 'afm',
      narration:
        'Alternate the moments and you have an antiferromagnet: m swings up and down from atom to atom, and the total is 0.00.',
      to: { order: 'afm' },
      ms: 0,
      ease: 'cut',
      hold: 4600,
      terms: ['m'],
    },
    {
      id: 'helix',
      narration:
        'Free the arrows. In a non-collinear calculation m is a vector and may turn: here 45 degrees per atom, a helix whose total is again 0.00.',
      to: { order: 'helix' },
      ms: 0,
      ease: 'cut',
      hold: 6000,
      terms: ['vec'],
    },
  ],
};
