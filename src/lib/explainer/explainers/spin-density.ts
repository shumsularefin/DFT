// E29: spin up, spin down (M17.7, D-177). In a spin-polarised calculation each spin has its own density. On a chain of
// eight atoms with two electrons each, moving electrons from spin down to spin up builds a magnetisation density
// m = n_up - n_down, drawn as arrows along z (collinear, ISPIN = 2). Alternate the signs for an antiferromagnet. Free the
// arrows and the moment can turn from atom to atom (non-collinear): a flat helix from the library's spin textures.
// @source S-059 (Blundell: spin densities, magnetisation, ferro- and antiferromagnetic order, helices), S-065 (VASP
// wiki: ISPIN, MAGMOM, LNONCOLLINEAR)
import { textureSpin } from '../../physics/spintexture';
import { arrows, curve, fmt, labels, points } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const SITES = 8;
const A = 1.6; // drawn spacing, also the length unit
const W = 0.35; // width of an atom's density
const NZ = 2.2; // drawn height per electron per length
const AK = 0.9; // drawn arrow length per Bohr magneton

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
  const xs = Array.from({ length: 321 }, (_, i) => -((SITES + 1) / 2) * A + (i / 320) * (SITES + 1) * A);
  const collinear = order !== 'helix';
  const layers: Layer[] = [
    points(
      Array.from({ length: SITES }, (_, j) => [site(j), 0, 0] as Vec3),
      'ink',
      0.14,
      'atoms',
      { name: 'Eight atoms, two electrons each' },
    ),
  ];
  if (collinear) {
    layers.push(
      curve(
        xs.map((x) => [x, 1.4, NZ * spinDensities(mu, order, x).up] as Vec3),
        'pos',
        'up',
        { name: 'Spin-up density' },
      ),
      curve(
        xs.map((x) => [x, 2.2, NZ * spinDensities(mu, order, x).down] as Vec3),
        'neg',
        'down',
        {
          name: 'Spin-down density',
        },
      ),
    );
  }
  const T = totalMoment(mu, order);
  if (mu > 0.01)
    layers.push(
      arrows(
        Array.from({ length: SITES }, (_, j) => [site(j), 0, 0] as Vec3),
        Array.from({ length: SITES }, (_, j) => moment(order, j).map((v) => v * mu * AK) as Vec3),
        'accent',
        'm',
        { name: 'Magnetisation on each atom', thickness: 0.06 },
      ),
    );
  layers.push(
    labels(
      [
        ...(collinear
          ? [
              { text: 'spin up', at: [site(SITES - 1) + 1.3, 1.4, 0.6] as Vec3 },
              { text: 'spin down', at: [site(SITES - 1) + 1.3, 2.2, 0.6] as Vec3 },
            ]
          : []),
      ],
      'labels',
    ),
  );
  return {
    layers,
    describe:
      `Eight atoms in a row, each with two electrons and a moment of ${fmt(mu)} Bohr magnetons. ` +
      (order === 'fm'
        ? 'All moments point up (ferromagnet).'
        : order === 'afm'
          ? 'The moments alternate up and down (antiferromagnet).'
          : 'The moments turn by 45 degrees from atom to atom in the yz plane (a helix, non-collinear).') +
      ` The total moment is (${T.map((v) => fmt(v)).join(', ')}) Bohr magnetons.`,
    readouts: [
      { label: 'moment per atom', value: `${fmt(mu)} muB` },
      { label: 'total moment', value: `${fmt(Math.hypot(...T))} muB` },
    ],
    camera: { eye: [2, -12, 7] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 1, 0.5] as Vec3, radius: 7.5 },
    axes: ['x', 'y', 'z'] as [string, string, string],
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
      unit: 'muB',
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
    { id: 'up', label: 'n_up', meaning: 'The density of spin-up electrons.', groups: ['up', 'p-up'] },
    {
      id: 'down',
      label: 'n_down',
      meaning: 'The density of spin-down electrons.',
      groups: ['down', 'p-down'],
    },
    { id: 'm', label: 'm', meaning: 'The magnetisation: how many more up than down.', groups: ['m', 'p-m'] },
    {
      id: 'vec',
      label: 'vector m',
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
        const xs = Array.from({ length: 401 }, (_, i) => lo + (i / 400) * (SITES + 1) * A);
        const collinear = order !== 'helix';
        const series = collinear
          ? [
              {
                id: 'p-up',
                label: 'n up',
                points: xs.map((x): [number, number] => [x, spinDensities(mu, order, x).up]),
                color: 'pos' as const,
              },
              {
                id: 'p-down',
                label: 'n down',
                points: xs.map((x): [number, number] => [x, spinDensities(mu, order, x).down]),
                color: 'neg' as const,
                dashed: true,
              },
              {
                id: 'p-m',
                label: 'm',
                points: xs.map((x): [number, number] => {
                  const d = spinDensities(mu, order, x);
                  return [x, d.up - d.down];
                }),
                color: 'accent' as const,
                fill: true,
              },
            ]
          : [
              {
                id: 'p-m',
                label: 'm along z',
                points: xs.map((x): [number, number] => [
                  x,
                  Array.from({ length: SITES }, (_, j) => mu * moment(order, j)[2] * g(x, site(j))).reduce(
                    (a, b) => a + b,
                    0,
                  ),
                ]),
                color: 'accent' as const,
                fill: true,
              },
            ];
        return {
          xLabel: 'x',
          yLabel: 'per length',
          xRange: [lo, -lo],
          yRange: [-3.5, 4],
          series,
          markers: [],
          describe: collinear
            ? `Spin-up and spin-down densities along the chain and their difference m, with ${fmt(mu)} Bohr magnetons per atom.`
            : 'The z part of the turning magnetisation along the chain: it swings from up to down and back over the eight atoms.',
        };
      },
    },
  ],
  beats: [
    {
      id: 'none',
      narration:
        'Eight atoms with two electrons each, one of each spin: the up and down densities are equal and m is zero everywhere.',
      to: { mu: 0, order: 'fm' },
      ms: 0,
      hold: 2000,
      terms: ['up', 'down'],
    },
    {
      id: 'fm',
      narration:
        'Move charge from down to up: 1.5 electrons up and 0.5 down per atom. m = n up minus n down is 1.00 Bohr magneton per atom, 8.00 in total.',
      to: { mu: 1 },
      ms: 2600,
      terms: ['m', 'up', 'down'],
    },
    {
      id: 'afm',
      narration:
        'Alternate the moments and you have an antiferromagnet: m swings up and down from atom to atom, and the total is 0.00.',
      to: { order: 'afm' },
      ms: 0,
      ease: 'cut',
      hold: 2600,
      terms: ['m'],
    },
    {
      id: 'helix',
      narration:
        'Free the arrows. In a non-collinear calculation m is a vector and may turn: here 45 degrees per atom, a helix whose total is again 0.00.',
      to: { order: 'helix' },
      ms: 0,
      ease: 'cut',
      hold: 2800,
      terms: ['vec'],
    },
  ],
};
