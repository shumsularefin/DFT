// E6: eigenvectors, the directions a matrix only stretches (M17.6, D-177). A symmetric 3 x 3 matrix acts on a fan of
// arrows: almost every arrow turns as well as stretches, but along three special directions it only stretches, by its
// eigenvalue. Then the same picture with a Hamiltonian: three atoms in a row with hopping between neighbours, whose
// eigenvectors are the orbitals and whose eigenvalues are their energies, H psi = E psi.
// @source S-198 (Golub and Van Loan: the symmetric eigenvalue problem), S-068 (Numerical Recipes: Jacobi rotations, the
// library solver), S-048 (Szabo and Ostlund: the matrix eigenvalue problem H c = E c)
import { matVec, symmetricEigen3 } from '../../physics/tensor3';
import { seconds } from '../../figure/board';
import { drawMatrix, text } from '../../figure/plot2d';
import { arrows, fmt, labels, lines, sphereLayer } from '../../viewer3d/kit';
import type { Color, Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const MATRICES: Record<string, number[][]> = {
  stretch: [
    [3, 1, 0],
    [1, 3, 0],
    [0, 0, 1],
  ],
  chain: [
    [0, -1, 0],
    [-1, 0, -1],
    [0, -1, 0],
  ],
};

/** A fan of unit directions: the 6 axes, 12 edge diagonals and 8 cube diagonals, normalised. */
export const FAN: Vec3[] = (() => {
  const out: Vec3[] = [];
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1])
      for (const z of [-1, 0, 1]) {
        if (!x && !y && !z) continue;
        const l = Math.hypot(x, y, z);
        out.push([x / l, y / l, z / l]);
      }
  return out;
})();

/** One tone per eigenvector, shared by its arrow, its label and its column in the equation panel. */
const EIGEN_TONES: readonly [Color, Color, Color] = ['blue', 'amber', 'crimson'];

const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;

/** Angle in degrees between v and M v (0 for an eigenvector with a positive eigenvalue, 180 for a negative one). */
export function turn(M: number[][], v: readonly number[]): number {
  const w = matVec(M, v);
  const c = dot(v, w) / (Math.hypot(...(v as [number, number, number])) * Math.hypot(...w) || 1);
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
}

export const eigen = (key: string) => symmetricEigen3(MATRICES[key] ?? MATRICES.stretch!);

function build(p: Params) {
  const key = String(p.matrix);
  const M = MATRICES[key]!;
  const t = Number(p.apply);
  const { values, axes } = eigen(key);
  const showEigen = p.eigen === true || p.eigen === 'true';
  const S = key === 'chain' ? 2 : 1.2;
  const morph = (v: Vec3): Vec3 => {
    const w = matVec(M, v);
    return [0, 1, 2].map((i) => S * ((1 - t) * v[i]! + t * w[i]!)) as Vec3;
  };
  const isEigen = (v: Vec3) => axes.some((e) => Math.abs(Math.abs(dot(v, e)) - 1) < 1e-9);
  const others = FAN.filter((v) => !isEigen(v));
  const o: Vec3 = [0, 0, 0];
  // the unit ball, carried along by the matrix: it becomes an ellipsoid whose axes are the eigenvectors
  const ball = sphereLayer(o, 1, {
    group: 'ball',
    name: 'The unit ball under the matrix',
    color: 'teal',
    opacity: 0.16,
    segments: 12,
  });
  const P = ball.positions;
  for (let i = 0; i < P.length; i += 3) {
    const q = morph([P[i]!, P[i + 1]!, P[i + 2]!]);
    for (let k = 0; k < 3; k++) P[i + k] = q[k]!;
  }
  const layers: Layer[] = [
    { ...ball, outline: false },
    arrows(
      others.map(() => o),
      others.map(morph),
      'teal',
      'fan',
      { name: 'Arrows the matrix turns', px: 1.3 },
    ),
  ];
  if (showEigen)
    layers.push(
      lines(
        axes.map((e): [Vec3, Vec3] => {
          const r = S * (key === 'chain' ? 1.9 : 4.3);
          return [e.map((v) => -v * r) as Vec3, e.map((v) => v * r) as Vec3];
        }),
        'muted',
        'eigen',
        { dashed: true },
      ),
      arrows(
        axes.map(() => o),
        axes.map((e) => morph(e)),
        [...EIGEN_TONES],
        'eigen',
        { name: 'Eigenvectors: only stretched', px: 4 },
      ),
      labels(
        axes.map((e, i) => {
          const m = morph(e);
          return {
            text: `lambda = ${fmt(values[i]!)}`,
            at: m.map((v, k) => v * 1.08 + (values[i]! < 0 ? -1 : 1) * e[k]! * 0.55) as Vec3,
            color: EIGEN_TONES[i]!,
            size: 16,
          };
        }),
        'labels',
      ),
    );
  const turned = others.map((v) => turn(M, v));
  return {
    layers,
    describe:
      `${key === 'chain' ? 'The Hamiltonian of three atoms in a row' : 'A symmetric matrix'} acting on ${others.length} arrows, ` +
      `drawn ${fmt(100 * t, 0)} percent of the way from v to M v. ` +
      (t > 0.5 ? `The ordinary arrows turn by up to ${fmt(Math.max(...turned), 0)} degrees. ` : '') +
      (showEigen
        ? `Three directions are only stretched, by ${values.map((v) => fmt(v)).join(', ')}: the eigenvectors.`
        : 'The eigenvectors are not marked yet.'),
    readouts: [
      { label: 'eigenvalues', value: values.map((v) => fmt(v)).join(', ') },
      { label: 'largest turn', value: `${fmt(Math.max(...turned), 0)} degree` },
      { label: 'shown', value: `${fmt(100 * t, 0)} percent of M v` },
    ],
    camera: { eye: (key === 'chain' ? [10, -1.5, 3.5] : [7, -9, 6]) as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: key === 'chain' ? 4.5 : 5.5 },
    axes: ['x', 'y', 'z'] as [string, string, string],
  };
}

/** M e = lambda e written out in numbers, one eigenvector after the other. */
function product(p: Params, size: { W: number; H: number }) {
  const key = String(p.matrix);
  const M = MATRICES[key]!;
  const { values, axes } = eigen(key);
  const i = Math.floor(seconds(p) / 2.4) % 3;
  const e = axes[i]!;
  const l = values[i]!;
  const tone = EIGEN_TONES[i]!;
  const s = size.W / 440;
  const y = size.H * 0.46;
  const F = 15 * s;
  const cell: [number, number] = [31 * s, 30 * s];
  const num = (v: number, d = 2) => fmt(Math.abs(v) < 5e-3 ? 0 : v, d).replace('-', '−');
  const column = (x: number, v: readonly number[], fill: Color) =>
    drawMatrix({
      x,
      y,
      cell: [48 * s, 30 * s],
      size: F,
      cells: v.map((q) => [num(q)]),
      ink: () => ({ fill, g: 'eigen' }),
    });
  return {
    prims: [
      ...drawMatrix({
        x: 70 * s,
        y,
        cell,
        size: F,
        cells: M.map((r) => r.map((v) => num(v, 0))),
        ink: () => ({ fill: 'teal', g: 'fan' }),
      }),
      ...column(165 * s, e, tone),
      text('=', 213 * s, y + 5 * s, 18 * s, { anchor: 'middle' }),
      text(num(l), 252 * s, y + 6 * s, 19 * s, { anchor: 'middle', fill: tone, weight: 600, g: 'eigen' }),
      ...column(312 * s, e, tone),
      text('=', 358 * s, y + 5 * s, 18 * s, { anchor: 'middle' }),
      ...column(
        402 * s,
        e.map((v) => v * l),
        tone,
      ),
      text(key === 'chain' ? '$H$' : '$M$', 70 * s, y + 68 * s, 16 * s, { anchor: 'middle', fill: 'teal' }),
      text(key === 'chain' ? '$psi$' : '$v$', 165 * s, y + 68 * s, 16 * s, { anchor: 'middle', fill: tone }),
      text(key === 'chain' ? '$E$ (eV)' : '$lambda$', 252 * s, y + 68 * s, 16 * s, {
        anchor: 'middle',
        fill: tone,
      }),
      text(key === 'chain' ? '$psi$' : '$v$', 312 * s, y + 68 * s, 16 * s, { anchor: 'middle', fill: tone }),
    ],
    describe: `The matrix times eigenvector ${i + 1}, (${e.map((v) => fmt(v)).join(', ')}), equals ${fmt(l)} times the same vector.`,
  };
}

export const explainer: ExplainerDef = {
  id: 'eigenvectors',
  title: 'Eigenvectors: directions a matrix only stretches',
  summary:
    'A matrix turns almost every arrow, but along a few special directions it only stretches: those are its eigenvectors, and H psi = E psi is the same idea.',
  badge: 'computed',
  sources: ['S-198', 'S-068', 'S-048'],
  params: [
    {
      kind: 'slider',
      id: 'apply',
      label: 'Apply the matrix',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
    { kind: 'toggle', id: 'eigen', label: 'Mark the eigenvectors', value: false, physics: true },
    {
      kind: 'select',
      id: 'matrix',
      label: 'Matrix',
      options: [
        { value: 'stretch', label: 'A symmetric matrix' },
        { value: 'chain', label: 'Hamiltonian of three atoms in a row' },
      ],
      value: 'stretch',
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=m}{M}\,\htmlData{term=v}{\mathbf{v}} = \htmlData{term=lambda}{\lambda}\,\mathbf{v}, \qquad \htmlData{term=h}{H\psi = E\psi}`,
  terms: [
    {
      id: 'm',
      color: 'teal',
      label: 'M',
      meaning: 'The matrix: it maps every arrow v to a new arrow M v.',
      groups: ['fan'],
    },
    {
      id: 'v',
      color: 'crimson',
      label: 'v',
      meaning: 'An eigenvector: M v points along v.',
      groups: ['eigen'],
    },
    {
      id: 'lambda',
      color: 'amber',
      label: 'lambda',
      meaning: 'How much the eigenvector is stretched (a negative one flips it).',
      groups: ['eigen'],
    },
    {
      id: 'h',
      color: 'crimson',
      label: 'H psi = E psi',
      meaning:
        'The same equation with the Hamiltonian: eigenvectors are orbitals, eigenvalues their energies.',
      groups: ['eigen'],
    },
  ],
  views: [{ id: 'main', title: 'A matrix acting on a fan of arrows', build }],
  art: [{ id: 'product', title: 'The equation in numbers', build: product }],
  beats: [
    {
      id: 'fan',
      narration:
        'A ball with 20 arrows pointing every way, and a symmetric matrix M that is about to act on all of them.',
      to: { apply: 0, eigen: false, matrix: 'stretch' },
      ms: 0,
      hold: 1600,
      terms: ['m'],
    },
    {
      id: 'apply',
      narration:
        'Apply M to every arrow. The ball stretches into an egg, and almost every arrow turns as well as grows: here by up to 31 degrees.',
      to: { apply: 1 },
      ms: 3000,
      hold: 1600,
      terms: ['m'],
    },
    {
      id: 'eigen',
      narration:
        'Three directions only stretch and never turn: the eigenvectors. Their stretch factors, 1.00, 2.00 and 4.00, are the eigenvalues.',
      to: { eigen: true },
      ms: 0,
      ease: 'cut',
      hold: 7000,
      terms: ['v', 'lambda'],
    },
    {
      id: 'hamiltonian',
      narration:
        'Now M is the Hamiltonian of three atoms in a row, hopping 1 eV. Its eigenvectors are the three orbitals, with energies -1.41, 0.00 and 1.41 eV. That is H psi = E psi.',
      to: { matrix: 'chain', apply: 0 },
      ms: 0,
      ease: 'cut',
      hold: 4600,
      terms: ['h'],
    },
    {
      id: 'apply-h',
      narration:
        'Apply H: the orbital at -1.41 eV flips round, the one at 0.00 eV shrinks to nothing, but none of them leaves its line.',
      to: { apply: 1 },
      ms: 3200,
      hold: 4200,
      terms: ['h', 'lambda'],
    },
  ],
};
