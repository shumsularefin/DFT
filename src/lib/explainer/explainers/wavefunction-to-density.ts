// E13: from wavefunction to density (M17.5, D-177). Two electrons on a line (the soft-Coulomb model atom, solved exactly
// on a grid): |Psi(x1, x2)|^2 is a surface over the plane of both positions. Fix x1 and read along x2: that slice, added
// up, is the density at x1. Sum every slice and the surface collapses into one curve, n(x), whose area is 2. Switching
// the repulsion off squeezes the curve: the density remembers how the electrons avoid each other.
// @source S-143 (soft-Coulomb 1D model atom), S-048 (two-electron singlet; the density from the wavefunction),
// S-049 (n(r) = N integral |Psi|^2 over the other coordinates)
import { densityOf, solveTwoElectron, type TwoElectronState } from '../../physics/twoelectron1d';
import { arrows, curve, fmt, labels, surfaceLayer } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn } from '../plot';
import type { ExplainerDef } from '../types';

const L = 8; // half-width of the box, bohr
const M = 61; // interior grid points per axis
const ZS = 3; // drawn height of the tallest surface
const NS = 2.6; // drawn height of the tallest density

export interface Model {
  s: TwoElectronState;
  n: Float64Array;
  psi2Max: number;
}

const cache = new Map<string, Model>();

/** The exact two-electron ground state with the repulsion on (lambda 1) or off (lambda 0), solved once. */
export function model(repulsion: string): Model {
  const hit = cache.get(repulsion);
  if (hit) return hit;
  const s = solveTwoElectron({ L, M, lambda: repulsion === 'off' ? 0 : 1 });
  let psi2Max = 0;
  for (const v of s.psi) psi2Max = Math.max(psi2Max, v * v);
  const m = { s, n: densityOf(s.psi, s.M, s.h), psi2Max };
  cache.set(repulsion, m);
  return m;
}

/** Linear interpolation of a grid function at x (zero at the walls, which the interior grid leaves out). */
function lerp1(m: Model, f: (i: number) => number, x: number): number {
  const { x: xs, h } = m.s;
  const u = (x - xs[0]!) / h;
  const i = Math.floor(u);
  const a = (k: number) => (k < 0 || k >= m.s.M ? 0 : f(k));
  return a(i) * (1 - (u - i)) + a(i + 1) * (u - i);
}

/** |Psi(x1, x2)|^2 by bilinear interpolation. */
export function psi2(m: Model, x1: number, x2: number): number {
  const { x: xs, h, M: n } = m.s;
  const v = (x2 - xs[0]!) / h;
  const j = Math.floor(v);
  const row = (k: number) => (k < 0 || k >= n ? 0 : lerp1(m, (i) => m.s.psi[i + n * k]! ** 2, x1));
  return row(j) * (1 - (v - j)) + row(j + 1) * (v - j);
}

/** n(x) by interpolation. */
export const density = (m: Model, x: number): number => lerp1(m, (i) => m.n[i]!, x);

/** The integral of n over the line (2 for two electrons). */
export function electrons(m: Model): number {
  let s = 0;
  for (const v of m.n) s += v * m.s.h;
  return s;
}

/** The slice x1 fixed, summed over x2: 2 h sum |Psi(x1, x2_j)|^2 on the grid. Equals n at a grid point. */
export function sliceSum(m: Model, i: number): number {
  let s = 0;
  for (let j = 0; j < m.s.M; j++) s += 2 * m.s.h * m.s.psi[i + m.s.M * j]! ** 2;
  return s;
}

function build(p: Params) {
  const m = model(String(p.repulsion));
  const on = model('on');
  const sq = Number(p.squash);
  const x1 = Number(p.probe);
  const zk = (ZS / on.psi2Max) * (1 - sq);
  const nk = NS / Math.max(...on.n);
  const layers: Layer[] = [
    surfaceLayer((a, b) => zk * psi2(m, a, b), [-L, L], [-L, L], 48, 48, {
      group: 'surface',
      name: '|Psi(x1, x2)|^2',
      colormap: 'sequential',
    }),
    curve(
      sampleFn((b) => zk * psi2(m, x1, b), -L, L, 120).map(([b, z]) => [x1, b, z + 0.02] as Vec3),
      'neg',
      'slice',
      { name: 'Slice at fixed x1', tube: 0.04 },
    ),
    curve(
      sampleFn((a) => nk * sq * density(m, a), -L, L, 160).map(([a, z]) => [a, L, z] as Vec3),
      'accent',
      'density',
      { name: 'Density n(x)', tube: 0.05 },
    ),
    arrows(
      [-4, 0, 4].map((a) => [a, -L + 1, 0.15] as Vec3),
      [-4, 0, 4].map(() => [0, 2 * L - 2, 0] as Vec3),
      'muted',
      'sweep',
      { name: 'Adding up along x2', thickness: 0.02 },
    ),
    labels(
      [
        { text: 'x1 (electron 1)', at: [L + 1.2, -L, 0] },
        { text: 'x2 (electron 2)', at: [-L, L + 1.2, 0] },
        ...(sq > 0.5 ? [{ text: 'n(x)', at: [0, L + 0.6, nk * density(m, 0) + 0.4] as Vec3 }] : []),
      ],
      'labels',
    ),
  ];
  return {
    layers,
    describe:
      `Two electrons on a line, ${p.repulsion === 'off' ? 'with their repulsion switched off' : 'repelling each other'}. ` +
      `The surface is |Psi(x1, x2)|^2, drawn at ${fmt(100 * (1 - sq), 0)} percent height; the blue curve is the slice at ` +
      `x1 = ${fmt(x1)} bohr. Summed along x2, the slices give the density curve at the back wall, drawn at ` +
      `${fmt(100 * sq, 0)} percent: n(${fmt(x1)}) = ${fmt(density(m, x1), 3)} per bohr, and its area is ` +
      `${fmt(electrons(m), 3)} electrons.`,
    readouts: [
      { label: `n at x = ${fmt(x1)}`, value: `${fmt(density(m, x1), 3)} /bohr` },
      { label: 'area under n', value: fmt(electrons(m), 3) },
      { label: 'energy', value: `${fmt(m.s.energy, 3)} hartree` },
    ],
    camera: { eye: [14, -16, 12] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 1.2] as Vec3, radius: 11 },
    axes: ['x1 (bohr)', 'x2 (bohr)', '|Psi|^2'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'wavefunction-to-density',
  title: 'From a wavefunction to a density',
  summary:
    'Adding up |Psi|^2 over every position of the other electrons turns a surface over many coordinates into one curve: the density.',
  badge: 'toy-model',
  banner:
    'A model: two electrons on a line around a soft nucleus, solved exactly on a grid. Lengths in bohr.',
  sources: ['S-143', 'S-048', 'S-049'],
  params: [
    {
      kind: 'slider',
      id: 'squash',
      label: 'Add up along x2',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'probe',
      label: 'Position x1',
      min: -6,
      max: 6,
      step: 0.1,
      value: 0,
      unit: 'bohr',
      digits: 1,
      physics: true,
    },
    {
      kind: 'select',
      id: 'repulsion',
      label: 'Electron repulsion',
      options: [
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
      ],
      value: 'on',
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=n}{n(x)} = \htmlData{term=two}{2} \htmlData{term=sum}{\int dx_2}\, \htmlData{term=psi}{|\Psi(x, x_2)|^2}`,
  terms: [
    {
      id: 'n',
      label: 'n(x)',
      meaning: 'The density: how many electrons per bohr at x.',
      groups: ['density', 'n-plot'],
    },
    {
      id: 'two',
      label: '2',
      meaning: 'Either electron can be the one at x, so the count is doubled; the area under n is 2.',
      groups: ['n-plot'],
    },
    {
      id: 'sum',
      label: 'integral over x2',
      meaning: 'Adding up over every position of the other electron.',
      groups: ['sweep', 'slice'],
    },
    {
      id: 'psi',
      label: '|Psi|^2',
      meaning: 'The probability of finding electron 1 at x1 and electron 2 at x2 at the same time.',
      groups: ['surface'],
    },
  ],
  views: [{ id: 'main', title: '|Psi|^2 over both positions', build }],
  plots: [
    {
      id: 'n',
      title: 'Density',
      build(p) {
        const m = model(String(p.repulsion));
        const x1 = Number(p.probe);
        const other = model(p.repulsion === 'off' ? 'on' : 'off');
        return {
          xLabel: 'x (bohr)',
          yLabel: 'n (1/bohr)',
          xRange: [-L, L],
          yRange: [0, 1.2],
          series: [
            {
              id: 'n-plot',
              label: 'n(x)',
              points: sampleFn((a) => density(m, a), -L, L, 200),
              color: 'accent',
              fill: true,
            },
            {
              id: 'n-other',
              label: p.repulsion === 'off' ? 'with repulsion' : 'without repulsion',
              points: sampleFn((a) => density(other, a), -L, L, 200),
              color: 'muted',
              dashed: true,
            },
          ],
          markers: [{ id: 'probe', x: x1, y: density(m, x1), label: 'x1', color: 'neg' }],
          describe:
            `The density n(x) ${p.repulsion === 'off' ? 'without' : 'with'} the repulsion (filled) and ` +
            `${p.repulsion === 'off' ? 'with' : 'without'} it (dashed). At the centre n is ${fmt(density(m, 0), 2)} per bohr ` +
            `against ${fmt(density(other, 0), 2)}; the area under each curve is 2.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'surface',
      narration:
        'For two electrons on a line, |Psi|^2 is a surface: its height over (x1, x2) is how likely electron 1 is at x1 while electron 2 is at x2.',
      to: { squash: 0, probe: 0, repulsion: 'on' },
      ms: 0,
      hold: 2000,
      terms: ['psi'],
    },
    {
      id: 'slice',
      narration:
        'Fix electron 1 at x1 and read along x2, wherever the other electron may be. Adding up this slice gives the density at x1.',
      to: { probe: 2 },
      ms: 2600,
      terms: ['sum', 'psi'],
    },
    {
      id: 'collapse',
      narration:
        'Do that for every x1 and the whole surface collapses into one curve, n(x). Its area is 2: the two electrons.',
      to: { squash: 1 },
      ms: 3200,
      terms: ['sum', 'n', 'two'],
    },
    {
      id: 'repulsion',
      narration:
        'Switch the repulsion off and the electrons crowd the centre: n there rises from 0.92 to 1.06 per bohr. The density keeps a trace of how they avoid each other.',
      to: { repulsion: 'off' },
      ms: 0,
      ease: 'cut',
      hold: 2600,
      terms: ['n'],
    },
  ],
};
