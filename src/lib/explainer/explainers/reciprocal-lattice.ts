// E19: the reciprocal lattice and its G vectors (M17.5, D-177). The real cell's vectors a1, a2, a3, then the reciprocal
// vectors b1, b2, b3 one by one: each b stands at right angles to the other two a's, and a_i . b_j is 2 pi when i = j and
// 0 otherwise, which the dot-product table shows pair by pair. Tilting the cell tilts the b's to stay perpendicular;
// stretching it shrinks them.
// The two cells are drawn side by side, each corner on: a face of the real cell and the b that stands upright on it share
// one tone.
// @source S-036 (Ashcroft and Mermin: b_1 = 2 pi (a_2 x a_3) / V and a_i . b_j = 2 pi delta_ij), S-050 (Kittel)
import { cellVolume, reciprocalLattice } from '../../crystal/lattice';
import type { Mat3 } from '../../crystal/types';
import { grown, seconds, smooth } from '../../figure/board';
import { drawMatrix, text } from '../../figure/plot2d';
import { solidCell } from '../../figure/shapes3d';
import { arrows, fmt, labels } from '../../viewer3d/kit';
import type { Color, Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

/** Drawn length of b per 1/Angstrom (the b's are much shorter than the a's in these units). */
export const BSCALE = 2.5;
/** Tone of b_j, and of the face of the real cell it stands on (the one spanned by the other two a's). */
const TONES: [Color, Color, Color] = ['rust', 'blue', 'amber'];
/** Page-right for the camera below, and how far each cell sits from the middle. */
const RIGHT: Vec3 = [0.664, -0.747, 0];
const APART = 5;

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

/** Corner of a cell whose middle sits `side` of the picture's centre. */
const corner = (M: Mat3, side: number): Vec3 =>
  [0, 1, 2].map((k) => side * APART * RIGHT[k]! - (M[0]![k]! + M[1]![k]! + M[2]![k]!) / 2) as Vec3;

/** A little towards the reader, so an arrow along an edge is never half hidden by the cell. */
const near = (o: Vec3, k = 1): Vec3 => [o[0] - 0.22 * k, o[1] - 0.2 * k, o[2] + 0.16 * k];

/** A name just past the tip of an edge vector. */
const tip = (o: Vec3, v: readonly number[], past: number): Vec3 => {
  const l = len(v) || 1;
  return o.map((x, k) => x + v[k]! * (1 + past / l)) as Vec3;
};

function build(p: Params) {
  const A = realCell(Number(p.a), Number(p.gamma));
  const B = reciprocalLattice(A);
  const shown = Math.round(Number(p.show));
  const raw = smooth(p, 'show');
  const rows = A.map((r) => [r[0], r[1], r[2]] as Vec3);
  const oa = corner(A, -1);
  const drawn = B.map((r) => r.map((x) => x * BSCALE)) as number[][] as unknown as Mat3;
  const ob = corner(drawn, 1);
  const layers: Layer[] = [
    ...solidCell(rows, oa, TONES, 'cell', { name: 'Real-space cell' }),
    arrows(
      [0, 1, 2].map(() => near(oa, 1 + (Number(p.a) - 4) / 2)),
      rows,
      'ink',
      'a',
      {
        name: 'Real lattice vectors a1, a2, a3',
        px: 4,
      },
    ),
    labels(
      rows.map((r, i) => ({ text: `$*a*_${i + 1}$`, at: tip(oa, r, 0.75), size: 18 })),
      'a',
    ),
    labels([{ text: 'real cell', at: [oa[0], oa[1], oa[2] - 1.1], size: 14 }], 'cell'),
  ];
  const whole = grown(raw, 2);
  if (whole > 0)
    layers.push(
      ...solidCell(
        drawn.map((r) => [r[0], r[1], r[2]] as Vec3),
        ob,
        ['purple', 'purple', 'purple'],
        'bcell',
        { name: 'Reciprocal cell', opacity: 0.2 * whole },
      ),
    );
  for (let j = 0; j < 3; j++) {
    const g = grown(raw, j);
    if (g <= 0) continue;
    const v = drawn[j]!.map((x) => x * g) as Vec3;
    layers.push(
      arrows([near(ob)], [v], TONES[j]!, `b${j + 1}`, {
        name: `Reciprocal vector b${j + 1} (1 per Å drawn as ${BSCALE} Å)`,
        px: 5,
      }),
      labels([{ text: `$*b*_${j + 1}$`, at: tip(ob, v, 0.75), color: TONES[j]!, size: 18 }], `b${j + 1}`),
    );
  }
  if (raw > 0)
    layers.push(
      labels(
        [
          {
            text: whole > 0 ? 'reciprocal cell' : 'reciprocal space',
            at: [ob[0], ob[1], ob[2] - 1.1],
            color: 'purple',
            size: 14,
          },
          {
            text: `1 per Å drawn as ${BSCALE} Å`,
            at: [ob[0], ob[1], ob[2] - 1.95],
            color: 'purple',
            size: 13,
          },
        ],
        'b1',
      ),
    );
  const V = cellVolume(A);
  return {
    layers,
    describe:
      `On the left a solid real cell with three edges of ${fmt(Number(p.a), 1)} Å; a1 and a2 meet at ${fmt(Number(p.gamma), 0)} degrees and ` +
      `a3 stands upright. Its volume is ${fmt(V, 1)} cubic Å. ` +
      (shown
        ? `On the right ${shown} reciprocal vector${shown > 1 ? 's' : ''}, with 1 per Å drawn as ${BSCALE} Å: ` +
          B.slice(0, shown)
            .map((b, j) => `b${j + 1} has length ${fmt(len(b), 3)} per Å`)
            .join(', ') +
          '. Each b is at right angles to the two a vectors with other numbers, and has the tone of the face they span.'
        : 'No reciprocal vector is drawn yet.'),
    readouts: [
      { label: 'V', value: `${fmt(V, 1)} Å^3` },
      { label: '|b1|', value: `${fmt(len(B[0]!), 3)} 1/Å` },
      { label: 'angle a1 to a2', value: `${fmt(Number(p.gamma), 0)} degree` },
    ],
    camera: { eye: [-9, -8, 6.5] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 10 },
    axes: ['x (Å)', 'y (Å)', 'z (Å)'] as [string, string, string],
  };
}

/** The nine dot products a_i . b_j; the pair being read is lit and spelled out under the table. */
function table(p: Params, { W, H }: { W: number; H: number }) {
  const A = realCell(Number(p.a), Number(p.gamma));
  const D = dots(A, reciprocalLattice(A));
  const shown = Math.round(Number(p.show));
  const raw = smooth(p, 'show');
  const s = Math.min(W / 440, H / 210);
  const cell: [number, number] = [62 * s, 34 * s];
  const x = W / 2 + 24 * s;
  const y = H * 0.44;
  const val = (i: number, j: number) => (Math.abs(D[i]![j]!) < 1e-12 ? 0 : D[i]![j]!);
  // the product itself, 2 pi times the entry
  const entry = (v: number) => (Math.abs(v - 1) < 1e-9 ? '2π' : v === 0 ? '0' : `${fmt(v, 2)}·2π`);
  const n = Math.floor(seconds(p) / 1.1) % Math.max(1, 3 * shown);
  const hot: [number, number] = [n % 3, Math.floor(n / 3)];
  const same = hot[0] === hot[1];
  return {
    prims: [
      ...drawMatrix({
        x,
        y,
        cell,
        size: 17 * s,
        // rows b_j, columns a_i
        cells: [0, 1, 2].map((j) => [0, 1, 2].map((i) => (j < shown ? entry(val(i, j)) : ''))),
        tint: (j, i) =>
          j >= shown
            ? undefined
            : i === hot[0] && j === hot[1]
              ? { fill: TONES[j]!, op: 0.55 }
              : i === j
                ? { fill: TONES[j]!, op: 0.2 }
                : undefined,
        ink: (j) => ({ g: `row-b${j + 1}`, op: grown(raw, j) }),
      }),
      ...[0, 1, 2].map((i) =>
        text(`$*a*_${i + 1}$`, x + (i - 1) * cell[0], y - 1.5 * cell[1] - 11 * s, 17 * s, {
          anchor: 'middle',
        }),
      ),
      ...[0, 1, 2].map((j) =>
        text(`$*b*_${j + 1}$`, x - 1.5 * cell[0] - 28 * s, y + (j - 1) * cell[1] + 6 * s, 17 * s, {
          anchor: 'middle',
          fill: j < shown ? TONES[j]! : 'muted',
          g: `row-b${j + 1}`,
        }),
      ),
      text(
        shown
          ? `$*a*_${hot[0] + 1}$ · $*b*_${hot[1] + 1}$ = ${same ? '2π' : '0, a right angle'}`
          : 'no $*b*$ yet',
        W / 2,
        H - 16 * s,
        16 * s,
        { anchor: 'middle', ...(shown ? { fill: TONES[hot[1]]! } : {}) },
      ),
    ],
    describe: shown
      ? `Dot products of the ${shown} reciprocal vector${shown > 1 ? 's' : ''} shown with a1, a2 and a3: 2 pi when the numbers match, 0 otherwise.`
      : 'The table of dot products is still empty: no reciprocal vector yet.',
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
      unit: 'Å',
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
    {
      id: 'b1',
      color: 'rust',
      label: '$*b*_1$',
      meaning: 'The first reciprocal lattice vector.',
      groups: ['b1'],
    },
    {
      id: 'cross',
      color: 'ink',
      label: '$*a*_2 × *a*_3$',
      meaning: 'A vector at right angles to both a2 and a3: it sets the direction of b1.',
      groups: ['a'],
    },
    {
      id: 'volume',
      color: 'amber',
      label: '$V$',
      meaning: 'The volume of the real cell: a bigger cell gives shorter b vectors.',
      groups: ['cell'],
    },
    {
      id: 'delta',
      color: 'purple',
      label: '$*a*_i · *b*_j$',
      meaning: 'The dot products: 2 pi on the diagonal, 0 everywhere else.',
      groups: ['row-b1', 'row-b2', 'row-b3', 'bcell'],
    },
  ],
  views: [{ id: 'main', title: 'Real cell and reciprocal cell', build }],
  art: [{ id: 'dots', title: 'The products a_i · b_j', build: table }],
  beats: [
    {
      id: 'real',
      narration:
        'Start with the real cell: three lattice vectors a1, a2 and a3, each 4 Å long, at right angles.',
      to: { a: 4, gamma: 90, show: 0 },
      ms: 0,
      hold: 2800,
      terms: ['cross'],
    },
    {
      id: 'b1',
      narration:
        'b1 points along a2 cross a3, so it stands upright on the face they span, drawn in the same tone. Its length is 2 pi over the volume times the area of that face: 1.571 per Å here.',
      to: { show: 1 },
      ms: 1600,
      hold: 3600,
      terms: ['b1', 'cross', 'volume'],
    },
    {
      id: 'all',
      narration:
        'b2 and b3 follow the same rule, and the three of them span the reciprocal cell. The table checks every pair: a_i · b_j is 2 pi when i = j and exactly 0 otherwise.',
      to: { show: 3 },
      ms: 2600,
      hold: 5200,
      terms: ['delta'],
    },
    {
      id: 'tilt',
      narration:
        'Tilt a2 to 60 degrees. b1 must stay at right angles to a2, so it tilts the other way, and it grows to 1.814 per Å; the table does not change.',
      to: { gamma: 60 },
      ms: 3400,
      hold: 3000,
      terms: ['b1', 'delta'],
    },
    {
      id: 'stretch',
      narration:
        'Stretch the cell to 8 Å and every b halves, to 0.907 per Å: a big real cell means a small reciprocal one.',
      to: { a: 8 },
      ms: 3400,
      hold: 3400,
      terms: ['volume', 'b1'],
    },
  ],
};
