// E24: where a band structure comes from (M17.5, D-177). For a square lattice with one orbital per site (tight binding),
// the energy E(k) is a surface over the whole Brillouin zone. A band structure plot is a walk along straight lines
// between special points, Gamma -> X -> M -> Gamma: the ball walks on the surface while the plot traces the energy it
// passes. Larger hopping t stretches the surface: the bandwidth is 8 t.
// @source S-050 (Kittel: tight-binding bands, E(k) = -2t (cos kx a + cos ky a) for the square lattice), S-036 (Ashcroft
// and Mermin: special points and band structures along lines), S-049 (Martin: band structure plots)
import { dispersion } from '../../physics/tightbinding2d';
import { quad } from '../../figure/shapes3d';
import { arrows, atoms, curve, fmt, labels, lines, surfaceLayer } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const S = 3 / Math.PI; // drawn units per (1/a)
const ZS = 0.5; // drawn height per eV
const FLOOR = -4.3; // height of the flat zone drawn under the surface
const PI = Math.PI;

/** Corners of the path in units of 1/a: Gamma (0, 0), X (pi, 0), M (pi, pi), back to Gamma. */
export const CORNERS: { name: string; k: [number, number] }[] = [
  { name: 'Gamma', k: [0, 0] },
  { name: 'X', k: [PI, 0] },
  { name: 'M', k: [PI, PI] },
  { name: 'Gamma', k: [0, 0] },
];
const SEG = [PI, PI, PI * Math.SQRT2];
/** Distance along the path at each corner, in 1/a. */
export const STOPS = [0, SEG[0]!, SEG[0]! + SEG[1]!, SEG[0]! + SEG[1]! + SEG[2]!];

/** The k point at path parameter s in [0, 3] (each unit is one leg) and its distance along the path. */
export function pathPoint(s: number): { k: [number, number]; d: number } {
  const i = Math.min(2, Math.max(0, Math.floor(s)));
  const f = Math.min(1, Math.max(0, s - i));
  const a = CORNERS[i]!.k;
  const b = CORNERS[i + 1]!.k;
  return { k: [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])], d: STOPS[i]! + f * SEG[i]! };
}

/** E(k) of the band in eV; the library dispersion with hopping t. */
export const energy = (k: [number, number], t: number): number => dispersion(k[0], k[1], t);

const EYE: Vec3 = [8, -12, 5.5];
/** Moved towards the reader: the same place on the page, but in front of what would cover it. */
const near = (p: Vec3, d: number): Vec3 => p.map((v, i) => v + (EYE[i]! * d) / Math.hypot(...EYE)) as Vec3;

function build(p: Params) {
  const t = Number(p.t);
  const s = Number(p.s);
  const here = pathPoint(s);
  const at = (k: [number, number], lift = 0): Vec3 => [S * k[0], S * k[1], ZS * energy(k, t) + lift];
  const walk = Array.from({ length: 91 }, (_, i) => pathPoint((3 * i) / 90).k).map((k) => at(k, 0.05));
  const done = Array.from({ length: 73 }, (_, i) => pathPoint((s * i) / 72).k).map((k) => at(k, 0.08));
  const e = energy(here.k, t);
  const flat = (k: [number, number]): Vec3 => [S * k[0], S * k[1], FLOOR];
  const spot = flat(here.k);
  const kv = spot.map((v, i) => v - flat([0, 0])[i]!) as Vec3;
  const layers: Layer[] = [
    quad([3, -3, FLOOR], [3, 3, FLOOR], [-3, 3, FLOOR], [-3, -3, FLOOR], 'amber', 'zone', {
      name: 'The Brillouin zone, flat',
      opacity: 0.6,
    }),
    lines(
      [0, 1, 2].map((i): [Vec3, Vec3] => [
        near(flat(CORNERS[i]!.k), 0.6),
        near(flat(CORNERS[i + 1]!.k), 0.6),
      ]),
      'ink',
      'path',
      { name: 'The path Gamma, X, M, Gamma', px: 2 },
    ),
    surfaceLayer((x, y) => ZS * energy([x / S, y / S], t), [-3, 3], [-3, 3], 22, 22, {
      group: 'surface',
      name: 'E(k) over the Brillouin zone',
      colormap: 'diverging',
      opacity: 0.85,
    }),
    curve(walk, 'ink', 'path', { px: 1.6 }),
    ...(s > 0.01 ? [curve(done, 'purple', 'walked', { name: 'Walked so far', px: 5 })] : []),
    ...(Math.hypot(...kv) > 0.05
      ? [arrows([near(flat([0, 0]), 1)], [kv], 'crimson', 'k', { name: 'The wave vector k', px: 4.5 })]
      : []),
    lines([[spot, at(here.k, 0.1)]], 'crimson', 'ball', {
      name: 'Straight up from k: E(k)',
      dashed: true,
      px: 2,
    }),
    atoms([near(at(here.k, 0.1), 1.2)], 0.3, 'crimson', 'ball', { name: 'The current k point' }),
    labels(
      CORNERS.slice(0, 3).map((c, i) => ({
        text: `$${c.name}$`,
        at: flat(c.k).map(
          (v, k) => v + [-0.35, 0.45, 0.45][i]! * [0.8, -0.6, 0][k]! + (k === 2 ? -0.25 : 0),
        ) as Vec3,
        size: 18,
      })),
      'corners',
    ),
    labels([{ text: '$E(*k*)$', at: at(here.k, 0.85), color: 'purple', size: 18 }], 'ball'),
  ];
  return {
    layers,
    describe:
      `The energy of one band over the square Brillouin zone, with hopping t = ${fmt(t)} eV: lowest at Gamma (${fmt(-4 * t)} eV), ` +
      `zero at X and highest at M (${fmt(4 * t)} eV). The ball is at k = (${fmt(here.k[0] / PI)}, ${fmt(here.k[1] / PI)}) pi/a ` +
      `on the path Gamma, X, M, Gamma, at ${fmt(e)} eV: straight above the arrow k in the flat zone below.`,
    readouts: [
      { label: 'k', value: `(${fmt(here.k[0] / PI)}, ${fmt(here.k[1] / PI)}) pi/a` },
      { label: 'E(k)', value: `${fmt(e)} eV` },
      { label: 'bandwidth 8t', value: `${fmt(8 * t)} eV` },
    ],
    camera: { eye: EYE, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 5.5 },
    axes: ['kx', 'ky', 'E'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'bands-surface',
  title: 'From an energy surface to a band structure',
  summary:
    'A band structure plot is the energy surface E(k) read along a path of straight lines through the zone.',
  badge: 'toy-model',
  banner: 'A model: one orbital per site on a square lattice (tight binding), not a real material.',
  sources: ['S-050', 'S-036', 'S-049'],
  params: [
    {
      kind: 'slider',
      id: 's',
      label: 'Position on the path',
      min: 0,
      max: 3,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
    {
      kind: 'slider',
      id: 't',
      label: 'Hopping t',
      min: 0.5,
      max: 1.5,
      step: 0.05,
      value: 1,
      unit: 'eV',
      digits: 2,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=e}{E(\mathbf{k})} = -2\htmlData{term=t}{t}\,\left(\cos k_x a + \cos k_y a\right), \qquad \htmlData{term=path}{\Gamma \to X \to M \to \Gamma}`,
  terms: [
    {
      id: 'e',
      label: '$E(*k*)$',
      meaning: 'The energy of the band at wave vector k: the height of the surface.',
      groups: ['surface', 'ball'],
      color: 'purple',
    },
    {
      id: 't',
      color: 'orange',
      label: '$t$',
      meaning: 'How easily the electron hops to a neighbour. Bigger t, wider band.',
      groups: ['surface'],
    },
    {
      id: 'path',
      label: 'the path',
      meaning: 'Straight lines between special points of the zone; the band structure plot follows them.',
      groups: ['path', 'walked', 'band', 'k', 'zone'],
      color: 'crimson',
    },
  ],
  views: [{ id: 'main', title: 'Energy over the Brillouin zone', build }],
  plots: [
    {
      id: 'bands',
      title: 'Band structure along the path',
      build(p) {
        const t = Number(p.t);
        const s = Number(p.s);
        const here = pathPoint(s);
        const pts = (to: number, n: number) =>
          Array.from({ length: n }, (_, i) => pathPoint((to * i) / (n - 1))).map(
            (q) => [q.d, energy(q.k, t)] as [number, number],
          );
        return {
          xLabel: 'k along the path',
          yLabel: 'E (eV)',
          xRange: [0, STOPS[3]!],
          yRange: [-6.2, 6.2],
          xTicks: STOPS.map((d, i): [number, string] => [d, `$${CORNERS[i]!.name}$`]),
          series: [
            { id: 'band-all', label: 'whole path', points: pts(3, 91), color: 'muted', dashed: true },
            ...(s > 0.01
              ? [{ id: 'band', label: 'walked', points: pts(s, 91), color: 'purple' as const }]
              : []),
          ],
          markers: [
            ...STOPS.slice(1, 3).map((d) => ({ id: 'corners', x: d, color: 'muted' as const })),
            { id: 'ball', x: here.d, y: energy(here.k, t), label: '$*k*$', color: 'crimson' },
          ],
          describe:
            `The band along Gamma, X, M, Gamma for t = ${fmt(t)} eV: from ${fmt(-4 * t)} eV at Gamma up to 0 at X, ` +
            `${fmt(4 * t)} eV at M and back down. The marker is at ${fmt(energy(here.k, t))} eV.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'surface',
      narration:
        'One band of a square lattice. Over every k of the flat Brillouin zone stands an energy, so the band is a surface: lowest at Gamma in the centre (-4.00 eV) and highest at the corners M.',
      to: { s: 0, t: 1 },
      ms: 0,
      hold: 3200,
      terms: ['e'],
    },
    {
      id: 'gx',
      narration:
        'Walk k from Gamma to X, the middle of an edge. The ball straight above it climbs the surface and the plot traces its height: up to 0.00 eV.',
      to: { s: 1 },
      ms: 3400,
      hold: 1600,
      ease: 'linear',
      terms: ['path', 'e'],
    },
    {
      id: 'xm',
      narration: 'From X to the corner M the ball keeps climbing, to 4.00 eV, the top of the band.',
      to: { s: 2 },
      ms: 3400,
      hold: 1600,
      ease: 'linear',
      terms: ['path'],
    },
    {
      id: 'mg',
      narration:
        'Back to Gamma along the diagonal. That is the whole band structure plot: a surface read along three straight lines.',
      to: { s: 3 },
      ms: 4200,
      hold: 2400,
      ease: 'linear',
      terms: ['path'],
    },
    {
      id: 'hop',
      narration:
        'Let the electron hop more easily, t from 1.0 to 1.5 eV: the surface stretches and the bandwidth 8t grows from 8 to 12 eV.',
      to: { t: 1.5 },
      ms: 2800,
      hold: 3200,
      terms: ['t'],
    },
  ],
};
