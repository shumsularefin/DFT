// E2: the outer product as stacked layers (M17.4, D-177; the author's first reference). Three lists of numbers u, v, w lie
// along the x, y and z axes; T_ijk = u_i v_j w_k fills a cube of numbers one layer at a time: every layer is the same
// grid u_i v_j, scaled by one w_k. Then the same product builds the particle in a 3D box, psi = X(x) Y(y) Z(z).
// @source S-047 (separation of variables; the 3D infinite well, E = E_x + E_y + E_z), S-031 (hbar^2/2m)
import { boxEnergyEV, boxPsi } from '../../physics/box';
import { grown, seconds, smooth } from '../../figure/board';
import { numbers, quad } from '../../figure/shapes3d';
import { atoms, fmt, labels, lines } from '../../viewer3d/kit';
import type { Color, Layer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn } from '../plot';
import type { ExplainerDef } from '../types';

export const U = [1, 2, 1, -1];
export const V = [2, 1, -1, 1];
export const W = [1, -1, 2, 1];
export const BOX = 4; // box length, Angstrom
const NB = 7; // grid points per axis in box mode
const SP = 1.2; // drawn spacing of the dots

export interface Factors {
  u: number[];
  v: number[];
  w: number[];
  /** Positions of the samples along each axis (index or Angstrom). */
  xs: number[];
  mode: 'numbers' | 'box';
}

/** The three factor lists for the current mode. */
export function factors(p: Params): Factors {
  if (p.mode !== 'box') return { u: U, v: V, w: W, xs: [0, 1, 2, 3], mode: 'numbers' };
  const xs = Array.from({ length: NB }, (_, i) => (BOX * (i + 1)) / (NB + 1));
  const f = (n: number) => xs.map((x) => boxPsi(n, BOX, x));
  return { u: f(Number(p.nx)), v: f(Number(p.ny)), w: f(Number(p.nz)), xs, mode: 'box' };
}

/** T_ijk = u_i v_j w_k. */
export const outer = (u: readonly number[], v: readonly number[], w: readonly number[]): number[][][] =>
  w.map((wk) => u.map((ui) => v.map((vj) => ui * vj * wk)));

/** How many layers (k = 0, 1, ...) are filled: all of them in box mode. */
const filledLayers = (p: Params, n: number) => (p.mode === 'box' ? n : Math.round(Number(p.layers)));

function dots(values: number[], at: (i: number) => Vec3, max: number, group: string, name: string) {
  const pos: Vec3[] = [];
  const rad: number[] = [];
  const col: Color[] = [];
  values.forEach((v, i) => {
    pos.push(at(i));
    rad.push(Math.max(0.04, 0.42 * SP * Math.sqrt(Math.abs(v) / max)));
    col.push(v >= 0 ? 'orange' : 'blue');
  });
  return atoms(pos, rad, col, group, { name });
}

const COL = 1.5; // drawn spacing of the numbers in a layer
const DEEP = 1.9; // and between layers

/** Numbers mode: four sheets of numbers, one behind the other, and the three lists along their edges. */
function sheets(p: Params): Layer[] {
  const T = outer(U, V, W);
  const amount = smooth(p, 'layers');
  const done = Math.min(64, amount * 16);
  const c = 1.5 * COL;
  const at = (i: number, j: number, k: number): Vec3 => [j * COL - c, k * DEEP - 1.5 * DEEP, c - i * COL];
  // the product being written; when all are written the marker keeps visiting them
  const cur =
    done >= 63.99
      ? Math.floor(seconds(p) / 0.5) % 64
      : done > 0
        ? Math.min(63, Math.max(0, Math.ceil(done) - 1))
        : -1;
  const [ck, ci, cj] = [Math.floor(cur / 16), Math.floor((cur % 16) / 4), cur % 4];
  const layers: Layer[] = [];
  for (let k = 0; k < 4; k++) {
    const show = grown(amount, k - 0.02);
    if (amount <= k) continue;
    const y = k * DEEP - 1.5 * DEEP;
    const h = c + 0.75;
    layers.push(
      quad([-h, y, -h], [h, y, -h], [h, y, h], [-h, y, h], 'paper', 'cube', {
        name: 'T_ijk',
        opacity: 0.62 * show,
        outline: true,
      }),
    );
    const items = [];
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const m = k * 16 + i * 4 + j;
        if (m >= done) continue;
        const v = T[k]![i]![j]!;
        items.push({
          text: String(v).replace('-', '−'),
          at: at(i, j, k),
          size: 17,
          color: (m === cur ? 'ink' : v < 0 ? 'blue' : 'ink') as Color,
        });
      }
    layers.push(numbers(items, 'cube'));
  }
  if (cur >= 0) {
    const q = at(ci, cj, ck);
    layers.push(atoms([[q[0], q[1] + 0.03, q[2]]], 0.48, 'orange', 'cube'));
  }
  const y0 = -1.5 * DEEP;
  const list = (vals: number[], pos: (n: number) => Vec3, color: Color, hot: number, group: string) =>
    layers.push(
      labels(
        vals.map((v, n) => ({
          text: n === hot ? `*${String(v).replace('-', '−')}*` : String(v).replace('-', '−'),
          at: pos(n),
          color: n === hot ? ('crimson' as Color) : color,
          size: n === hot ? 21 : 17,
        })),
        group,
      ),
    );
  list(U, (n) => [-c - 1.55, y0, c - n * COL], 'blue', ci, 'u');
  list(V, (n) => [n * COL - c, y0, -c - 1.35], 'green', cur < 0 ? -1 : cj, 'v');
  list(W, (n) => [c + 1.15, n * DEEP - 1.5 * DEEP, -c - 0.95], 'orange', ck, 'w');
  layers.push(
    labels([{ text: '$u$', at: [-c - 2.6, y0, 0], color: 'blue', size: 21 }], 'u'),
    labels([{ text: '$v$', at: [0, y0, -c - 2.25], color: 'green', size: 21 }], 'v'),
    labels([{ text: '$w$', at: [c + 2.1, 0, -c - 1.1], color: 'orange', size: 21 }], 'w'),
  );
  return layers;
}

function build(p: Params) {
  const f = factors(p);
  const n = f.u.length;
  const T = outer(f.u, f.v, f.w);
  const filled = filledLayers(p, n);
  const c = ((n - 1) * SP) / 2;
  const at = (i: number, j: number, k: number): Vec3 => [i * SP - c, j * SP - c, k * SP - c];
  const off = c + 1.6 * SP;
  const max1 = Math.max(...f.u.map(Math.abs), ...f.v.map(Math.abs), ...f.w.map(Math.abs));
  const maxT = Math.max(...T.flat(2).map(Math.abs));
  const cube: number[] = [];
  const cubeAt: Vec3[] = [];
  for (let k = 0; k < filled; k++)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        cube.push(T[k]![i]![j]!);
        cubeAt.push(at(i, j, k));
      }
  const layers: Layer[] =
    f.mode === 'numbers'
      ? sheets(p)
      : [
          dots(f.u, (i) => [i * SP - c, -off, -off], max1, 'u', 'u along x'),
          dots(f.v, (j) => [-off, j * SP - c, -off], max1, 'v', 'v along y'),
          dots(f.w, (k) => [-off, -off, k * SP - c], max1, 'w', 'w along z'),
          lines(
            [
              [
                [-c, -off, -off],
                [c, -off, -off],
              ],
              [
                [-off, -c, -off],
                [-off, c, -off],
              ],
              [
                [-off, -off, -c],
                [-off, -off, c],
              ],
            ],
            'muted',
            'guides',
            { name: 'Axes of the three lists' },
          ),
        ];
  if (f.mode === 'box')
    layers.push(
      dots(cube, (q) => cubeAt[q]!, maxT, 'cube', 'psi on the grid'),
      labels([{ text: '$X(x)$', at: [c + SP, -off, -off], color: 'blue', size: 17 }], 'u'),
      labels([{ text: '$Y(y)$', at: [-off, c + SP, -off], color: 'green', size: 17 }], 'v'),
      labels([{ text: '$Z(z)$', at: [-off, -off, c + SP], color: 'orange', size: 17 }], 'w'),
    );
  const eTot =
    f.mode === 'box'
      ? boxEnergyEV(Number(p.nx), BOX) + boxEnergyEV(Number(p.ny), BOX) + boxEnergyEV(Number(p.nz), BOX)
      : 0;
  const top = filled > 0 ? T[filled - 1]! : null;
  return {
    layers,
    describe:
      f.mode === 'numbers'
        ? `Three lists of four numbers: u = (${U.join(', ')}) down the side, v = (${V.join(', ')}) along the bottom and ` +
          `w = (${W.join(', ')}) from front to back. ${filled} of 4 layers of the cube ` +
          `T_ijk = u_i v_j w_k are filled` +
          (top ? `; the last one is the grid u_i v_j times w_${filled} = ${W[filled - 1]}.` : '.')
        : `The particle in a box of side ${BOX} Angstrom on a ${NB} by ${NB} by ${NB} grid. Along each axis the dots are a 1D ` +
          `box wave, X with n = ${p.nx}, Y with n = ${p.ny}, Z with n = ${p.nz}; the cube holds their product psi = X Y Z. ` +
          `Its energy is the sum of the three, ${fmt(eTot)} eV.`,
    readouts:
      f.mode === 'numbers'
        ? [
            { label: 'layers filled', value: `${filled} of 4` },
            { label: 'T_111 = u_1 v_1 w_1', value: String(U[0]! * V[0]! * W[0]!) },
          ]
        : [
            { label: '(n_x, n_y, n_z)', value: `(${p.nx}, ${p.ny}, ${p.nz})` },
            { label: 'E = E_x + E_y + E_z', value: `${fmt(eTot)} eV` },
          ],
    camera: { eye: (f.mode === 'box' ? [11, -15, 10] : [5, -11, 4.2]) as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [-0.6, -0.6, -0.6] as Vec3, radius: 7.5 },
    axes: ['i (x)', 'j (y)', 'k (z)'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'outer-product',
  title: 'Outer product: a cube from three lists',
  summary:
    'Multiplying three lists every way at once fills a cube layer by layer; the same product builds a wavefunction in a 3D box.',
  badge: 'computed',
  sources: ['S-047', 'S-031'],
  params: [
    {
      kind: 'select',
      id: 'mode',
      label: 'What the lists are',
      value: 'numbers',
      options: [
        { value: 'numbers', label: 'Plain numbers' },
        { value: 'box', label: 'Box wavefunctions' },
      ],
      physics: true,
    },
    { kind: 'step', id: 'layers', label: 'Layers filled', min: 0, max: 4, value: 0, physics: true },
    { kind: 'step', id: 'nx', label: 'n_x', min: 1, max: 3, value: 1, physics: true },
    { kind: 'step', id: 'ny', label: 'n_y', min: 1, max: 3, value: 1, physics: true },
    { kind: 'step', id: 'nz', label: 'n_z', min: 1, max: 3, value: 1, physics: true },
  ],
  equation: String.raw`\htmlData{term=tensor}{T_{ijk}} = \htmlData{term=u}{u_i}\,\htmlData{term=v}{v_j}\,\htmlData{term=w}{w_k}, \qquad \htmlData{term=psi}{\psi(x,y,z)} = X(x)\,Y(y)\,Z(z)`,
  terms: [
    {
      id: 'tensor',
      color: 'rust',
      label: 'T_ijk',
      meaning: 'The cube of numbers: one product for every i, j and k.',
      groups: ['cube'],
    },
    {
      id: 'u',
      color: 'blue',
      label: 'u_i',
      meaning: 'The first list, running down (X(x) for the box, along x).',
      groups: ['u'],
    },
    {
      id: 'v',
      color: 'green',
      label: 'v_j',
      meaning: 'The second list, running across (Y(y) for the box, along y).',
      groups: ['v'],
    },
    {
      id: 'w',
      color: 'orange',
      label: 'w_k',
      meaning:
        'The third list, running back (Z(z) for the box, along z): each of its numbers scales one layer.',
      groups: ['w'],
    },
    {
      id: 'psi',
      color: 'rust',
      label: 'psi(x, y, z)',
      meaning: 'A 3D wavefunction made the same way: the product of three 1D waves.',
      groups: ['cube'],
    },
  ],
  views: [{ id: 'main', title: 'Three lists and their product', build }],
  plots: [
    {
      id: 'factors',
      title: 'The three lists',
      build(p) {
        const f = factors(p);
        if (f.mode === 'numbers') {
          const pts = (a: number[]) => a.map((y, i): [number, number] => [i + 1, y]);
          return {
            xLabel: 'index',
            yLabel: 'value',
            xRange: [0.5, 4.5],
            xTicks: [1, 2, 3, 4].map((n): [number, string] => [n, String(n)]),
            yRange: [-2.3, 2.3],
            series: [
              { id: 'u', label: 'u', points: pts(U), color: 'blue' },
              { id: 'v', label: 'v', points: pts(V), color: 'green', dashed: true },
              { id: 'w', label: 'w', points: pts(W), color: 'orange' },
            ],
            describe: `u = (${U.join(', ')}), v = (${V.join(', ')}), w = (${W.join(', ')}), drawn against their index.`,
          };
        }
        const wave = (n: number) => sampleFn((x) => boxPsi(n, BOX, x), 0, BOX, 160);
        return {
          xLabel: 'position (Å)',
          yLabel: 'psi',
          xRange: [0, BOX],
          yRange: [-0.8, 0.8],
          series: [
            { id: 'u', label: 'X(x)', points: wave(Number(p.nx)), color: 'blue' },
            { id: 'v', label: 'Y(y)', points: wave(Number(p.ny)), color: 'green', dashed: true },
            { id: 'w', label: 'Z(z)', points: wave(Number(p.nz)), color: 'orange' },
          ],
          describe:
            `The three 1D box waves on [0, ${BOX}] Angstrom: X with n = ${p.nx} (solid), Y with n = ${p.ny} (dashed) and ` +
            `Z with n = ${p.nz}. A wave with n = 2 changes sign once in the middle.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'lists',
      narration:
        'Three lists of four numbers: u runs down the side, v along the bottom, w from front to back. The space between them is still empty.',
      to: { mode: 'numbers', layers: 0, nx: 1, ny: 1, nz: 1 },
      ms: 0,
      hold: 2000,
      terms: ['u', 'v', 'w'],
    },
    {
      id: 'first',
      narration:
        'Multiply every u_i by every v_j, then by the first w. That fills one layer of the cube: a grid of 16 products.',
      to: { layers: 1 },
      ms: 5200,
      ease: 'linear',
      hold: 1400,
      terms: ['tensor', 'u', 'v'],
    },
    {
      id: 'stack',
      narration:
        'Each next number of w scales the same grid into the next layer. A negative w flips every sign in its layer. Four layers make 64 numbers from only 12.',
      to: { layers: 4 },
      ms: 7200,
      ease: 'linear',
      hold: 2600,
      terms: ['tensor', 'w'],
    },
    {
      id: 'box',
      narration:
        'Now let the lists be the lowest 1D box waves. Their outer product is the 3D box wavefunction psi = X Y Z: largest in the middle, zero at every wall.',
      to: { mode: 'box' },
      ms: 600,
      hold: 3600,
      terms: ['psi'],
    },
    {
      id: 'excite',
      narration:
        'Put the y wave in its second state. Every layer splits into a positive and a negative half with a nodal plane between, and the energy rises from 7.05 to 14.10 eV, as E is E_x + E_y + E_z.',
      to: { ny: 2 },
      ms: 600,
      hold: 3600,
      terms: ['v', 'psi'],
    },
  ],
};
