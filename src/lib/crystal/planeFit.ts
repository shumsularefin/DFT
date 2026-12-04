// The best plane through chosen atoms (D-151, VESTA's "best plane" for selected atoms): the least-squares plane,
// whose normal is the eigenvector of the smallest eigenvalue of the points' scatter matrix, with the RMS and largest
// distance of the atoms from it, and the Miller indices of the lattice plane closest to it.
// @source S-183 (least-squares plane through points: normal = eigenvector of the smallest eigenvalue of the
// second-moment matrix about the centroid), S-068 (Jacobi eigenvalue method for a symmetric matrix), S-036
// (the (hkl) plane normal is h b1 + k b2 + l b3, so h : k : l = n.a1 : n.a2 : n.a3)
import { cross, dot, norm, scale, sub } from './linalg';
import type { Mat3, Vec3 } from './types';

/** Eigenvalues (ascending) and unit eigenvectors of a symmetric 3x3 matrix, by Jacobi rotations. */
export function symmetricEigen3(m: Mat3): { values: [number, number, number]; vectors: [Vec3, Vec3, Vec3] } {
  const a = m.map((r) => [...r]);
  const v = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (let sweep = 0; sweep < 50; sweep++) {
    const off = a[0]![1]! ** 2 + a[0]![2]! ** 2 + a[1]![2]! ** 2;
    if (off < 1e-30) break;
    for (const [p, q] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ] as const) {
      const apq = a[p]![q]!;
      if (Math.abs(apq) < 1e-300) continue;
      const theta = (a[q]![q]! - a[p]![p]!) / (2 * apq);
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
  const col = (j: number): Vec3 => [v[0]![j]!, v[1]![j]!, v[2]![j]!];
  return {
    values: order.map((i) => a[i]![i]!) as unknown as [number, number, number],
    vectors: order.map(col) as unknown as [Vec3, Vec3, Vec3],
  };
}

export interface PlaneFit {
  centroid: Vec3;
  /** Unit normal, oriented so that its largest component is positive. */
  normal: Vec3;
  /** Signed distance of the plane from the origin along the normal, Angstrom. */
  offset: number;
  /** Root mean square and largest distance of the points from the plane, Angstrom. */
  rms: number;
  maxDev: number;
}

/** Least-squares plane through three or more Cartesian points that are not on one line. */
export function bestFitPlane(points: readonly Vec3[]): PlaneFit {
  if (points.length < 3) throw new RangeError('A plane needs three atoms or more.');
  const n = points.length;
  const c = [0, 1, 2].map((k) => points.reduce((s, p) => s + p[k]!, 0) / n) as unknown as Vec3;
  const m: number[][] = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (const p of points) {
    const d = sub(p, c);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i]![j]! += d[i]! * d[j]!;
  }
  const e = symmetricEigen3(m as unknown as Mat3);
  if (!(e.values[1] > 1e-8 * Math.max(e.values[2], 1e-30)) || e.values[2] <= 0)
    throw new RangeError('The atoms lie on one line, so no single plane passes through them.');
  let normal = scale(e.vectors[0], 1 / norm(e.vectors[0]));
  const big = normal.reduce((b, x, i) => (Math.abs(x) > Math.abs(normal[b]!) + 1e-9 ? i : b), 0);
  if (normal[big]! < 0) normal = scale(normal, -1);
  const offset = dot(normal, c);
  const dev = points.map((p) => dot(normal, p) - offset);
  return {
    centroid: c,
    normal,
    offset,
    rms: Math.sqrt(dev.reduce((s, x) => s + x * x, 0) / n),
    maxDev: Math.max(...dev.map(Math.abs)),
  };
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));

/**
 * The lattice plane (hkl), indices at most `maxIndex` in size, whose normal is closest to a Cartesian direction,
 * with the angle between them. Ties go to the smaller indices.
 */
export function millerOfNormal(lattice: Mat3, normal: Vec3, maxIndex = 6): { hkl: Vec3; angleDeg: number } {
  // reciprocal rows without 2 pi: b_i . a_j = delta_ij
  const [a1, a2, a3] = lattice;
  const vol = dot(a1, cross(a2, a3));
  const b = [cross(a2, a3), cross(a3, a1), cross(a1, a2)].map((x) => scale(x, 1 / vol));
  const nn = scale(normal, 1 / norm(normal));
  let best: { hkl: Vec3; angleDeg: number; size: number } | null = null;
  for (let h = -maxIndex; h <= maxIndex; h++)
    for (let k = -maxIndex; k <= maxIndex; k++)
      for (let l = -maxIndex; l <= maxIndex; l++) {
        if (!h && !k && !l) continue;
        if (gcd(gcd(h, k), l) !== 1) continue;
        const g: Vec3 = [0, 1, 2].map(
          (c) => h * b[0]![c]! + k * b[1]![c]! + l * b[2]![c]!,
        ) as unknown as Vec3;
        const cos = dot(g, nn) / norm(g);
        if (cos <= 0) continue;
        const ang = (Math.acos(Math.min(1, cos)) * 180) / Math.PI;
        const size = Math.abs(h) + Math.abs(k) + Math.abs(l);
        if (
          !best ||
          ang < best.angleDeg - 1e-6 ||
          (Math.abs(ang - best.angleDeg) <= 1e-6 && size < best.size)
        )
          best = { hkl: [h, k, l], angleDeg: ang, size };
      }
  return { hkl: best!.hkl, angleDeg: best!.angleDeg };
}

/** Four corners of a rectangle in the fitted plane covering the points' projections, plus a margin (Angstrom). */
export function planePatch(fit: PlaneFit, points: readonly Vec3[], margin = 1): Vec3[] {
  const n = fit.normal;
  const helper: Vec3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = scale(cross(n, helper), 1 / norm(cross(n, helper)));
  const w = cross(n, u);
  const pu = points.map((p) => dot(sub(p, fit.centroid), u));
  const pw = points.map((p) => dot(sub(p, fit.centroid), w));
  const [u0, u1] = [Math.min(...pu) - margin, Math.max(...pu) + margin];
  const [w0, w1] = [Math.min(...pw) - margin, Math.max(...pw) + margin];
  const at = (x: number, y: number): Vec3 => [
    fit.centroid[0] + x * u[0] + y * w[0],
    fit.centroid[1] + x * u[1] + y * w[1],
    fit.centroid[2] + x * u[2] + y * w[2],
  ];
  return [at(u0, w0), at(u1, w0), at(u1, w1), at(u0, w1)];
}
