// E1: a list, a grid, a cube (M17.4, D-177; the author's first reference). A column of numbers (one index) is copied
// sideways into a grid (two indices), and grids are stacked into a cube (three indices). Then each shape is named where
// DFT uses it: the plane-wave coefficients of an orbital, the Hamiltonian matrix, the density on the FFT grid. The
// numbers are made up to show the shapes, so the badge says illustrative.
// @source S-049 (Martin: plane-wave coefficients, the Hamiltonian matrix in a basis, the density on a real-space grid)
import { seconds } from '../../figure/board';
import { atoms, labels } from '../../viewer3d/kit';
import type { Color, Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const N = 4;
const SP = 1.5;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Rank of the shape built so far: 1 list, 2 grid, 3 cube (0 while the first dot is still coming). */
export const rankOf = (b: number): number => (b <= 0 ? 0 : Math.min(3, Math.ceil(b - 1e-9)));

/** How many numbers the shape holds at build stage b. */
export function countAt(b: number): number {
  const i = Math.max(0, Math.min(N, Math.ceil(clamp01(b) * N - 1e-9)));
  return b <= 1 ? i : b <= 2 ? N * N : N * N * N;
}

/** Illustrative values for each place in DFT: decaying coefficients, a diagonal-heavy matrix, a smooth density bump. */
export function value(use: string, i: number, j: number, k: number): number {
  if (use !== 'dft') return 1;
  if (j === 0 && k === 0) return Math.exp(-0.7 * i); // c_G: falls with |G|
  if (k === 0) return i === j ? 1 : 0.35 / (1 + Math.abs(i - j)); // H_GG': largest on the diagonal
  const d = Math.hypot(i - 1.5, j - 1.5, k - 1.5);
  return Math.exp(-0.45 * d * d); // n(r): a bump in the middle of the cell
}

function build(p: Params) {
  const b = Number(p.b);
  const use = String(p.use);
  const ys = clamp01(b - 1);
  const zs = clamp01(b - 2);
  const groups: Record<'vector' | 'matrix' | 'cube', { pos: Vec3[]; rad: number[]; col: Color[] }> = {
    vector: { pos: [], rad: [], col: [] },
    matrix: { pos: [], rad: [], col: [] },
    cube: { pos: [], rad: [], col: [] },
  };
  const c = ((N - 1) * SP) / 2;
  const r = rankOf(b);
  const n = countAt(b);
  // while a finished shape is held, one entry at a time is picked out by its indices
  const whole = use !== 'dft' && b === r && r > 0;
  const tick = Math.floor(seconds(p) / 0.55);
  const pick = whole
    ? [tick % N, r > 1 ? (tick * 3 + 1) % N : 0, r > 2 ? (tick * 2 + (tick >> 2)) % N : 0]
    : null;
  for (let k = 0; k < N; k++)
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        if (k > 0 && b <= 2) continue;
        if (j > 0 && b <= 1) continue;
        if (j === 0 && k === 0 && b <= i / N) continue;
        const g = k > 0 ? 'cube' : j > 0 ? 'matrix' : 'vector';
        const v = value(use, i, j, k);
        groups[g].pos.push([j * SP * ys - c * ys, k * SP * zs - c * zs, c - i * SP]);
        const hot = pick !== null && pick[0] === i && pick[1] === j && pick[2] === k;
        groups[g].rad.push(hot ? 0.5 : (use === 'dft' ? 0.1 : 0.16) + (0.34 - 0.1 * zs) * Math.sqrt(v));
        groups[g].col.push(hot ? 'crimson' : g === 'vector' ? 'rust' : g === 'matrix' ? 'amber' : 'teal');
      }
  const names = {
    vector: use === 'dft' ? 'Plane-wave coefficients c_G' : 'List v_i',
    matrix: use === 'dft' ? 'Hamiltonian H_GG' + "'" : 'Grid M_ij',
    cube: use === 'dft' ? 'Density n(r) on the FFT grid' : 'Cube T_ijk',
  };
  const layers: Layer[] = [];
  for (const g of ['vector', 'matrix', 'cube'] as const)
    if (groups[g].pos.length)
      layers.push(atoms(groups[g].pos, groups[g].rad, groups[g].col, g, { name: names[g] }));
  if (pick) {
    const [i, j, k] = pick as [number, number, number];
    const at: Vec3 = [j * SP * ys - c * ys, k * SP * zs - c * zs, c - i * SP];
    layers.push(
      labels(
        [
          {
            text: `$${'vMT'[r - 1]}_{${[i, j, k]
              .slice(0, r)
              .map((x) => x + 1)
              .join('')}}$`,
            at: [at[0], at[1], at[2] + 0.85],
            color: 'crimson',
            size: 19,
          },
        ],
        'picked',
      ),
    );
  }
  layers.push(
    labels(
      [
        ...(r >= 1
          ? [{ text: '$i$', at: [-c * ys - 0.95, -c * zs, 0] as Vec3, color: 'rust' as Color, size: 19 }]
          : []),
        ...(r >= 2
          ? [{ text: '$j$', at: [0, -c * zs, -c - 0.95] as Vec3, color: 'amber' as Color, size: 19 }]
          : []),
        ...(r >= 3
          ? [{ text: '$k$', at: [c + 0.95, 0, -c - 0.5] as Vec3, color: 'teal' as Color, size: 19 }]
          : []),
        ...(use === 'dft' && r === 3
          ? [
              { text: '$c_G$: orbital', at: [-c - 0.6, -c, c + 1] as Vec3, color: 'rust' as Color },
              { text: "$H_{GG'}$", at: [c * 0.4, -c, -c - 1.7] as Vec3, color: 'amber' as Color },
              { text: '$n(r)$: density', at: [c + 0.8, c, c + 0.9] as Vec3, color: 'teal' as Color },
            ]
          : []),
      ],
      'labels',
    ),
  );
  const shape = r <= 1 ? 'a list (a vector)' : r === 2 ? 'a grid (a matrix)' : 'a cube (a 3-tensor)';
  return {
    layers,
    describe:
      `${n} numbers arranged as ${shape}. Red balls are the first column (index i), yellow the rest of the grid (index j), ` +
      `green the layers behind (index k). ` +
      (use === 'dft'
        ? 'Ball size is an illustrative value: the column falls off like plane-wave coefficients, the grid is largest on ' +
          'its diagonal like a Hamiltonian, and the cube peaks in the middle like a density.'
        : 'Every ball is one number, picked out by its indices; one at a time is named.'),
    readouts: [
      { label: 'indices', value: String(r) },
      { label: 'numbers', value: `${n} = ${N}^${Math.max(1, r)}` },
    ],
    camera: { eye: [8, -14, 6] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 5.4 },
  };
}

export const explainer: ExplainerDef = {
  id: 'list-grid-cube',
  title: 'A list, a grid, a cube',
  summary:
    'One index gives a list, two give a grid, three give a cube; DFT stores its orbitals, Hamiltonian and density in these shapes.',
  badge: 'illustrative',
  sources: ['S-049'],
  params: [
    {
      kind: 'slider',
      id: 'b',
      label: 'Shape',
      min: 0,
      max: 3,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
    {
      kind: 'select',
      id: 'use',
      label: 'Numbers',
      value: 'plain',
      options: [
        { value: 'plain', label: 'Any numbers' },
        { value: 'dft', label: 'Where DFT uses them' },
      ],
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=v}{v_i} \;\to\; \htmlData{term=m}{M_{ij}} \;\to\; \htmlData{term=t}{T_{ijk}}, \qquad \htmlData{term=n}{N^1,\ N^2,\ N^3}\ \text{numbers}`,
  terms: [
    {
      id: 'v',
      color: 'rust',
      label: 'v_i',
      meaning:
        'A vector: one index picks one number from a list. In DFT, the plane-wave coefficients of one orbital.',
      groups: ['vector'],
    },
    {
      id: 'm',
      color: 'amber',
      label: 'M_ij',
      meaning:
        'A matrix: two indices pick a number from a grid. In DFT, the Hamiltonian in the plane-wave basis.',
      groups: ['vector', 'matrix'],
    },
    {
      id: 't',
      color: 'teal',
      label: 'T_ijk',
      meaning: 'A 3-tensor: three indices pick a number from a cube. In DFT, the density on the FFT grid.',
      groups: ['vector', 'matrix', 'cube'],
    },
    {
      id: 'n',
      label: '$N, N^2, N^3$',
      meaning: 'How many numbers each shape holds: every extra index multiplies the count by N.',
      groups: ['count'],
    },
  ],
  views: [{ id: 'main', title: 'Numbers with one, two and three indices', build }],
  plots: [
    {
      id: 'count',
      title: 'How many numbers',
      build(p) {
        const b = Number(p.b);
        const r = rankOf(b);
        return {
          xLabel: 'number of indices',
          yLabel: 'numbers',
          xRange: [0.4, 3.6],
          yRange: [0, 74],
          xTicks: [1, 2, 3].map((q): [number, string] => [q, String(q)]),
          series: [],
          bars: [1, 2, 3].map((q) => ({
            id: 'count',
            x: q,
            y: N ** q * clamp01(b - q + 1),
            color: (['rust', 'amber', 'teal'] as const)[q - 1]!,
            label: String(N ** q),
          })),
          describe: `With ${N} values per index: ${N} numbers in a list, ${N * N} in a grid, ${N ** 3} in a cube. ${
            r ? `Built so far: ${r} ${r === 1 ? 'index' : 'indices'}.` : 'Nothing built yet.'
          }`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'list',
      narration:
        'A vector is a list: one index i picks one number. Here are four numbers in a column, v_1 to v_4.',
      to: { b: 1, use: 'plain' },
      ms: 1600,
      hold: 2400,
      terms: ['v'],
    },
    {
      id: 'grid',
      narration:
        'Copy the column sideways four times and you have a matrix: two indices, row i and column j, pick one of 16 numbers.',
      to: { b: 2 },
      ms: 2000,
      hold: 2600,
      terms: ['m', 'n'],
    },
    {
      id: 'cube',
      narration:
        'Stack four grids and you have a cube: a 3-tensor with three indices i, j and k, holding 64 numbers. Each extra index multiplies the count by four.',
      to: { b: 3 },
      ms: 2200,
      hold: 2600,
      terms: ['t', 'n'],
    },
    {
      id: 'dft',
      narration:
        'DFT uses all three. The plane-wave coefficients of one orbital are a list, the Hamiltonian in that basis is a matrix, and the density on the FFT grid is a cube. These sizes are illustrative.',
      to: { use: 'dft' },
      ms: 500,
      hold: 4200,
      terms: ['v', 'm', 't'],
    },
  ],
};
