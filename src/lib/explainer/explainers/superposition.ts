// E9: superposition builds a wave packet (M17.4, D-171). Plane waves e^{ikx} with Gaussian weights c_k are added one at a
// time, from the middle k outward. One wave is everywhere at once; two make beats; many cancel away from x = 0 and leave
// one lump. Spreading the k values narrows the lump: for Gaussian weights sigma_x sigma_k = 1/2.
// @source S-047 (Griffiths and Schroeter: superposition of plane waves, the Gaussian wave packet, the uncertainty product)
import { curve, fmt, labels } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn } from '../plot';
import type { ExplainerDef } from '../types';

export const K0 = 2; // middle wave number, 1/Angstrom
export const DK = 0.08; // spacing of the k values, 1/Angstrom
export const N_MAX = 51;
const X = 10; // drawn half range of x, Angstrom
const FAN = 0.22; // spacing of the component waves behind the sum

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
  const n = Math.round(Number(p.n));
  const s = Number(p.spread);
  const ks = Array.from({ length: n }, (_, j) => kOf(j));
  const cs = ks.map((k) => weight(k, s));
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

const envelope = (pk: Packet, x: number) => Math.hypot(...psiAt(pk, x));

function build(p: Params) {
  const pk = packet(p);
  const n = pk.ks.length;
  const xs = Array.from({ length: 301 }, (_, i) => -X + (2 * X * i) / 300);
  const maxC = Math.max(...pk.cs);
  // the components, fanned out behind the sum by their k (in order of k, so the fan reads like the bar chart)
  const order = [...pk.ks.keys()].sort((a, b) => pk.ks[a]! - pk.ks[b]!);
  const parts: Layer[] = order.map((j, r) =>
    curve(
      xs.map((x): Vec3 => [
        x,
        1.2 + FAN * (r - (n - 1) / 2) + FAN * N_MAX * 0.5,
        (0.6 * pk.cs[j]! * Math.cos(pk.ks[j]! * x)) / maxC,
      ]),
      'muted',
      'parts',
      { name: `e^{ikx}, k = ${fmt(pk.ks[j]!)}` },
    ),
  );
  const sum = xs.map((x): Vec3 => [x, 0, psiAt(pk, x)[0]]);
  const env = xs.map((x): Vec3 => [x, 0, envelope(pk, x)]);
  const envLow = xs.map((x): Vec3 => [x, 0, -envelope(pk, x)]);
  const w = widthOf(pk);
  const layers: Layer[] = [
    ...parts,
    curve(sum, 'pos', 'sum', { name: 'Re psi (the sum)', tube: 0.05 }),
    curve(env, 'accent', 'envelope', { name: '|psi| (envelope)' }),
    curve(envLow, 'accent', 'envelope', { name: '-|psi|' }),
    labels(
      [
        { text: 'sum', at: [-X - 0.8, 0, 0] },
        { text: `${n} wave${n === 1 ? '' : 's'}`, at: [-X - 0.8, 1.2 + FAN * N_MAX * 0.5, 0] },
      ],
      'labels',
    ),
  ];
  return {
    layers,
    describe:
      `In front, the real part of the sum psi, scaled to 1 at x = 0, with its envelope |psi| above and below. Behind it, ` +
      `the ${n} plane wave${n === 1 ? '' : 's'} being added, each with its weight, k from ${fmt(Math.min(...pk.ks))} to ` +
      `${fmt(Math.max(...pk.ks))} per Angstrom. ` +
      (n === 1
        ? 'With one wave the envelope is flat: the wave is equally large everywhere.'
        : `The spread of |psi| squared over the window is ${fmt(w)} Angstrom.`),
    readouts: [
      { label: 'waves added', value: String(n) },
      { label: 'sigma_k', value: `${fmt(Number(p.spread))} 1/A` },
      { label: 'sigma_x (window)', value: `${fmt(w)} A` },
    ],
    camera: { eye: [-4, -22, 9] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 3, 0] as Vec3, radius: 11.5 },
    axes: ['x (A)', 'k (fan)', 'psi'] as [string, string, string],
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
      label: 'Spread of k (sigma_k)',
      min: 0.2,
      max: 0.6,
      step: 0.01,
      value: 0.25,
      unit: '1/Angstrom',
      digits: 2,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=psi}{\psi(x)} = \htmlData{term=sum}{\sum_{k}} \htmlData{term=c}{c_k}\,\htmlData{term=wave}{e^{ikx}}, \qquad \htmlData{term=width}{\sigma_x}\,\sigma_k = \tfrac{1}{2}`,
  terms: [
    { id: 'psi', label: 'psi', meaning: 'The sum: the wave in front.', groups: ['sum', 're'] },
    {
      id: 'sum',
      label: 'sum over k',
      meaning: 'Add the waves behind, point by point.',
      groups: ['parts'],
    },
    {
      id: 'c',
      label: 'c_k',
      meaning: 'How much of each wave goes in: the bars, largest at the middle k.',
      groups: ['coeffs'],
    },
    { id: 'wave', label: 'e^{ikx}', meaning: 'One plane wave with wave number k.', groups: ['parts'] },
    {
      id: 'width',
      label: 'sigma_x',
      meaning: 'How spread out the packet is in x: the width of the envelope.',
      groups: ['envelope'],
    },
  ],
  views: [{ id: 'main', title: 'The waves and their sum', build }],
  plots: [
    {
      id: 'coeffs',
      title: 'Weights c_k',
      build(p) {
        const pk = packet(p);
        return {
          xLabel: 'k (1/A)',
          yLabel: 'c_k',
          xRange: [K0 - 2.1, K0 + 2.1],
          yRange: [0, 1.1],
          series: [],
          bars: pk.ks.map((k, j) => ({ id: 'coeffs', x: k, y: pk.cs[j]!, color: 'accent' as const })),
          describe:
            `${pk.ks.length} weights, a bell curve over k centred on ${K0} per Angstrom with spread sigma_k = ` +
            `${fmt(Number(p.spread))} per Angstrom.`,
        };
      },
    },
    {
      id: 'packet',
      title: 'The sum',
      build(p) {
        const pk = packet(p);
        const w = widthOf(pk);
        return {
          xLabel: 'x (A)',
          yLabel: 'psi',
          xRange: [-X, X],
          yRange: [-1.1, 1.1],
          series: [
            { id: 're', label: 'Re psi', points: sampleFn((x) => psiAt(pk, x)[0], -X, X, 400), color: 'pos' },
            {
              id: 'envelope',
              label: '|psi|',
              points: sampleFn((x) => envelope(pk, x), -X, X, 200),
              color: 'accent',
              dashed: true,
            },
          ],
          describe:
            pk.ks.length === 1
              ? 'One wave: Re psi oscillates with the same size everywhere and |psi| is a flat line at 1.'
              : `The sum of ${pk.ks.length} waves: Re psi (solid) under its envelope |psi| (dashed). |psi| squared spreads ` +
                `${fmt(w)} Angstrom about x = 0.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'one',
      narration:
        'One plane wave is equally large everywhere: its envelope is flat. A single wave cannot say where a particle is.',
      to: { n: 1, spread: 0.25 },
      ms: 0,
      hold: 1800,
      terms: ['wave', 'psi'],
    },
    {
      id: 'two',
      narration:
        'Add a second wave with a slightly larger k. Where the two agree they add, where they disagree they cancel: the sum swells and shrinks in beats.',
      to: { n: 2 },
      ms: 600,
      hold: 1600,
      terms: ['sum'],
    },
    {
      id: 'many',
      narration:
        'Keep adding waves with nearby k, each weighted by c_k. Away from the middle they cancel, and one lump is left: a wave packet.',
      to: { n: N_MAX },
      ms: 5200,
      ease: 'linear',
      terms: ['sum', 'c'],
    },
    {
      id: 'narrow',
      narration:
        'Spread the k values twice as wide and the packet gets twice as narrow: sigma_x times sigma_k stays 1/2, here about 2 Angstrom becoming 1.',
      to: { spread: 0.5 },
      ms: 2600,
      terms: ['c', 'width'],
    },
  ],
};
