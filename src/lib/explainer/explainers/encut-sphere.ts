// E20: the ENCUT sphere grows (M17.4, D-177). The reciprocal lattice vectors G of a cubic cell are dots; the plane waves a
// calculation keeps are the dots inside the sphere (hbar^2/2m)|G|^2 <= ENCUT (at k = 0). Raising ENCUT grows the sphere and
// the count follows V k_c^3 / (6 pi^2), so it rises as ENCUT^{3/2}; a bigger cell packs the dots closer and holds more.
// @source S-049 (Martin: plane-wave cutoff and basis size), S-031 (hbar^2/2m), S-019 (VASP wiki: ENCUT)
import { HBAR2_OVER_2M_EV_A2 } from '../../physics/constants';
import { continuumEstimate } from '../../physics/planewaves';
import type { Mat3 } from '../../crystal/types';
import { grown } from '../../figure/board';
import { solidCell } from '../../figure/shapes3d';
import { arrows, atoms, curve, fmt, labels } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const DRAW = 0.5; // drawn length per 1/Angstrom of G
const E_MAX = 450; // right edge of the count plot, eV
const CELL_AT: Vec3 = [7.2, -1.5, -2]; // where the real-space cell is drawn, beside the sphere
const CELL_SCALE = 0.7;
const REACH = 11.4; // G vectors outside the sphere are drawn up to this length, 1/Angstrom

export const cubic = (a: number): Mat3 => [
  [a, 0, 0],
  [0, a, 0],
  [0, 0, a],
];

/** |n|^2 of every integer triple up to the largest cell and cutoff of the figure, sorted once. */
const SHELLS = (() => {
  const max = (E_MAX / HBAR2_OVER_2M_EV_A2) * (5.5 / (2 * Math.PI)) ** 2 + 1;
  const m = Math.floor(Math.sqrt(max));
  const out: number[] = [];
  for (let i = -m; i <= m; i++)
    for (let j = -m; j <= m; j++)
      for (let k = -m; k <= m; k++) if (i * i + j * j + k * k <= max) out.push(i * i + j * j + k * k);
  return out.sort((x, y) => x - y);
})();

/** Kinetic energies (eV) of every G of the cubic cell up to E_MAX, sorted: the count at any ENCUT is a binary search. */
export function energies(a: number): number[] {
  const unit = HBAR2_OVER_2M_EV_A2 * ((2 * Math.PI) / a) ** 2;
  return SHELLS.filter((n) => n * unit <= E_MAX).map((n) => n * unit);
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
  const set = { count: countAt(energies(a), encut), gCut: Math.sqrt(encut / HBAR2_OVER_2M_EV_A2) };
  const r = set.gCut * DRAW;
  const est = continuumEstimate(cubic(a), encut);
  // the dots of one plane through the centre, G_z = 0: enough to see the rule, few enough to see each one
  const g1 = (2 * Math.PI) / a;
  const inside: Vec3[] = [];
  const sizes: number[] = [];
  const outside: Vec3[] = [];
  const m = Math.floor(REACH / g1);
  for (let i = -m; i <= m; i++)
    for (let j = -m; j <= m; j++) {
      const g = g1 * Math.hypot(i, j);
      if (g > REACH) continue;
      const at: Vec3 = [i * g1 * DRAW, j * g1 * DRAW, 0];
      if (g <= set.gCut * (1 + 1e-12)) {
        inside.push(at);
        sizes.push(0.1 + 0.1 * grown((set.gCut - g) * 3 + 0.3, 0));
      } else outside.push(at);
    }
  const ring = Array.from({ length: 73 }, (_, k): Vec3 => {
    const t = (2 * Math.PI * k) / 72;
    return [r * Math.cos(t), r * Math.sin(t), 0];
  });
  const L = a * CELL_SCALE;
  const layers: Layer[] = [
    atoms(outside, 0.1, 'muted', 'dropped', { name: 'G vectors left out', opacity: 0.45 }),
    atoms(inside, sizes, 'purple', 'gvecs', { name: 'G vectors kept' }),
    atoms([[0, 0, 0]], Math.max(r, 1e-3), 'crimson', 'sphere', { name: 'Cutoff sphere', opacity: 0.2 }),
    curve(ring, 'crimson', 'sphere', { px: 2.6 }),
    arrows([[0, 0, 0.02]], [[r * Math.cos(-0.5), r * Math.sin(-0.5), 0]], 'crimson', 'sphere', { px: 3.4 }),
    ...solidCell(
      [
        [L, 0, 0],
        [0, L, 0],
        [0, 0, L],
      ],
      CELL_AT,
      ['rust', 'orange', 'amber'],
      'cell',
      { name: 'Real-space cell' },
    ),
    labels([{ text: `${set.count} plane waves`, at: [0, 0, r + 0.55], color: 'purple', size: 17 }], 'gvecs'),
    labels(
      [
        {
          text: '$k_c$',
          at: [(r + 0.6) * Math.cos(-0.5), (r + 0.6) * Math.sin(-0.5), 0],
          color: 'crimson',
          size: 18,
        },
      ],
      'sphere',
    ),
    labels(
      [
        {
          text: `$a$ = ${fmt(a)} Å`,
          at: [CELL_AT[0] + L / 2, CELL_AT[1], CELL_AT[2] - 1.1],
          color: 'rust',
          size: 16,
        },
      ],
      'cell',
    ),
  ];
  return {
    layers,
    describe:
      `Reciprocal space of a cubic cell with a = ${fmt(a)} Angstrom: each dot is a G vector, ${fmt((2 * Math.PI) / a)} ` +
      `per Angstrom apart; only the plane G_z = 0 is drawn. The crimson sphere has radius ${fmt(set.gCut)} per Angstrom, where hbar squared G squared over 2m ` +
      `equals ENCUT = ${fmt(encut, 0)} eV. The whole sphere holds ${set.count} G vectors, the plane waves kept (purple dots; grey ones are left out); the estimate V k_c cubed ` +
      `over 6 pi squared gives ${fmt(est, 0)}. The real-space cell is drawn to the side.`,
    readouts: [
      { label: 'ENCUT', value: `${fmt(encut, 0)} eV` },
      { label: '$k_c$', value: `${fmt(set.gCut)} 1/Å` },
      { label: 'plane waves', value: String(set.count) },
      { label: 'estimate $V k_c^3$ / 6 $pi^2$', value: fmt(est, 0) },
    ],
    camera: { eye: [3, -15, 9] as Vec3, up: [0, 0, 1] as Vec3 },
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
  sources: ['S-049', 'S-031', 'S-019'],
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
      color: 'purple',
      label: 'kinetic energy of G',
      meaning:
        'Each dot is a plane wave e^{iG.r}; its kinetic energy grows with its distance from the centre.',
      groups: ['gvecs', 'dropped'],
    },
    {
      id: 'encut',
      color: 'crimson',
      label: 'E_cut',
      meaning: 'ENCUT: the radius of the sphere. Dots inside are kept.',
      groups: ['sphere', 'cutoff-line'],
    },
    {
      id: 'count',
      color: 'purple',
      label: 'N_PW',
      meaning: 'The number of plane waves kept: the staircase in the plot, close to the smooth estimate.',
      groups: ['count', 'count-est'],
    },
    {
      id: 'vol',
      color: 'rust',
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
          yRange: [0, 3000],
          series: [
            { id: 'count', label: 'count', points: steps, color: 'purple', fill: true },
            { id: 'count-est', label: 'estimate', points: est, color: 'muted', dashed: true },
          ],
          markers: [
            { id: 'cutoff-line', x: encut, color: 'crimson' },
            { id: 'cutoff-line', x: encut, y: n, label: `${n}`, color: 'crimson' },
          ],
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
        'Each dot is a G vector of the cell, a plane wave the basis may use; one plane of them is drawn. With ENCUT = 10 eV the sphere holds 7: G = 0 and its six nearest neighbours, four of them in this plane.',
      to: { encut: 10, a: 4 },
      ms: 0,
      hold: 4200,
      terms: ['ke', 'encut'],
    },
    {
      id: 'grow',
      narration:
        'Raise ENCUT to 100 eV. The sphere grows and swallows whole shells of dots: 147 plane waves now.',
      to: { encut: 100 },
      ms: 5000,
      hold: 2400,
      terms: ['encut', 'count'],
    },
    {
      id: 'four',
      narration:
        'Four times the energy, 400 eV, makes the radius twice as large and the volume eight times: 1189 plane waves. The count rises as ENCUT to the power 3/2.',
      to: { encut: 400 },
      ms: 6500,
      hold: 3200,
      terms: ['count'],
    },
    {
      id: 'bigger',
      narration:
        'Keep ENCUT and make the cell bigger, a from 4 to 5 Å. The dots move closer together, so the same sphere holds 2301: almost twice as many, as the volume nearly doubles.',
      to: { a: 5 },
      ms: 4500,
      hold: 4200,
      terms: ['vol', 'count'],
    },
  ],
};
