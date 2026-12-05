// E21: Bloch's theorem (M17.5, D-177). In a crystal an electron's wave is a plane wave e^{ikx} (a helix along x) times a
// function u(x) with the period a of the lattice. The product is not periodic itself, but moving one cell along
// multiplies it by the same phase e^{ika}: the shape repeats, only the arrow turns. The u(x) drawn is an illustrative
// periodic shape; the identity psi(x + a) = e^{ika} psi(x) is exact for any periodic u.
// @source S-050 (Kittel: Bloch functions psi_k = e^{ikx} u_k(x), u_k periodic), S-036 (Ashcroft and Mermin: Bloch's
// theorem, psi(r + R) = e^{ik.R} psi(r))
import { arrows, curve, fmt, labels, lines } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn } from '../plot';
import type { ExplainerDef } from '../types';

export const A = 3; // lattice period, drawn units (Angstrom)
const CELLS = 4;
const L = A * CELLS;
const TAU = 2 * Math.PI;

/** An illustrative periodic u(x): bumps at the atoms (x = 0, a, 2a, ...), always positive. */
export const u = (x: number): number => 0.55 + 0.45 * Math.cos((TAU * x) / A);

/** k in 1/Angstrom from the slider, which is k in units of pi / a. */
export const kOf = (p: Params): number => (Number(p.k) * Math.PI) / A;

/** psi(x) = e^{ikx} u(x) as [Re, Im]; with mix = 0 only the plane wave, with mix = 1 the full product. */
export function psi(p: Params, x: number, mix = 1): [number, number] {
  const ph = kOf(p) * x;
  const m = 1 - mix + mix * u(x);
  return [m * Math.cos(ph), m * Math.sin(ph)];
}

/** The phase gained over one cell, k a, in degrees, wrapped into (-180, 180]. */
export function cellPhaseDeg(p: Params): number {
  let d = (kOf(p) * A * 180) / Math.PI;
  while (d > 180) d -= 360;
  while (d <= -180) d += 360;
  return d;
}

function build(p: Params) {
  const mix = Number(p.mix);
  const shift = Number(p.shift);
  const x0 = -L / 2;
  const tip = (x: number): Vec3 => {
    const [re, im] = psi(p, x, mix);
    return [x0 + x, im, re];
  };
  const xs = Array.from({ length: 321 }, (_, i) => (L * i) / 320);
  const probes = [0.5, 0.5 + A, 0.5 + 2 * A, 0.5 + 3 * A];
  const sx = x0 + probes[0]! + shift * A;
  const layers: Layer[] = [
    lines(
      Array.from({ length: CELLS + 1 }, (_, i): [Vec3, Vec3] => [
        [x0 + i * A, -1.3, -1.3],
        [x0 + i * A, -1.3, 1.3],
      ]),
      'muted',
      'cells',
      { name: 'Cell boundaries, one period a apart' },
    ),
    curve(
      xs.map((x) => [x0 + x, -1.3, -1.25 + 0.9 * u(x) * mix] as Vec3),
      'pos',
      'u',
      { name: 'Periodic part u(x), drawn on the wall' },
    ),
    curve(xs.map(tip), 'accent', 'psi', { name: 'psi(x): plane wave times u(x)', tube: 0.04 }),
    lines(
      [
        [
          [x0, 0, 0],
          [-x0, 0, 0],
        ],
      ],
      'ink',
      'axis',
      { name: 'x axis' },
    ),
    arrows(
      probes.map((x) => [x0 + x, 0, 0] as Vec3),
      probes.map((x) => {
        const [re, im] = psi(p, x, mix);
        return [0, im, re] as Vec3;
      }),
      'neg',
      'phase',
      { name: 'psi at the same spot in each cell', thickness: 0.035 },
    ),
    lines(
      [
        [
          [sx, -1.4, 1.35],
          [sx, 1.4, 1.35],
        ],
      ],
      'ink',
      'shift',
      { name: 'Translation by whole cells' },
    ),
    labels(
      [
        { text: 'u(x)', at: [x0 - 0.5, -1.3, -0.4] },
        { text: 'Re psi', at: [x0 - 0.6, 0, 1.2] },
        { text: 'Im psi', at: [x0 - 0.6, 1.2, 0] },
        { text: `a = ${A} A`, at: [x0 + A / 2, -1.3, 1.5] },
      ],
      'labels',
    ),
  ];
  const dph = cellPhaseDeg(p);
  return {
    layers,
    describe:
      `A row of ${CELLS} cells, each ${A} Angstrom long. The helix is psi(x) = e^{ikx} u(x) with k = ${fmt(Number(p.k), 2)} pi/a, ` +
      `drawn with ${fmt(100 * mix, 0)} percent of the periodic part u(x), which sits on the wall. The four red arrows are psi ` +
      `at the same spot in each cell: they have the same length and each turns ${fmt(dph, 0)} degrees from the last.`,
    readouts: [
      { label: 'k', value: `${fmt(Number(p.k), 2)} pi/a` },
      { label: 'turn per cell, ka', value: `${fmt(dph, 0)} degree` },
      { label: '|psi| at the arrows', value: fmt(Math.hypot(...psi(p, probes[0]!, mix)), 3) },
    ],
    camera: { eye: [3, -15, 7] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 7.5 },
    axes: ['x (A)', 'Im psi', 'Re psi'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'bloch',
  title: "Bloch's theorem",
  summary:
    'In a crystal every electron wave is a plane wave times a function with the period of the lattice: one cell over, it only picks up a phase.',
  badge: 'illustrative',
  banner:
    'The shape of u(x) is illustrative. The rule psi(x + a) = e^{ika} psi(x) holds exactly for any periodic u.',
  sources: ['S-050', 'S-036'],
  params: [
    {
      kind: 'slider',
      id: 'k',
      label: 'Wave vector k',
      min: -1,
      max: 1,
      step: 0.01,
      value: 0.25,
      unit: 'pi/a',
      digits: 2,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'mix',
      label: 'Periodic part u(x) mixed in',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
    { kind: 'step', id: 'shift', label: 'Move by whole cells', min: 0, max: 3, value: 0, physics: true },
  ],
  equation: String.raw`\htmlData{term=psi}{\psi_k(x)} = \htmlData{term=wave}{e^{ikx}}\;\htmlData{term=u}{u_k(x)}, \qquad \htmlData{term=phase}{\psi_k(x + a) = e^{ika}\,\psi_k(x)}`,
  terms: [
    {
      id: 'psi',
      label: 'psi_k',
      meaning: 'The Bloch wave: the electron state with wave vector k.',
      groups: ['psi'],
    },
    {
      id: 'wave',
      label: 'e^{ikx}',
      meaning: 'A plane wave: a helix that turns k a radians per cell.',
      groups: ['axis', 'psi'],
    },
    {
      id: 'u',
      label: 'u_k(x)',
      meaning: 'A function with the period of the lattice: the same in every cell, bunched near the atoms.',
      groups: ['u', 'cells'],
    },
    {
      id: 'phase',
      label: 'e^{ika}',
      meaning: 'Moving one cell multiplies psi by this phase: same length, the arrow turns by k a.',
      groups: ['phase', 'shift'],
    },
  ],
  views: [{ id: 'main', title: 'A Bloch wave along a row of cells', build }],
  plots: [
    {
      id: 'mod',
      title: '|psi|^2 along the row',
      build(p) {
        const mix = Number(p.mix);
        return {
          xLabel: 'x (A)',
          yLabel: '|psi|^2',
          xRange: [0, L],
          yRange: [0, 1.1],
          series: [
            {
              id: 'density',
              label: '|psi(x)|^2',
              points: sampleFn((x) => psi(p, x, mix)[0] ** 2 + psi(p, x, mix)[1] ** 2, 0, L, 240),
              color: 'accent',
              fill: true,
            },
          ],
          markers: Array.from({ length: CELLS + 1 }, (_, i) => ({
            id: 'cell',
            x: i * A,
            label: i ? '' : 'cell',
            color: 'muted' as const,
          })),
          describe:
            mix > 0.5
              ? `|psi|^2 has the period of the lattice: the same bump in each of the ${CELLS} cells, whatever k is.`
              : '|psi|^2 of a bare plane wave is flat: the electron is equally likely anywhere.',
        };
      },
    },
  ],
  beats: [
    {
      id: 'wave',
      narration: 'Start with a free electron: a plane wave e^{ikx}, a helix of the same radius everywhere.',
      to: { k: 0.25, mix: 0, shift: 0 },
      ms: 0,
      hold: 1800,
      terms: ['wave'],
    },
    {
      id: 'lattice',
      narration:
        'In a crystal the atoms repeat every a. Multiply by a function u(x) that repeats with them: the helix now swells near the atoms.',
      to: { mix: 1 },
      ms: 2600,
      terms: ['u', 'psi'],
    },
    {
      id: 'shift',
      narration:
        'Step one cell to the right. The wave looks the same, only turned: at k = 0.25 pi/a every arrow is 45 degrees past the last.',
      to: { shift: 3 },
      ms: 2400,
      terms: ['phase'],
    },
    {
      id: 'edge',
      narration:
        'At the zone edge, k = pi/a, each cell flips the sign: 180 degrees. Beyond it the turn per cell repeats, which is why k only needs the first Brillouin zone.',
      to: { k: 1 },
      ms: 2600,
      terms: ['phase', 'wave'],
    },
  ],
};
