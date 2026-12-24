// E8: the complex wavefunction as a helix (M17.4, D-177). psi(x, t) = A exp(i (k x - omega t)) is drawn as its arrow in the
// plane of Re psi and Im psi at every x: the arrows sweep out a spiral stair whose edge is a helix around the x axis. Its
// shadow on the floor is Re psi and on the back wall Im psi; |psi|^2 = A^2 is the same everywhere and at every time,
// which the plot shows as a flat band.
// @source S-047 (free particle e^{i(kx - omega t)}, |psi|^2, lambda = 2 pi / k)
import { curtain, frame4 } from '../../figure/shapes3d';
import { arrows, atoms, curve, fmt, labels, lines } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn } from '../plot';
import type { ExplainerDef } from '../types';

const L = 12; // drawn length along x, Angstrom
const FLOOR = -2.1; // the floor that receives Re psi
const WALL = 2.1; // the back wall that receives Im psi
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
  const n = 24 * Math.ceil(s.turns) + 1;
  const xs = Array.from({ length: n }, (_, i) => (L * i) / (n - 1));
  const tip = (x: number): Vec3 => {
    const [re, im] = psiAt(p, x);
    return [x, re, im];
  };
  const reShadow = xs.map((x): Vec3 => [x, psiAt(p, x)[0], FLOOR + 0.02]);
  const imShadow = xs.map((x): Vec3 => [x, WALL - 0.02, psiAt(p, x)[1]]);
  // every second piece of the Im shadow is left out: blue and dashed, as in the plot
  const dashes = imShadow
    .slice(1)
    .flatMap((q, i): [Vec3, Vec3][] => (i % 3 === 2 ? [] : [[imShadow[i]!, q]]));
  const x0 = Number(p.x);
  const at = tip(x0);
  const back = 1.7; // half width of the floor and of the wall
  const long = Math.min(s.lambda, L);
  const yT = -back - 0.45;
  const solid = { opacity: 1, max: 200 };
  // the stair leaves a slot where the arrow of the story stands
  const SLOT = 0.4;
  const stair = [
    xs.filter((x) => x < x0 - SLOT).concat(x0 - SLOT),
    [x0 + SLOT, ...xs.filter((x) => x > x0 + SLOT)],
  ]
    .map((part) => part.filter((x) => x >= 0 && x <= L))
    .filter((part) => part.length > 1)
    .map((part) => ({
      ...curtain(part.map(tip), (q) => [q[0], 0, 0], '#efca6e', 'helix', solid),
      name: 'The arrows of psi',
    }));
  const layers: Layer[] = [
    frame4([0, -back, FLOOR], [L, -back, FLOOR], [L, WALL, FLOOR], [0, WALL, FLOOR], 'muted', 'screens', 1.4),
    frame4([0, WALL, FLOOR], [L, WALL, FLOOR], [L, WALL, back], [0, WALL, back], 'muted', 'screens', 1.4),
    lines(
      [
        [
          [0, 0, FLOOR],
          [L, 0, FLOOR],
        ],
        [
          [0, WALL, 0],
          [L, WALL, 0],
        ],
      ],
      'muted',
      'screens',
      { px: 1.2 },
    ),
    { ...curtain(reShadow, (q) => [q[0], 0, q[2]], '#f0a062', 're', solid), name: 'Re psi (floor shadow)' },
    curve(reShadow, 'pos', 're', { name: 'Re psi (floor shadow)', px: 3 }),
    { ...curtain(imShadow, (q) => [q[0], q[1], 0], '#8fb0e6', 'im', solid), name: 'Im psi (wall shadow)' },
    lines(dashes, 'blue', 'im', { name: 'Im psi (wall shadow)', px: 3 }),
    ...stair,
    curve(xs.map(tip), 'amber', 'helix', { name: 'psi (helix)', px: 4 }),
    lines(
      [
        [
          [-0.5, 0, 0],
          [L, 0, 0],
        ],
      ],
      'ink',
      'axis',
      { name: 'x axis', px: 1.8 },
    ),
    arrows([[L, 0, 0]], [[1.1, 0, 0]], 'ink', 'axis', { px: 1.8 }),
    arrows([[x0, 0, 0]], [[0, at[1], at[2]]], 'crimson', 'probe', { name: 'psi at x', px: 6 }),
    lines(
      [
        [at, [x0, at[1], FLOOR]],
        [at, [x0, WALL, at[2]]],
      ],
      'crimson',
      'drop',
      { name: 'Shadow guides', px: 1.4, dashed: true },
    ),
    atoms([[x0, at[1], FLOOR + 0.1]], 0.13, 'pos', 'drop'),
    atoms([[x0, WALL - 0.1, at[2]]], 0.13, 'blue', 'drop'),
    arrows(
      [
        [long / 2, yT, FLOOR],
        [long / 2, yT, FLOOR],
      ],
      [
        [long / 2, 0, 0],
        [-long / 2, 0, 0],
      ],
      'green',
      'turn',
      {
        name: 'One full turn',
        px: 3.2,
      },
    ),
    labels([{ text: 'Re $psi$', at: [L + 1, 0, FLOOR], color: 'pos', size: 18 }], 're'),
    labels([{ text: 'Im $psi$', at: [L * 0.62, WALL, back + 0.45], color: 'blue', size: 18 }], 'im'),
    labels(
      [
        {
          text: `one turn = ${fmt(s.lambda)} Å`,
          at: [long / 2, yT - 0.8, FLOOR - 0.55],
          color: 'green',
          size: 17,
        },
      ],
      'turn',
    ),
    labels([{ text: '$x$', at: [L + 1.5, 0, 0.1], size: 18 }], 'axis'),
  ];
  return {
    layers,
    describe:
      `The wavefunction psi drawn along x from 0 to ${L} Angstrom. At each x, psi is an arrow of length ${fmt(s.amp)} in ` +
      `the plane of its real and imaginary parts, and the tips trace a helix that turns once every ${fmt(s.lambda)} ` +
      `Angstrom (${fmt(s.turns, 1)} turns shown). The orange shadow on the floor is Re psi and the blue shadow on the back ` +
      `wall is Im psi. At x = ${fmt(x0)} Angstrom the phase is ${fmt(s.phase)} radians.`,
    readouts: [
      { label: '$A$', value: fmt(s.amp) },
      { label: 'one turn $2 pi / k$', value: `${fmt(s.lambda)} Å` },
      { label: 'phase at $x$', value: `${fmt(s.phase)} rad` },
      { label: '$|psi|^2$', value: fmt(s.density) },
    ],
    camera: { eye: [9, -13, 8] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [L / 2, 0, 0] as Vec3, radius: 7.4 },
    axes: ['x (Å)', 'Re psi', 'Im psi'] as [string, string, string],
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
      unit: 'per Å',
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
      unit: 'Å',
      digits: 2,
      physics: true,
    },
    { kind: 'time', id: 't', label: 'Time (periods)', period: 1, value: 0, physics: true },
  ],
  equation: String.raw`\htmlData{term=psi}{\psi(x,t)} = \htmlData{term=amp}{A}\,e^{\,i(\htmlData{term=k}{k}\,\htmlData{term=x}{x} \,-\, \htmlData{term=omega}{\omega t})}, \qquad \htmlData{term=density}{|\psi|^2} = A^2`,
  terms: [
    {
      id: 'psi',
      color: 'amber',
      label: 'psi',
      meaning: 'The wavefunction: a complex number at each x, drawn as an arrow whose tips make the helix.',
      groups: ['helix', 're', 'im'],
    },
    {
      id: 'amp',
      color: 'crimson',
      label: '$A$',
      meaning: 'The amplitude: the radius of the helix.',
      groups: ['probe', 'density'],
    },
    {
      id: 'k',
      color: 'green',
      label: 'k',
      meaning: 'The wave number: how fast the arrow turns as x grows. One turn takes 2 pi / k.',
      groups: ['turn'],
    },
    {
      id: 'x',
      color: 'crimson',
      label: 'x',
      meaning: 'A position along the axis, here the red arrow.',
      groups: ['probe', 'probe-x'],
    },
    {
      id: 'omega',
      color: 'rust',
      label: 'omega t',
      meaning: 'The phase that time adds: it turns every arrow by the same angle.',
      groups: ['helix'],
    },
    {
      id: 'density',
      color: 'teal',
      label: '$|psi|^2$',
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
          xLabel: '$x$ (Å)',
          yLabel: '$psi$',
          xRange: [0, L],
          yRange: [-1.3, 1.6],
          series: [
            {
              id: 'density',
              label: '$|psi|^2$',
              points: sampleFn(() => s.amp * s.amp, 0, L, 2),
              color: 'teal',
              fill: true,
            },
            { id: 're', label: 'Re $psi$', points: sampleFn((x) => psiAt(p, x)[0], 0, L, 240), color: 'pos' },
            {
              id: 'im',
              label: 'Im $psi$',
              points: sampleFn((x) => psiAt(p, x)[1], 0, L, 240),
              color: 'blue',
              dashed: true,
            },
          ],
          markers: [{ id: 'probe-x', x: x0, label: '$x$', color: 'crimson' }],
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
        'psi is complex: at each place x it is an arrow in the plane of its real and imaginary parts. Side by side along x, the arrows make a spiral stair, and their tips a helix.',
      to: { amp: 1, k: 1, x: 0, t: 0 },
      ms: 0,
      hold: 3800,
      terms: ['psi'],
    },
    {
      id: 'walk',
      narration:
        'Walk along x and the arrow turns. After 6.28 Å, one wavelength when k is 1 per Å, it has turned once and points the same way again.',
      to: { x: 2 * Math.PI },
      ms: 6000,
      ease: 'linear',
      hold: 1800,
      terms: ['x', 'k'],
    },
    {
      id: 'tighter',
      narration:
        'Double k and the stair winds twice as tight: one turn now takes 3.14 Å. The shadows on the floor and the wall are the same two waves, squeezed.',
      to: { k: 2 },
      ms: 3200,
      hold: 2600,
      terms: ['k'],
    },
    {
      id: 'time',
      narration:
        'Let time run. The phase omega t turns every arrow by the same angle, so the stair screws along x while each shadow travels as a wave.',
      to: { t: 3 },
      ms: 9000,
      ease: 'linear',
      hold: 800,
      terms: ['omega'],
    },
    {
      id: 'density',
      narration:
        'Shrink the amplitude and the stair gets thinner. |psi| squared is the arrow length squared: 1 becomes 0.36, the same at every x and at every moment.',
      to: { amp: 0.6 },
      ms: 3000,
      hold: 3400,
      terms: ['amp', 'density'],
    },
  ],
};
