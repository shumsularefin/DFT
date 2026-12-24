// E9: superposition builds a wave packet (M17.4, D-177). Plane waves e^{ikx} with Gaussian weights c_k are added one at a
// time, from the middle k outward. One wave is everywhere at once; two make beats; many cancel away from x = 0 and leave
// one lump. Spreading the k values narrows the lump: for Gaussian weights sigma_x sigma_k = 1/2.
// @source S-047 (Griffiths and Schroeter: superposition of plane waves, the Gaussian wave packet, the uncertainty product)
import { smooth } from '../../figure/board';
import { curtain } from '../../figure/shapes3d';
import { atoms, curve, fmt, labels } from '../../viewer3d/kit';
import type { Color, Layer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn } from '../plot';
import type { ExplainerDef } from '../types';

export const K0 = 2; // middle wave number, 1/Angstrom
export const DK = 0.25; // spacing of the k values, 1/Angstrom
export const N_MAX = 13;
const X = 8; // drawn half range of x, Angstrom
const LANE = 1.05; // distance between neighbouring waves behind the sum
const FRONT = 3.4; // distance from the sum to the first of them
const HSUM = 2.3; // drawn height of the sum at x = 0
const HPART = 1.15; // drawn height of a wave of weight 1

/** Evenly spaced k values repeat: the packet comes back in full after this distance, Angstrom. It is outside the window. */
export const REPEAT = (2 * Math.PI) / DK;

/** The j-th k value: the middle first, then alternately above and below. */
export function kOf(j: number): number {
  const o = j === 0 ? 0 : j % 2 === 1 ? (j + 1) / 2 : -j / 2;
  return K0 + o * DK;
}

/** Gaussian weight: |c_k|^2 has standard deviation sigma_k about K0. */
export const weight = (k: number, sigmaK: number): number =>
  Math.exp(-((k - K0) ** 2) / (4 * sigmaK * sigmaK));

export interface Packet {
  ks: number[];
  cs: number[];
  /** Sum of the weights: the value of psi at x = 0, used to scale the drawing to a peak of 1. */
  norm: number;
}

export function packet(p: Params): Packet {
  return packetOf(Math.round(Number(p.n)), Number(p.spread));
}

/** The first v waves; a fraction of the last one while it is being added. */
function packetOf(v: number, s: number): Packet {
  const n = Math.ceil(v - 1e-9);
  const ks = Array.from({ length: n }, (_, j) => kOf(j));
  const cs = ks.map((k, j) => weight(k, s) * Math.min(1, v - j));
  return { ks, cs, norm: cs.reduce((a, b) => a + b, 0) };
}

/** psi(x) / psi(0) as [Re, Im]. */
export function psiAt(pk: Packet, x: number): [number, number] {
  let re = 0;
  let im = 0;
  for (let j = 0; j < pk.ks.length; j++) {
    re += pk.cs[j]! * Math.cos(pk.ks[j]! * x);
    im += pk.cs[j]! * Math.sin(pk.ks[j]! * x);
  }
  return [re / pk.norm, im / pk.norm];
}

/** Standard deviation of |psi|^2 over [-X, X] (the drawn window), by the trapezoid rule. */
export function widthOf(pk: Packet, n = 2001): number {
  let m0 = 0;
  let m2 = 0;
  for (let i = 0; i < n; i++) {
    const x = -X + (2 * X * i) / (n - 1);
    const [re, im] = psiAt(pk, x);
    const w = (i === 0 || i === n - 1 ? 0.5 : 1) * (re * re + im * im);
    m0 += w;
    m2 += w * x * x;
  }
  return Math.sqrt(m2 / m0);
}

/** The same width for a frame of the story (a coarser sum is exact enough for two digits, and it is asked for twice). */
let last: { key: string; w: number } | undefined;
function frameWidth(v: number, spread: number): number {
  const key = `${v},${spread}`;
  if (last?.key !== key) last = { key, w: widthOf(packetOf(v, spread), 241) };
  return last.w;
}

const envelope = (pk: Packet, x: number) => Math.hypot(...psiAt(pk, x));

const range = (n: number): number[] => Array.from({ length: n + 1 }, (_, i) => -X + (2 * X * i) / n);

/** A curve with a solid body down to its own zero line. */
function body(pts: Vec3[], line: Color, fill: Color, group: string, name: string, px: number): Layer[] {
  const flat = (q: Vec3): Vec3 => [q[0], q[1], 0];
  // two rows, so the edge of the body lies as deep as the line drawn on it
  const mid = (q: Vec3): Vec3 => [q[0], q[1], q[2] * 0.75];
  const o = { opacity: 1, max: 200 };
  return [
    { ...curtain(pts, px > 3 ? mid : flat, fill, group, o), name },
    ...(px > 3 ? [curtain(pts.map(mid), flat, fill, group, o)] : []),
    curve(
      pts.map((q): Vec3 => [q[0], q[1] - 0.08, q[2]]),
      line,
      group,
      { name, px },
    ),
  ];
}

/** Depth of the j-th wave: the waves stand in the order of their k, so gaps fill as waves are added. */
const laneOf = (j: number): number => FRONT + LANE * (Math.round((kOf(j) - K0) / DK) + (N_MAX - 1) / 2);

function build(p: Params) {
  const v = smooth(p, 'n');
  const spread = Number(p.spread);
  const pk = packetOf(v, spread);
  const n = Math.round(Number(p.n));
  const coming = v - Math.floor(v + 1e-9); // the wave on its way into the sum
  const layers: Layer[] = [];
  const crest: Vec3[] = [];
  const wave = (j: number, y: number, up = 0) => {
    const k = pk.ks[j]!;
    const c = weight(k, spread);
    return range(Math.ceil((2 * X * k) / 6.283) * 8).map((x): Vec3 => [
      x,
      y,
      up + HPART * c * Math.cos(k * x),
    ]);
  };
  pk.ks.forEach((k, j) => {
    const hot = j === pk.ks.length - 1 && n > 1 && n < N_MAX;
    const y = laneOf(j);
    layers.push(
      ...body(
        wave(j, y),
        hot ? 'rust' : 'amber',
        hot ? '#dd7f68' : '#efca6e',
        'parts',
        `Wave with k = ${fmt(k)}`,
        2,
      ),
    );
    crest.push([0, y - 0.1, HPART * weight(k, spread)]);
  });
  if (coming > 1e-6) {
    // a copy of the new wave travels forward and is added to the sum
    const j = pk.ks.length - 1;
    const y = laneOf(j) * (1 - coming);
    const pts = wave(j, y, 1.3 * Math.sin(Math.PI * coming));
    layers.push(curve(pts, 'rust', 'parts', { name: 'The wave being added', px: 3.4 }));
  }
  const xs = range(96);
  const sum = xs.map((x): Vec3 => [x, 0, HSUM * psiAt(pk, x)[0]]);
  const env = xs.map((x): Vec3 => [x, -0.12, HSUM * envelope(pk, x)]);
  const w = frameWidth(v, spread);
  layers.push(
    ...body(sum, 'pos', '#f0a062', 'sum', 'Re psi (the sum)', 3.4),
    curve(env, 'teal', 'envelope', { name: '|psi| (envelope)', px: 2.6 }),
    curve(
      env.map((q): Vec3 => [q[0], q[1], -q[2]]),
      'teal',
      'envelope',
      { name: '-|psi|', px: 2.6 },
    ),
    atoms(crest, 0.13, 'ink', 'crests', { name: 'In step at x = 0' }),
    labels(
      [
        { text: 'Re $psi$ = the sum', at: [-X + 2, 0, -HSUM - 0.6], color: 'pos', size: 17 },
        {
          text: 'rescaled to 1 at $x$ = 0 (waves: own scale)',
          at: [2.6, 0, -HSUM - 1.15],
          color: 'pos',
          size: 14,
        },
      ],
      'sum',
    ),
    labels(
      [
        {
          text: n === 1 ? 'one wave $e^{ikx}$' : `${n} waves $c_k e^{ikx}$`,
          at: [-X + 2, Math.max(...pk.ks.map((_, j) => laneOf(j))) + LANE, 1.3],
          color: 'amber',
          size: 17,
        },
      ],
      'parts',
    ),
    labels(
      [{ text: '$|psi|$', at: [X - 0.6, 0, HSUM * envelope(pk, X - 0.6) + 0.75], color: 'teal', size: 17 }],
      'envelope',
    ),
  );
  return {
    layers,
    describe:
      `In front, the real part of the sum psi, scaled to 1 at x = 0, with its envelope |psi| above and below. Behind it, ` +
      `the real part of the ${n} plane wave${n === 1 ? '' : 's'} being added, each with its weight, k from ` +
      `${fmt(Math.min(...pk.ks))} to ${fmt(Math.max(...pk.ks))} per Angstrom; all of them peak together at x = 0, and again every ${fmt(REPEAT, 1)} Angstrom, outside the picture. ` +
      (n === 1
        ? 'With one wave the envelope is flat: the wave is equally large everywhere.'
        : `The spread of |psi| squared over the window is ${fmt(w)} Angstrom.`),
    readouts: [
      { label: 'waves added', value: String(n) },
      { label: '$sigma_k$', value: `${fmt(spread)} per Å` },
      { label: '$sigma_x$ (in the window)', value: `${fmt(w)} Å` },
    ],
    camera: { eye: [-1.4, -14, 9.2] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 5, 0] as Vec3, radius: 11.5 },
    axes: ['x (Å)', 'k', 'psi'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'superposition',
  title: 'Superposition: adding waves into a packet',
  summary: 'Waves with nearby k add up to one lump; the wider the spread of k, the narrower the lump.',
  badge: 'computed',
  sources: ['S-047'],
  params: [
    { kind: 'step', id: 'n', label: 'Waves added', min: 1, max: N_MAX, value: 1, physics: true },
    {
      kind: 'slider',
      id: 'spread',
      label: 'Spread of k',
      min: 0.2,
      max: 0.6,
      step: 0.01,
      value: 0.25,
      unit: 'per Å',
      digits: 2,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=psi}{\psi(x)} = \htmlData{term=sum}{\sum_{k}} \htmlData{term=c}{c_k}\,\htmlData{term=wave}{e^{ikx}}, \qquad \htmlData{term=width}{\sigma_x}\,\sigma_k = \tfrac{1}{2}`,
  terms: [
    {
      id: 'psi',
      color: 'pos',
      label: 'psi',
      meaning: 'The sum: the solid wave in front.',
      groups: ['sum'],
    },
    {
      id: 'sum',
      color: 'amber',
      label: '$Σ_k$',
      meaning: 'Add the waves behind, point by point.',
      groups: ['parts'],
    },
    {
      id: 'c',
      color: 'rust',
      label: 'c_k',
      meaning: 'How much of each wave goes in: the bars, largest at the middle k.',
      groups: ['coeffs'],
    },
    {
      id: 'wave',
      color: 'amber',
      label: '$e^{ikx}$',
      meaning: 'One plane wave with wave number k.',
      groups: ['parts'],
    },
    {
      id: 'width',
      color: 'teal',
      label: 'sigma_x',
      meaning: 'How spread out the packet is in x: the width of the envelope.',
      groups: ['envelope', 'density'],
    },
  ],
  views: [{ id: 'main', title: 'The waves and their sum', build, sway: 5 }],
  plots: [
    {
      id: 'coeffs',
      title: 'Weights c_k',
      build(p) {
        const v = smooth(p, 'n');
        const spread = Number(p.spread);
        const n = Math.round(Number(p.n));
        const top = Math.ceil(v - 1e-9) - 1;
        return {
          xLabel: '$k$ (per Å)',
          yLabel: '$c_k$',
          xRange: [K0 - 1.8, K0 + 1.8],
          yRange: [0, 1.1],
          series: [],
          bars: Array.from({ length: N_MAX }, (_, j) => ({
            id: 'coeffs',
            x: kOf(j),
            y: weight(kOf(j), spread) * Math.min(1, Math.max(0, v - j)),
            color: (j === top && n > 1 && n < N_MAX ? 'rust' : 'amber') as Color,
          })),
          describe:
            `${n} weight${n === 1 ? '' : 's'}, a bell curve over k centred on ${K0} per Angstrom with spread sigma_k = ` +
            `${fmt(spread)} per Angstrom.`,
        };
      },
    },
    {
      id: 'packet',
      title: 'The sum',
      build(p) {
        const v = smooth(p, 'n');
        const spread = Number(p.spread);
        const pk = packetOf(v, spread);
        const w = frameWidth(v, spread);
        return {
          xLabel: '$x$ (Å)',
          yLabel: 'chance',
          xRange: [-X, X],
          yRange: [0, 1.1],
          series: [
            {
              id: 'density',
              label: '$|psi|^2$',
              points: sampleFn((x) => envelope(pk, x) ** 2, -X, X, 120),
              color: 'teal',
              fill: true,
            },
          ],
          describe:
            pk.ks.length === 1
              ? 'One wave: |psi| squared is a flat line, so every place is equally likely.'
              : `|psi| squared for ${pk.ks.length} waves, scaled to 1 at x = 0: it spreads ${fmt(w)} Angstrom about x = 0.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'one',
      narration:
        'One plane wave is equally large everywhere: its envelope is flat, and so is the chance of finding the particle. A single wave cannot say where a particle is.',
      to: { n: 1, spread: 0.25 },
      ms: 0,
      hold: 4000,
      terms: ['wave', 'psi'],
    },
    {
      id: 'two',
      narration:
        'Add a second wave with a slightly larger k. In the middle the two are in step and add up; further out they drift apart and begin to cancel.',
      to: { n: 2 },
      ms: 2200,
      ease: 'linear',
      hold: 2600,
      terms: ['sum'],
    },
    {
      id: 'many',
      narration:
        'Keep adding waves with nearby k, each with its own weight. In this window they agree only near the middle and cancel elsewhere, which leaves one lump: a wave packet. (Evenly spaced k bring it back every 25 Å, outside the picture.)',
      to: { n: 7 },
      ms: 9000,
      ease: 'linear',
      hold: 3600,
      terms: ['sum', 'c'],
    },
    {
      id: 'narrow',
      narration:
        'Use a range of k twice as wide and the packet gets twice as narrow: its spread in space shrinks, about 2 Å becoming 1 Å. To pin a particle down, you must mix many k.',
      to: { spread: 0.5, n: N_MAX },
      ms: 6000,
      ease: 'linear',
      hold: 4200,
      terms: ['c', 'width'],
    },
  ],
};
