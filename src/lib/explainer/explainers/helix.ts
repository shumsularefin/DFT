// E8: the complex wavefunction as a helix (M17.4, D-171). psi(x, t) = A exp(i (k x - omega t)) is drawn as its arrow in the
// plane of Re psi and Im psi at every x: the tips trace a helix around the x axis. Its shadow on the floor is Re psi and
// on the back wall Im psi; |psi|^2 = A^2 is the same everywhere and at every time, which the plot shows as a flat band.
// @source S-047 (free particle e^{i(kx - omega t)}, |psi|^2, lambda = 2 pi / k)
import { arrows, curve, fmt, labels, lines } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn } from '../plot';
import type { ExplainerDef } from '../types';

const L = 12; // drawn length along x, Angstrom
const FLOOR = -1.6; // the floor that receives Re psi
const WALL = 1.6; // the back wall that receives Im psi
const TAU = 2 * Math.PI;

export interface HelixState {
  amp: number;
  k: number;
  lambda: number;
  /** Phase k x - omega t at the probe, wrapped into [0, 2 pi). */
  phase: number;
  /** Re psi and Im psi at the probe. */
  re: number;
  im: number;
  density: number;
  turns: number;
}

const wrap = (x: number) => ((x % TAU) + TAU) % TAU;

/** psi at x for the parameters, as [Re, Im]. */
export function psiAt(p: Params, x: number): [number, number] {
  const a = Number(p.amp);
  const ph = Number(p.k) * x - TAU * Number(p.t);
  return [a * Math.cos(ph), a * Math.sin(ph)];
}

/** The numbers every panel draws. Pure and tested. */
export function helixState(p: Params): HelixState {
  const amp = Number(p.amp);
  const k = Number(p.k);
  const x = Number(p.x);
  const [re, im] = psiAt(p, x);
  return {
    amp,
    k,
    lambda: TAU / k,
    phase: wrap(k * x - TAU * Number(p.t)),
    re,
    im,
    density: re * re + im * im,
    turns: (k * L) / TAU,
  };
}

function build(p: Params) {
  const s = helixState(p);
  const n = 360;
  const xs = Array.from({ length: n }, (_, i) => (L * i) / (n - 1));
  const tip = (x: number): Vec3 => {
    const [re, im] = psiAt(p, x);
    return [x, re, im];
  };
  const helix = xs.map(tip);
  const reShadow = xs.map((x): Vec3 => [x, psiAt(p, x)[0], FLOOR]);
  const imShadow = xs.map((x): Vec3 => [x, WALL, psiAt(p, x)[1]]);
  const x0 = Number(p.x);
  const at = tip(x0);
  // one wavelength along the axis, below the floor shadow
  const turn: Vec3 = [0, -s.amp - 0.5, FLOOR];
  const layers: Layer[] = [
    lines(
      [
        [
          [0, 0, 0],
          [L, 0, 0],
        ],
      ],
      'muted',
      'axis',
      { name: 'x axis' },
    ),
    curve(helix, 'accent', 'helix', { name: 'psi (helix)', tube: 0.05 }),
    curve(reShadow, 'pos', 're', { name: 'Re psi (floor shadow)', tube: 0.03 }),
    curve(imShadow, 'neg', 'im', { name: 'Im psi (wall shadow)', tube: 0.03 }),
    arrows([[x0, 0, 0]], [[0, at[1], at[2]]], 'ink', 'probe', { name: 'psi at x', thickness: 0.05 }),
    lines(
      [
        [at, [x0, at[1], FLOOR]],
        [at, [x0, WALL, at[2]]],
      ],
      'muted',
      'drop',
      { name: 'Shadow guides' },
    ),
    arrows([turn], [[Math.min(s.lambda, L), 0, 0]], 'ink', 'turn', {
      name: 'One full turn',
      thickness: 0.03,
    }),
    labels(
      [
        { text: 'Re psi', at: [L + 0.6, s.amp, FLOOR] },
        { text: 'Im psi', at: [L + 0.6, WALL, s.amp] },
        {
          text: `one turn = ${fmt(s.lambda)} A`,
          at: [Math.min(s.lambda, L) / 2, turn[1] - 0.5, FLOOR],
        },
      ],
      'labels',
    ),
  ];
  return {
    layers,
    describe:
      `The wavefunction psi drawn along x from 0 to ${L} Angstrom. At each x, psi is an arrow of length ${fmt(s.amp)} in ` +
      `the plane of its real and imaginary parts, and the tips trace a helix that turns once every ${fmt(s.lambda)} ` +
      `Angstrom (${fmt(s.turns, 1)} turns shown). The orange shadow on the floor is Re psi and the blue shadow on the back ` +
      `wall is Im psi. At x = ${fmt(x0)} Angstrom the phase is ${fmt(s.phase)} radians.`,
    readouts: [
      { label: 'A', value: fmt(s.amp) },
      { label: 'one turn = 2 pi / k', value: `${fmt(s.lambda)} A` },
      { label: 'phase at x', value: `${fmt(s.phase)} rad` },
      { label: '|psi|^2', value: fmt(s.density) },
    ],
    camera: { eye: [16, -11, 7] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [L / 2, 0, 0] as Vec3, radius: 7.4 },
    axes: ['x (A)', 'Re psi', 'Im psi'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'helix',
  title: 'The complex wavefunction as a helix',
  summary:
    'psi is a turning arrow: its real and imaginary parts are two shadows of one helix, and |psi| squared is the same everywhere.',
  badge: 'computed',
  sources: ['S-047'],
  params: [
    {
      kind: 'slider',
      id: 'amp',
      label: 'Amplitude A',
      min: 0.3,
      max: 1.2,
      step: 0.05,
      value: 1,
      digits: 2,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'k',
      label: 'Wave number k',
      min: 0.5,
      max: 3,
      step: 0.05,
      value: 1,
      unit: '1/Angstrom',
      digits: 2,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'x',
      label: 'Position x',
      min: 0,
      max: L,
      step: 0.05,
      value: 0,
      unit: 'Angstrom',
      digits: 2,
      physics: true,
    },
    { kind: 'time', id: 't', label: 'Time (periods)', period: 1, value: 0, physics: true },
  ],
  equation: String.raw`\htmlData{term=psi}{\psi(x,t)} = \htmlData{term=amp}{A}\,e^{\,i(\htmlData{term=k}{k}\,\htmlData{term=x}{x} \,-\, \htmlData{term=omega}{\omega t})}, \qquad \htmlData{term=density}{|\psi|^2} = A^2`,
  terms: [
    {
      id: 'psi',
      label: 'psi',
      meaning: 'The wavefunction: a complex number at each x, drawn as an arrow whose tips make the helix.',
      groups: ['helix', 're', 'im'],
    },
    {
      id: 'amp',
      label: 'A',
      meaning: 'The amplitude: the radius of the helix.',
      groups: ['probe', 'density'],
    },
    {
      id: 'k',
      label: 'k',
      meaning: 'The wave number: how fast the arrow turns as x grows. One turn takes 2 pi / k.',
      groups: ['turn'],
    },
    {
      id: 'x',
      label: 'x',
      meaning: 'A position along the axis, here the black arrow.',
      groups: ['probe', 'probe-x'],
    },
    {
      id: 'omega',
      label: 'omega t',
      meaning: 'The phase that time adds: it turns every arrow by the same angle.',
      groups: ['helix'],
    },
    {
      id: 'density',
      label: '|psi| squared',
      meaning: 'The probability density: the arrow length squared, the same at every x and every time.',
      groups: ['density'],
    },
  ],
  views: [{ id: 'main', title: 'psi along x', build }],
  plots: [
    {
      id: 'parts',
      title: 'The two shadows and the density',
      build(p) {
        const s = helixState(p);
        const x0 = Number(p.x);
        return {
          xLabel: 'x (A)',
          yLabel: 'psi',
          xRange: [0, L],
          yRange: [-1.3, 1.6],
          series: [
            {
              id: 'density',
              label: '|psi|^2',
              points: sampleFn(() => s.amp * s.amp, 0, L, 2),
              color: 'accent',
              fill: true,
            },
            { id: 're', label: 'Re psi', points: sampleFn((x) => psiAt(p, x)[0], 0, L, 240), color: 'pos' },
            {
              id: 'im',
              label: 'Im psi',
              points: sampleFn((x) => psiAt(p, x)[1], 0, L, 240),
              color: 'neg',
              dashed: true,
            },
          ],
          markers: [{ id: 'probe-x', x: x0, label: 'x', color: 'ink' }],
          describe:
            `Re psi (solid) and Im psi (dashed) are waves of wavelength ${fmt(s.lambda)} Angstrom, a quarter turn apart. ` +
            `The shaded band is |psi| squared = ${fmt(s.amp * s.amp)}, flat in x. At x = ${fmt(x0)} Angstrom, ` +
            `Re psi is ${fmt(s.re)} and Im psi is ${fmt(s.im)}.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'helix',
      narration:
        'psi is complex: at each place x it is an arrow in the plane of its real and imaginary parts. Following x, the tips of the arrows trace a helix.',
      to: { amp: 1, k: 1, x: 0, t: 0 },
      ms: 0,
      hold: 1800,
      terms: ['psi'],
    },
    {
      id: 'walk',
      narration:
        'Walk along x and the arrow turns. After 6.28 Angstrom, one wavelength when k is 1 per Angstrom, it has turned once and points the same way again.',
      to: { x: 2 * Math.PI },
      ms: 3200,
      ease: 'linear',
      terms: ['x', 'k'],
    },
    {
      id: 'tighter',
      narration:
        'Double k and the helix winds twice as tight: one turn now takes 3.14 Angstrom. The floor and wall shadows are the same two waves, squeezed.',
      to: { k: 2 },
      ms: 2400,
      terms: ['k'],
    },
    {
      id: 'time',
      narration:
        'Let time run. The phase omega t turns every arrow by the same angle, so the helix seems to screw along x while each shadow travels as a wave.',
      to: { t: 1 },
      ms: 3200,
      ease: 'linear',
      terms: ['omega'],
    },
    {
      id: 'density',
      narration:
        'Shrink the amplitude and the helix gets thinner. |psi| squared is the arrow length squared: 1 becomes 0.36, the same at every x and at every moment.',
      to: { amp: 0.6 },
      ms: 2200,
      terms: ['amp', 'density'],
    },
  ],
};
