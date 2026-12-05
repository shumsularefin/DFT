// E19: the reciprocal lattice and its G vectors (M17.5, D-177). The real cell's vectors a1, a2, a3, then the reciprocal
// vectors b1, b2, b3 one by one: each b stands at right angles to the other two a's, and a_i . b_j is 2 pi when i = j and
// 0 otherwise, which the dot-product table shows pair by pair. Tilting the cell tilts the b's to stay perpendicular;
// stretching it shrinks them.
// @source S-036 (Ashcroft and Mermin: b_1 = 2 pi (a_2 x a_3) / V and a_i . b_j = 2 pi delta_ij), S-050 (Kittel)
import { cellVolume, reciprocalLattice } from '../../crystal/lattice';
import type { Mat3 } from '../../crystal/types';
import { arrows, cellEdges, fmt, labels, lines } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

/** Drawn length of b per 1/Angstrom (the b's are much shorter than the a's in these units). */
export const BSCALE = 4;

/** a1 along x, a2 in the xy plane at angle gamma, a3 along z, all of length a. */
export function realCell(a: number, gammaDeg: number): Mat3 {
  const g = (gammaDeg * Math.PI) / 180;
  return [
    [a, 0, 0],
    [a * Math.cos(g), a * Math.sin(g), 0],
    [0, 0, a],
  ];
}

const dot = (u: readonly number[], v: readonly number[]) => u[0]! * v[0]! + u[1]! * v[1]! + u[2]! * v[2]!;
const len = (u: readonly number[]) => Math.sqrt(dot(u, u));

/** a_i . b_j in units of 2 pi. */
export function dots(A: Mat3, B: Mat3): number[][] {
  return [0, 1, 2].map((i) => [0, 1, 2].map((j) => dot(A[i]!, B[j]!) / (2 * Math.PI)));
}

function build(p: Params) {
  const A = realCell(Number(p.a), Number(p.gamma));
  const B = reciprocalLattice(A);
  const shown = Math.round(Number(p.show));
  const o: Vec3 = [0, 0, 0];
  const layers: Layer[] = [
    lines(cellEdges(A), 'muted', 'cell', { name: 'Real-space cell' }),
    arrows(
      [o, o, o],
      A.map((r) => [r[0], r[1], r[2]] as Vec3),
      'ink',
      'a',
      {
        name: 'Real lattice vectors a1, a2, a3',
        thickness: 0.05,
      },
    ),
  ];
  for (let j = 0; j < 3; j++)
    if (j < shown)
      layers.push(
        arrows(
          [o],
          [B[j]!.map((x) => x * BSCALE) as Vec3],
          j === 0 ? 'accent' : j === 1 ? 'pos' : 'neg',
          `b${j + 1}`,
          {
            name: `Reciprocal vector b${j + 1} (drawn ${BSCALE} times longer)`,
            thickness: 0.06,
          },
        ),
      );
  layers.push(
    labels(
      [
        ...A.map((r, i) => ({
          text: `a${i + 1}`,
          at: [r[0] * 1.08, r[1] * 1.08, r[2] * 1.08 + 0.2] as Vec3,
        })),
        ...B.slice(0, shown).map((r, j) => ({
          text: `b${j + 1}`,
          at: [r[0] * BSCALE * 1.12, r[1] * BSCALE * 1.12, r[2] * BSCALE * 1.12 + 0.25] as Vec3,
        })),
      ],
      'labels',
    ),
  );
  const V = cellVolume(A);
  return {
    layers,
    describe:
      `A cell with three edges of ${fmt(Number(p.a), 1)} Angstrom; a1 and a2 meet at ${fmt(Number(p.gamma), 0)} degrees and ` +
      `a3 stands upright. Its volume is ${fmt(V, 1)} cubic Angstrom. ` +
      (shown
        ? `${shown} reciprocal vector${shown > 1 ? 's are' : ' is'} drawn, ${BSCALE} times longer than scale: ` +
          B.slice(0, shown)
            .map((b, j) => `b${j + 1} has length ${fmt(len(b), 3)} per Angstrom`)
            .join(', ') +
          '. Each b is at right angles to the two a vectors with other numbers.'
        : 'No reciprocal vector is drawn yet.'),
    readouts: [
      { label: 'V', value: `${fmt(V, 1)} A^3` },
      { label: '|b1|', value: `${fmt(len(B[0]!), 3)} 1/A` },
      { label: 'angle a1 to a2', value: `${fmt(Number(p.gamma), 0)} degree` },
    ],
    camera: { eye: [8, -14, 9] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [2, 1.5, 2] as Vec3, radius: 9 },
    axes: ['x (A)', 'y (A)', 'z (A)'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'reciprocal-lattice',
  title: 'The reciprocal lattice',
  summary:
    'Each reciprocal vector stands at right angles to two of the real ones, so a_i . b_j is 2 pi when i = j and 0 otherwise.',
  badge: 'computed',
  sources: ['S-036', 'S-050'],
  params: [
    {
      kind: 'slider',
      id: 'a',
      label: 'Edge length a',
      min: 3,
      max: 8,
      step: 0.1,
      value: 4,
      unit: 'Angstrom',
      digits: 1,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'gamma',
      label: 'Angle between a1 and a2',
      min: 60,
      max: 90,
      step: 1,
      value: 90,
      unit: 'degree',
      digits: 0,
      physics: true,
    },
    { kind: 'step', id: 'show', label: 'Reciprocal vectors shown', min: 0, max: 3, value: 0, physics: true },
  ],
  equation: String.raw`\htmlData{term=b1}{\mathbf{b}_1} = 2\pi\,\frac{\htmlData{term=cross}{\mathbf{a}_2 \times \mathbf{a}_3}}{\htmlData{term=volume}{V}}, \qquad \htmlData{term=delta}{\mathbf{a}_i \cdot \mathbf{b}_j = 2\pi\,\delta_{ij}}`,
  terms: [
    { id: 'b1', label: 'b1', meaning: 'The first reciprocal lattice vector.', groups: ['b1'] },
    {
      id: 'cross',
      label: 'a2 cross a3',
      meaning: 'A vector at right angles to both a2 and a3: it sets the direction of b1.',
      groups: ['a'],
    },
    {
      id: 'volume',
      label: 'V',
      meaning: 'The volume of the real cell: a bigger cell gives shorter b vectors.',
      groups: ['cell'],
    },
    {
      id: 'delta',
      label: 'a_i . b_j',
      meaning: 'The dot products: 2 pi on the diagonal, 0 everywhere else.',
      groups: ['row-b1', 'row-b2', 'row-b3'],
    },
  ],
  views: [{ id: 'main', title: 'Real and reciprocal vectors', build }],
  tables: [
    {
      id: 'dots',
      title: 'a_i . b_j in units of 2 pi',
      build(p) {
        const A = realCell(Number(p.a), Number(p.gamma));
        const B = reciprocalLattice(A);
        const D = dots(A, B);
        const shown = Math.round(Number(p.show));
        return {
          columns: ['', 'a1 .', 'a2 .', 'a3 .'],
          rows: [0, 1, 2]
            .filter((j) => j < shown)
            .map((j) => ({
              cells: [
                `b${j + 1}`,
                ...[0, 1, 2].map((i) => fmt(Math.abs(D[i]![j]!) < 1e-12 ? 0 : D[i]![j]!, 2)),
              ],
              group: `row-b${j + 1}`,
            })),
          caption: shown
            ? `Dot products of the ${shown} reciprocal vector${shown > 1 ? 's' : ''} shown with a1, a2 and a3, divided by 2 pi: 1 when the numbers match, 0 otherwise.`
            : 'No reciprocal vector yet.',
        };
      },
    },
  ],
  beats: [
    {
      id: 'real',
      narration:
        'Start with the real cell: three lattice vectors a1, a2 and a3, each 4 Angstrom long, at right angles.',
      to: { a: 4, gamma: 90, show: 0 },
      ms: 0,
      hold: 1800,
      terms: ['cross'],
    },
    {
      id: 'b1',
      narration:
        'b1 points along a2 cross a3, so it stands at right angles to both. Its length is 2 pi over the volume times that area: 1.571 per Angstrom here.',
      to: { show: 1 },
      ms: 0,
      ease: 'cut',
      hold: 2400,
      terms: ['b1', 'cross', 'volume'],
    },
    {
      id: 'all',
      narration:
        'b2 and b3 follow the same rule. The table checks every pair: a_i . b_j is 2 pi when i = j and exactly 0 otherwise.',
      to: { show: 3 },
      ms: 0,
      ease: 'cut',
      hold: 2400,
      terms: ['delta'],
    },
    {
      id: 'tilt',
      narration:
        'Tilt a2 to 60 degrees. b1 must stay at right angles to a2, so it tilts the other way, and it grows to 1.814 per Angstrom; the table does not change.',
      to: { gamma: 60 },
      ms: 2600,
      terms: ['b1', 'delta'],
    },
    {
      id: 'stretch',
      narration:
        'Stretch the cell to 8 Angstrom and every b halves, to 0.907 per Angstrom: a big real cell means a small reciprocal one.',
      to: { a: 8 },
      ms: 2600,
      terms: ['volume', 'b1'],
    },
  ],
};
