// Atomic displacement parameters (D-169) for thermal ellipsoids, as VESTA and ORTEP draw them.
//   A CIF gives U^ij (or B^ij = 8 pi^2 U^ij) in the basis of the reciprocal axes, scaled so that U^ij are in Å²:
//   U* = N U N with N = diag(|a*|, |b*|, |c*|), and in Cartesian axes U_cart = A U* A^T, A having the lattice
//   vectors as columns. An operation x' = R x + t (fractional, column vectors) carries U* to R U* R^T.
//   An isotropic atom has U_cart = U_iso 1. The ellipsoid that holds the atom with probability p has semi-axes
//   c(p) sqrt(lambda_i) along the eigenvectors of U_cart, where P(c) = erf(c / sqrt 2) - sqrt(2 / pi) c exp(-c^2 / 2)
//   (the chi distribution with three degrees of freedom): c = 1.5382 at 50%.
// @source S-195 (R. W. Grosse-Kunstleve, P. D. Adams 2002: U_cif, U* and U_cart), S-196 (K. N. Trueblood et al.
// 1996: ADP nomenclature, B = 8 pi^2 U), S-197 (M. N. Burnett, C. K. Johnson, ORTEP-III: probability ellipsoids)
import { reciprocalLattice } from './lattice';
import type { Mat3, Vec3 } from './types';

/** U11, U22, U33, U12, U13, U23 (Å²). */
export type Sym6 = [number, number, number, number, number, number];

const T = (m: Mat3): Mat3 => [
  [m[0][0], m[1][0], m[2][0]],
  [m[0][1], m[1][1], m[2][1]],
  [m[0][2], m[1][2], m[2][2]],
];
const mm = (a: Mat3, b: Mat3): Mat3 =>
  [0, 1, 2].map((i) =>
    [0, 1, 2].map((j) => a[i]![0]! * b[0]![j]! + a[i]![1]! * b[1]![j]! + a[i]![2]! * b[2]![j]!),
  ) as unknown as Mat3;
const full = (u: Sym6): Mat3 => [
  [u[0], u[3], u[4]],
  [u[3], u[1], u[5]],
  [u[4], u[5], u[2]],
];

/** U = B / (8 pi^2). */
export const uFromB = (b: number) => b / (8 * Math.PI * Math.PI);

/**
 * Cartesian U (Å², a symmetric matrix) of an atom with CIF parameters u in a cell with lattice rows `lattice`,
 * after the operation with rotation `R` (fractional, x' = R x + t) when one is given.
 */
export function uCartesian(lattice: Mat3, u: Sym6, R?: Mat3): Mat3 {
  const B = reciprocalLattice(lattice);
  const n = B.map((b) => Math.hypot(b[0], b[1], b[2]) / (2 * Math.PI));
  let us = full(u).map((row, i) => row.map((x, j) => n[i]! * x * n[j]!)) as unknown as Mat3;
  if (R) us = mm(mm(R, us), T(R));
  const A = T(lattice);
  return mm(mm(A, us), T(A));
}

/** Eigenvalues (ascending) and unit eigenvectors of a symmetric 3x3 matrix, by Jacobi rotations. */
export function eigenSym3(m: Mat3): { values: Vec3; vectors: [Vec3, Vec3, Vec3] } {
  const a = m.map((r) => [...r]);
  const v = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (let sweep = 0; sweep < 50; sweep++) {
    const off = Math.abs(a[0]![1]!) + Math.abs(a[0]![2]!) + Math.abs(a[1]![2]!);
    if (off < 1e-15 * (Math.abs(a[0]![0]!) + Math.abs(a[1]![1]!) + Math.abs(a[2]![2]!) + 1e-300)) break;
    for (const [p, q] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ] as const) {
      if (a[p]![q] === 0) continue;
      const theta = (a[q]![q]! - a[p]![p]!) / (2 * a[p]![q]!);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1);
      const s = t * c;
      for (let k = 0; k < 3; k++) {
        const akp = a[k]![p]!;
        const akq = a[k]![q]!;
        a[k]![p] = c * akp - s * akq;
        a[k]![q] = s * akp + c * akq;
      }
      for (let k = 0; k < 3; k++) {
        const apk = a[p]![k]!;
        const aqk = a[q]![k]!;
        a[p]![k] = c * apk - s * aqk;
        a[q]![k] = s * apk + c * aqk;
      }
      for (let k = 0; k < 3; k++) {
        const vkp = v[k]![p]!;
        const vkq = v[k]![q]!;
        v[k]![p] = c * vkp - s * vkq;
        v[k]![q] = s * vkp + c * vkq;
      }
    }
  }
  const order = [0, 1, 2].sort((i, j) => a[i]![i]! - a[j]![j]!);
  return {
    values: order.map((i) => a[i]![i]!) as unknown as Vec3,
    vectors: order.map((i) => [v[0]![i]!, v[1]![i]!, v[2]![i]!]) as unknown as [Vec3, Vec3, Vec3],
  };
}

/** Probability that a three-dimensional Gaussian lies within c standard deviations (chi with three degrees). */
export function probabilityWithin(c: number): number {
  return erf(c / Math.SQRT2) - Math.sqrt(2 / Math.PI) * c * Math.exp((-c * c) / 2);
}

/** The scale c(p) of the probability ellipsoid: c(0.5) = 1.5382. */
export function probabilityScale(p: number): number {
  if (!(p > 0 && p < 1)) throw new RangeError('The probability must be between 0 and 1.');
  let lo = 0;
  let hi = 10;
  for (let k = 0; k < 100; k++) {
    const mid = (lo + hi) / 2;
    if (probabilityWithin(mid) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Semi-axes (Å) and their directions of the ellipsoid at probability p, or null if U is not positive definite. */
export function ellipsoid(uCart: Mat3, p = 0.5): { radii: Vec3; axes: [Vec3, Vec3, Vec3] } | null {
  const { values, vectors } = eigenSym3(uCart);
  if (!(values[0] > 0)) return null;
  const c = probabilityScale(p);
  return { radii: values.map((x) => c * Math.sqrt(x)) as unknown as Vec3, axes: vectors };
}

/** Rotation of a CIF symmetry operation such as "-y, x-y, z+1/2" (rows of R in x' = R x + t). */
export function symopRotation(expr: string): Mat3 {
  const parts = expr
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/^['"]|['"]$/g, '')
    .split(',');
  if (parts.length !== 3) throw new RangeError(`"${expr}" is not a symmetry operation.`);
  return parts.map((part) => {
    const row = [0, 0, 0];
    for (const t of part.match(/[+-]?[^+-]+/g) ?? []) {
      const k = t.includes('x') ? 0 : t.includes('y') ? 1 : t.includes('z') ? 2 : -1;
      if (k < 0) continue;
      const coef = t.replace(/[xyz*]/g, '');
      row[k]! += coef === '' || coef === '+' ? 1 : coef === '-' ? -1 : Number(coef);
    }
    return row;
  }) as unknown as Mat3;
}

// Abramowitz and Stegun 7.1.26 is too coarse for the test values; this series and continued fraction are not.
function erf(x: number): number {
  const s = Math.sign(x);
  const z = Math.abs(x);
  if (z < 3) {
    // Maclaurin series
    let sum = z;
    let term = z;
    for (let n = 1; n < 100; n++) {
      term *= (-z * z) / n;
      const add = term / (2 * n + 1);
      sum += add;
      if (Math.abs(add) < 1e-17 * Math.abs(sum)) break;
    }
    return (s * 2 * sum) / Math.sqrt(Math.PI);
  }
  // continued fraction for erfc
  let f = 0;
  for (let n = 60; n >= 1; n--) f = n / 2 / (z + f);
  return s * (1 - Math.exp(-z * z) / Math.sqrt(Math.PI) / (z + f));
}
