// E15: the Kohn-Sham idea (M17.6, D-177). Two electrons that repel each other (drawn as a spring between them) are
// replaced by electrons that ignore each other but move in one shared landscape, V_eff. The landscape is stacked term by
// term: the pull of the nucleus, the Hartree repulsion of the whole density, and exchange, which for two electrons in
// one orbital is exactly minus half the Hartree term. The bars compare the terms at the centre. Real Kohn-Sham DFT uses an
// approximate V_xc (exchange and correlation) in the last slot.
// @source S-012 (Kohn-Sham: non-interacting electrons in V_eff = V_ext + V_H + V_xc), S-048 (closed-shell exchange for
// two electrons cancels half of V_H), S-143 (soft-Coulomb model atom)
import { arrows, curve, fmt, labels, lines, points } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';
import { loop } from './scf-loop';

const XR = 7; // drawn half-width, bohr
const VZ = 0.8; // drawn height per hartree
const NZ = 2.5; // drawn height per unit density
const LANE = { ext: 3, h: 1.5, x: 0, eff: -2.4 };

/** The converged terms on the grid: V_ext, V_H, V_x = -V_H / 2 and their sum, plus the density. */
export function terms() {
  const r = loop(1);
  const last = r.iterations.at(-1)!;
  const vh = last.hartree;
  const vx = vh.map((v) => -0.5 * v);
  const veff = r.vext.map((v, i) => v + vh[i]! + vx[i]!);
  return { x: r.x, vext: r.vext, vh, vx, veff, n: r.density, potential: last.potential };
}

const centre = (f: ArrayLike<number>, x: ArrayLike<number>) => {
  let best = 0;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]!) < Math.abs(x[best]!)) best = i;
  return f[best]!;
};

function lane(x: ArrayLike<number>, f: (i: number) => number, y: number, k: number): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]!) <= XR) out.push([x[i]!, y, k * f(i)]);
  return out;
}

function build(p: Params) {
  const t = terms();
  const b = Number(p.build);
  const wH = Math.min(1, Math.max(0, b - 1));
  const wX = Math.min(1, Math.max(0, b - 2));
  const fill = p.fill === true || p.fill === 'true';
  const layers: Layer[] = [
    curve(
      lane(t.x, (i) => t.vext[i]!, LANE.ext, VZ),
      'ink',
      'v-ext',
      { name: 'Pull of the nucleus, V_ext' },
    ),
  ];
  if (b < 1) {
    const sep = 1.2 + 0.3 * b;
    const z = VZ * centre(t.vext, t.x) + 0.6;
    const zig: Vec3[] = Array.from({ length: 13 }, (_, i) => [
      -sep + (2 * sep * i) / 12,
      LANE.ext,
      z + (i % 2 ? 0.25 : -0.25),
    ]);
    layers.push(
      points(
        [
          [-sep, LANE.ext, z],
          [sep, LANE.ext, z],
        ],
        'neg',
        0.28,
        'pair',
        { name: 'Two electrons that repel' },
      ),
      lines(
        zig.slice(1).map((q, i): [Vec3, Vec3] => [zig[i]!, q]),
        'neg',
        'pair',
        { name: 'Their repulsion, drawn as a spring' },
      ),
    );
  }
  if (b >= 1)
    layers.push(
      curve(
        lane(t.x, (i) => t.vh[i]! * wH, LANE.h, VZ),
        'pos',
        'v-h',
        { name: 'Hartree repulsion, V_H' },
      ),
    );
  if (b >= 2)
    layers.push(
      curve(
        lane(t.x, (i) => t.vx[i]! * wX, LANE.x, VZ),
        'accent',
        'v-x',
        { name: 'Exchange, V_x' },
      ),
    );
  if (b >= 1)
    layers.push(
      curve(
        lane(t.x, (i) => t.vext[i]! + wH * t.vh[i]! + wX * t.vx[i]!, LANE.eff, VZ),
        'neg',
        'v-eff',
        { name: 'The shared landscape V_eff', tube: 0.06 },
      ),
      arrows([[XR + 0.6, LANE.ext, 0]], [[0, LANE.eff - LANE.ext, 0]], 'muted', 'stack', {
        name: 'Terms added into the landscape',
        thickness: 0.03,
      }),
    );
  if (fill && b >= 1)
    layers.push(
      curve(
        lane(t.x, (i) => t.n[i]!, LANE.eff - 0.01, NZ).map(([x, y, z]) => [x, y, z + VZ * -1.6] as Vec3),
        'accent',
        'density',
        { name: 'Density of the two electrons in the landscape', tube: 0.04 },
      ),
    );
  layers.push(
    labels(
      [
        { text: 'V_ext', at: [-XR - 0.8, LANE.ext, 0] },
        ...(b >= 1 ? [{ text: 'V_H', at: [-XR - 0.8, LANE.h, 0] as Vec3 }] : []),
        ...(b >= 2 ? [{ text: 'V_x', at: [-XR - 0.8, LANE.x, 0] as Vec3 }] : []),
        ...(b >= 1 ? [{ text: 'V_eff', at: [-XR - 0.9, LANE.eff, 0] as Vec3 }] : []),
      ],
      'labels',
    ),
  );
  const at0 = t.vext.map((v, i) => v + wH * t.vh[i]! + wX * t.vx[i]!);
  return {
    layers,
    describe:
      b < 1
        ? 'Two electrons in the well of a nucleus, joined by a spring that stands for their repulsion: each one feels where the other is.'
        : `The spring is gone. Each electron now moves on its own in one shared landscape, built from the nucleus` +
          (b >= 2 ? ', the Hartree repulsion and exchange' : ' and the Hartree repulsion') +
          `. At the centre the landscape is ${fmt(centre(at0, t.x), 3)} hartree deep.` +
          (fill ? ' The two electrons fill its lowest orbital; their density is drawn on it.' : ''),
    readouts: [
      { label: 'V_ext at 0', value: `${fmt(centre(t.vext, t.x), 3)} Ha` },
      { label: 'V_H at 0', value: b >= 1 ? `${fmt(centre(t.vh, t.x), 3)} Ha` : 'not yet' },
      { label: 'V_eff at 0', value: b >= 1 ? `${fmt(centre(at0, t.x), 3)} Ha` : 'not yet' },
    ],
    camera: { eye: [11, -12, 8] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0.3, -0.6] as Vec3, radius: 8 },
    axes: ['x (bohr)', '', ''] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'kohn-sham-idea',
  title: 'The Kohn-Sham idea',
  summary:
    'Replace electrons that push each other around by electrons that move on their own in one shared landscape, built term by term.',
  badge: 'toy-model',
  banner:
    'A model: two electrons on a line around a soft nucleus. Exchange here is exact for two electrons; real DFT uses an approximate V_xc. Atomic units.',
  sources: ['S-012', 'S-048', 'S-143'],
  params: [
    {
      kind: 'slider',
      id: 'build',
      label: 'Terms in the landscape',
      min: 0,
      max: 3,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
    { kind: 'toggle', id: 'fill', label: 'Fill with the electrons', value: false, physics: true },
  ],
  equation: String.raw`\htmlData{term=veff}{V_{\text{eff}}} = \htmlData{term=vext}{V_{\text{ext}}} + \htmlData{term=vh}{V_{\text{H}}} + \htmlData{term=vxc}{V_{\text{xc}}}`,
  terms: [
    {
      id: 'veff',
      label: 'V_eff',
      meaning: 'The one landscape every electron moves in.',
      groups: ['v-eff', 'eff-bar'],
    },
    { id: 'vext', label: 'V_ext', meaning: 'The pull of the nucleus.', groups: ['v-ext', 'ext-bar'] },
    {
      id: 'vh',
      label: 'V_H',
      meaning: 'The repulsion from the whole cloud of electrons, as if it were a smooth charge.',
      groups: ['v-h', 'h-bar'],
    },
    {
      id: 'vxc',
      label: 'V_xc',
      meaning:
        'The correction for how electrons avoid each other. Here it is exact exchange, minus half of V_H.',
      groups: ['v-x', 'x-bar'],
    },
  ],
  views: [{ id: 'main', title: 'From a repelling pair to one landscape', build }],
  plots: [
    {
      id: 'bars',
      title: 'Terms at the centre',
      build(p) {
        const t = terms();
        const b = Number(p.build);
        const wH = Math.min(1, Math.max(0, b - 1));
        const wX = Math.min(1, Math.max(0, b - 2));
        const e = centre(t.vext, t.x);
        const h = wH * centre(t.vh, t.x);
        const x = wX * centre(t.vx, t.x);
        return {
          xLabel: 'term',
          yLabel: 'hartree at x = 0',
          xRange: [0, 5],
          yRange: [-2.2, 1.6],
          series: [],
          bars: [
            { id: 'ext-bar', x: 1, y: e, color: 'ink', label: 'V_ext' },
            { id: 'h-bar', x: 2, y: h, color: 'pos', label: 'V_H' },
            { id: 'x-bar', x: 3, y: x, color: 'accent', label: 'V_x' },
            { id: 'eff-bar', x: 4, y: e + h + x, color: 'neg', label: 'V_eff' },
          ],
          describe: `At the centre: V_ext ${fmt(e, 3)}, V_H ${fmt(h, 3)}, V_x ${fmt(x, 3)} hartree, adding up to V_eff ${fmt(e + h + x, 3)}.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'pair',
      narration:
        'Two electrons in an atom repel each other, drawn here as a spring: each one feels exactly where the other is. That coupling is what makes the many-electron problem hard.',
      to: { build: 0, fill: false },
      ms: 0,
      hold: 2400,
      terms: ['vext'],
    },
    {
      id: 'cut',
      narration:
        'Kohn and Sham cut the spring. Each electron now moves on its own, in a landscape that starts as the pull of the nucleus.',
      to: { build: 1 },
      ms: 2400,
      terms: ['veff', 'vext'],
    },
    {
      id: 'hartree',
      narration:
        'Add the Hartree term: the push from the whole electron cloud. It lifts the centre of the well from -2.000 to -0.381 hartree.',
      to: { build: 2 },
      ms: 2400,
      terms: ['vh', 'veff'],
    },
    {
      id: 'xc',
      narration:
        'Add exchange and correlation. For this pair, exchange is exactly minus half the Hartree term, so the well settles at -1.190 hartree.',
      to: { build: 3 },
      ms: 2400,
      terms: ['vxc', 'veff'],
    },
    {
      id: 'fill',
      narration:
        'Put both electrons in the lowest orbital of this one landscape. In this model that density is the answer; with the exact V_xc it would be the exact density of the real pair.',
      to: { fill: true },
      ms: 0,
      ease: 'cut',
      hold: 2400,
      terms: ['veff'],
    },
  ],
};
