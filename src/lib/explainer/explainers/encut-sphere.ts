// E20: the ENCUT sphere grows (M17.4, D-177). The reciprocal lattice vectors G of a cubic cell are dots; the plane waves a
// calculation keeps are the dots inside the sphere (hbar^2/2m)|G|^2 <= ENCUT (at k = 0). Raising ENCUT grows the sphere and
// the count follows V k_c^3 / (6 pi^2), so it rises as ENCUT^{3/2}; a bigger cell packs the dots closer and holds more.
// @source S-049 (Martin: plane-wave cutoff and basis size), S-031 (hbar^2/2m), S-040 (VASP wiki: ENCUT)
import { continuumEstimate, gVectorsWithin } from '../../physics/planewaves';
import type { Mat3 } from '../../crystal/types';
import { cellEdges, fmt, labels, lines, points, sphereLayer } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const DRAW = 0.5; // drawn length per 1/Angstrom of G
const E_MAX = 450; // right edge of the count plot, eV
const CELL_AT: Vec3 = [8, 0, -3]; // where the real-space cell is drawn, beside the sphere
const CELL_SCALE = 0.6;

export const cubic = (a: number): Mat3 => [
  [a, 0, 0],
  [0, a, 0],
  [0, 0, a],
];

/** Kinetic energies (eV) of every G of the cell up to E_MAX, sorted: the count at any ENCUT is a binary search. */
export function energies(a: number): number[] {
  const set = gVectorsWithin(cubic(a), E_MAX);
  const out: number[] = [];
  const v = set.vectors;
  for (let i = 0; i < v.length; i += 3)
    out.push((set.encutEv / set.gCut ** 2) * (v[i]! ** 2 + v[i + 1]! ** 2 + v[i + 2]! ** 2));
  return out.sort((x, y) => x - y);
}

/** Number of plane waves with kinetic energy at or below the cutoff. */
export function countAt(sorted: readonly number[], encut: number): number {
  let lo = 0;
  let hi = sorted.length;
  const lim = encut * (1 + 1e-12);
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (sorted[m]! <= lim) lo = m + 1;
    else hi = m;
  }
  return lo;
}

function build(p: Params) {
  const a = Number(p.a);
  const encut = Number(p.encut);
  const set = gVectorsWithin(cubic(a), encut);
  const pos: Vec3[] = [];
  for (let i = 0; i < set.vectors.length; i += 3)
    pos.push([set.vectors[i]! * DRAW, set.vectors[i + 1]! * DRAW, set.vectors[i + 2]! * DRAW]);
  const r = set.gCut * DRAW;
  const est = continuumEstimate(cubic(a), encut);
  const layers: Layer[] = [
    points(pos, 'accent', 0.09, 'gvecs', { name: 'G vectors kept' }),
    sphereLayer([0, 0, 0], Math.max(r, 1e-3), {
      group: 'sphere',
      name: 'Cutoff sphere',
      color: 'neg',
      opacity: 0.16,
      segments: 28,
    }),
    lines(cellEdges(cubic(a * CELL_SCALE), CELL_AT), 'ink', 'cell', { name: 'Real-space cell' }),
    labels(
      [
        { text: `${set.count} plane waves`, at: [0, 0, r + 0.8] },
        {
          text: `cell a = ${fmt(a)} A`,
          at: [CELL_AT[0] + (a * CELL_SCALE) / 2, CELL_AT[1], CELL_AT[2] - 0.6],
        },
      ],
      'labels',
    ),
  ];
  return {
    layers,
    describe:
      `Reciprocal space of a cubic cell with a = ${fmt(a)} Angstrom: each dot is a G vector, ${fmt((2 * Math.PI) / a)} ` +
      `per Angstrom apart. The blue sphere has radius ${fmt(set.gCut)} per Angstrom, where hbar squared G squared over 2m ` +
      `equals ENCUT = ${fmt(encut, 0)} eV. It holds ${set.count} G vectors, the plane waves kept; the estimate V k_c cubed ` +
      `over 6 pi squared gives ${fmt(est, 0)}. The real-space cell is drawn to the side.`,
    readouts: [
      { label: 'ENCUT', value: `${fmt(encut, 0)} eV` },
      { label: 'k_c', value: `${fmt(set.gCut)} 1/A` },
      { label: 'plane waves', value: String(set.count) },
      { label: 'estimate V k_c^3 / 6 pi^2', value: fmt(est, 0) },
    ],
    camera: { eye: [10, -15, 9] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [2.5, 0, 0] as Vec3, radius: 9 },
    axes: ['G_x', 'G_y', 'G_z'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'encut-sphere',
  title: 'The ENCUT sphere grows',
  summary:
    'ENCUT keeps the plane waves inside a sphere of G vectors; their number grows as ENCUT to the power 3/2 and with the cell volume.',
  badge: 'computed',
  sources: ['S-049', 'S-031', 'S-040'],
  params: [
    {
      kind: 'slider',
      id: 'encut',
      label: 'ENCUT',
      min: 0,
      max: 420,
      step: 1,
      value: 10,
      unit: 'eV',
      digits: 0,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'a',
      label: 'Cell length a',
      min: 3.5,
      max: 5.5,
      step: 0.05,
      value: 4,
      unit: 'Angstrom',
      digits: 2,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=ke}{\frac{\hbar^2 |\mathbf{G}|^2}{2m}} \le \htmlData{term=encut}{E_{\mathrm{cut}}}, \qquad \htmlData{term=count}{N_{\mathrm{PW}}} \approx \frac{\htmlData{term=vol}{V}\,k_c^3}{6\pi^2}`,
  terms: [
    {
      id: 'ke',
      label: 'kinetic energy of G',
      meaning:
        'Each dot is a plane wave e^{iG.r}; its kinetic energy grows with its distance from the centre.',
      groups: ['gvecs'],
    },
    {
      id: 'encut',
      label: 'E_cut',
      meaning: 'ENCUT: the radius of the sphere. Dots inside are kept.',
      groups: ['sphere', 'cutoff-line'],
    },
    {
      id: 'count',
      label: 'N_PW',
      meaning: 'The number of plane waves kept: the staircase in the plot, close to the smooth estimate.',
      groups: ['count', 'count-est'],
    },
    {
      id: 'vol',
      label: 'V',
      meaning: 'The volume of the real-space cell: a bigger cell packs the G dots closer.',
      groups: ['cell'],
    },
  ],
  views: [{ id: 'main', title: 'G vectors inside the cutoff sphere', build }],
  plots: [
    {
      id: 'count',
      title: 'Plane waves against ENCUT',
      build(p) {
        const a = Number(p.a);
        const encut = Number(p.encut);
        const sorted = energies(a);
        const steps: [number, number][] = [];
        for (let i = 0; i <= 180; i++) {
          const e = (E_MAX * i) / 180;
          steps.push([e, countAt(sorted, e)]);
        }
        const est: [number, number][] = steps.map(([e]) => [e, continuumEstimate(cubic(a), e)]);
        const n = countAt(sorted, encut);
        return {
          xLabel: 'ENCUT (eV)',
          yLabel: 'plane waves',
          xRange: [0, E_MAX],
          yRange: [0, 3400],
          series: [
            { id: 'count', label: 'count', points: steps, color: 'accent' },
            { id: 'count-est', label: 'estimate', points: est, color: 'muted', dashed: true },
          ],
          markers: [{ id: 'cutoff-line', x: encut, y: n, label: `${n}`, color: 'neg' }],
          describe:
            `For a = ${fmt(a)} Angstrom the count of plane waves (solid) climbs in steps as ENCUT grows, close to the ` +
            `smooth estimate (dashed) that rises as ENCUT to the power 3/2. At ${fmt(encut, 0)} eV it is ${n}.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'few',
      narration:
        'Each dot is a G vector of the cell: a plane wave the basis may use. With ENCUT = 10 eV the sphere holds 7: G = 0 and its six nearest neighbours.',
      to: { encut: 10, a: 4 },
      ms: 0,
      hold: 2000,
      terms: ['ke', 'encut'],
    },
    {
      id: 'grow',
      narration:
        'Raise ENCUT to 100 eV. The sphere grows and swallows whole shells of dots: 147 plane waves now.',
      to: { encut: 100 },
      ms: 3000,
      ease: 'linear',
      terms: ['encut', 'count'],
    },
    {
      id: 'four',
      narration:
        'Four times the energy, 400 eV, makes the radius twice as large and the volume eight times: 1189 plane waves. The count rises as ENCUT to the power 3/2.',
      to: { encut: 400 },
      ms: 3400,
      ease: 'linear',
      terms: ['count'],
    },
    {
      id: 'bigger',
      narration:
        'Keep ENCUT and make the cell bigger, a from 4 to 5 Angstrom. The dots move closer together, so the same sphere holds 2301: almost twice as many, as the volume nearly doubles.',
      to: { a: 5 },
      ms: 3000,
      terms: ['vol', 'count'],
    },
  ],
};
