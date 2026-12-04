// Crystal shape from face indices (D-168), as VESTA draws a morphology: each face (hkl) is the plane normal to the
// reciprocal lattice vector G = h b1 + k b2 + l b3 at a central distance d, its symmetry-equivalent faces {hkl}
// come from the point group of the structure, and the shape is the region inside every plane. With the distances
// taken proportional to surface energies, the shape is the Wulff construction (the equilibrium crystal shape).
// The symmetry operations act on fractional row vectors (f' = f W + w), so on Cartesian rows as Q = A^-1 W A (A has
// the lattice vectors as rows), and on a face normal the same way.
// @source S-194 (G. Wulff 1901: the equilibrium shape has central distances proportional to surface energies),
// S-043 (VESTA: crystal shapes drawn from face indices and distances), S-105 (operations (W, w))
import { cross, dot, inv3, mul, norm, scale, sub } from './linalg';
import { reciprocalLattice } from './lattice';
import type { Mat3, Vec3 } from './types';

export interface FacePlane {
  /** Miller indices of the face. */
  hkl: Vec3;
  /** Index of the family (the line it came from). */
  family: number;
  /** Unit outward normal (Cartesian). */
  n: Vec3;
  /** Central distance. */
  d: number;
}

export interface ShapeFace extends FacePlane {
  /** Vertices, counter-clockwise seen from outside. */
  polygon: Vec3[];
  area: number;
}

export interface CrystalShape {
  faces: ShapeFace[];
  vertices: Vec3[];
  volume: number;
  /** Total area of each family, and the sum. */
  familyArea: number[];
  area: number;
}

/** The faces of one family {hkl}: the normal of (hkl) carried by each rotation (fractional, f' = f W), deduplicated. */
export function familyFaces(
  lattice: Mat3,
  hkl: Vec3,
  rotations: readonly Mat3[],
  family = 0,
  d = 1,
): FacePlane[] {
  if (hkl.every((x) => x === 0)) throw new RangeError('The indices 0 0 0 name no face.');
  const B = reciprocalLattice(lattice);
  const G: Vec3 = [0, 1, 2].map(
    (k) => hkl[0] * B[0][k]! + hkl[1] * B[1][k]! + hkl[2] * B[2][k]!,
  ) as unknown as Vec3;
  const Ainv = inv3(lattice);
  const out: FacePlane[] = [];
  for (const W of rotations.length ? rotations : [I3]) {
    const Q = mul(mul(Ainv, W), lattice);
    const g: Vec3 = [0, 1, 2].map(
      (k) => G[0] * Q[0]![k]! + G[1] * Q[1]![k]! + G[2] * Q[2]![k]!,
    ) as unknown as Vec3;
    const len = norm(g);
    const n = scale(g, 1 / len);
    if (out.some((f) => dot(f.n, n) > 1 - 1e-9)) continue;
    // indices of the new face: G . a_i / 2 pi
    const h = lattice.map((a) => Math.round((dot(g, a) / (2 * Math.PI)) * 1e6) / 1e6) as unknown as Vec3;
    out.push({ hkl: h.map((x) => (Object.is(x, -0) ? 0 : x)) as unknown as Vec3, family, n, d });
  }
  return out;
}

const I3: Mat3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/**
 * The region inside every plane n . x <= d, as faces with their polygons, or null when the planes do not close a
 * shape (all distances must be positive, so the origin is inside). Of two planes with the same normal the nearer
 * one is kept; a plane that only touches the shape at a vertex or an edge gives no face.
 */
export function crystalShape(planes: readonly FacePlane[]): CrystalShape | null {
  if (planes.some((p) => !(p.d > 0))) throw new RangeError('Every distance must be positive.');
  const P: FacePlane[] = [];
  for (const p of [...planes].sort((a, b) => a.d - b.d))
    if (!P.some((q) => dot(q.n, p.n) > 1 - 1e-9)) P.push(p);
  const big = Math.max(...P.map((p) => p.d));
  const eps = 1e-9 * big;
  const verts: Vec3[] = [];
  for (let i = 0; i < P.length; i++)
    for (let j = i + 1; j < P.length; j++)
      for (let k = j + 1; k < P.length; k++) {
        const M: Mat3 = [P[i]!.n, P[j]!.n, P[k]!.n];
        const det = dot(M[0], cross(M[1], M[2]));
        if (Math.abs(det) < 1e-10) continue;
        // x = (d_i (n_j x n_k) + d_j (n_k x n_i) + d_k (n_i x n_j)) / det
        const x = [0, 1, 2].map(
          (m) =>
            (P[i]!.d * cross(M[1], M[2])[m]! +
              P[j]!.d * cross(M[2], M[0])[m]! +
              P[k]!.d * cross(M[0], M[1])[m]!) /
            det,
        ) as unknown as Vec3;
        if (P.every((p) => dot(p.n, x) <= p.d + eps) && !verts.some((v) => norm(sub(v, x)) < 1e-7 * big))
          verts.push(x);
      }
  if (verts.length < 4) return null;
  const faces: ShapeFace[] = [];
  for (const p of P) {
    const on = verts.filter((v) => Math.abs(dot(p.n, v) - p.d) < 1e-7 * big);
    if (on.length < 3) continue;
    const c = scale(
      on.reduce((a, v) => [a[0] + v[0], a[1] + v[1], a[2] + v[2]] as Vec3, [0, 0, 0] as Vec3),
      1 / on.length,
    );
    const u0 = sub(on[0]!, c);
    const u = scale(u0, 1 / norm(u0));
    const w = cross(p.n, u);
    const polygon = [...on].sort((a, b) => {
      const ta = Math.atan2(dot(sub(a, c), w), dot(sub(a, c), u));
      const tb = Math.atan2(dot(sub(b, c), w), dot(sub(b, c), u));
      return ta - tb;
    });
    let area = 0;
    for (let m = 1; m + 1 < polygon.length; m++)
      area += dot(cross(sub(polygon[m]!, polygon[0]!), sub(polygon[m + 1]!, polygon[0]!)), p.n) / 2;
    if (area > 1e-12 * big * big) faces.push({ ...p, polygon, area });
  }
  // a closed polyhedron has sum A n = 0
  const s = faces.reduce(
    (a, f): Vec3 => [a[0] + f.area * f.n[0], a[1] + f.area * f.n[1], a[2] + f.area * f.n[2]],
    [0, 0, 0] as Vec3,
  );
  const area = faces.reduce((a, f) => a + f.area, 0);
  if (!faces.length || Math.hypot(s[0], s[1], s[2]) > 1e-6 * area) return null;
  const nFam = Math.max(...planes.map((p) => p.family)) + 1;
  const familyArea = new Array<number>(nFam).fill(0);
  for (const f of faces) familyArea[f.family]! += f.area;
  return {
    faces,
    vertices: verts,
    volume: faces.reduce((a, f) => a + (f.d * f.area) / 3, 0),
    familyArea,
    area,
  };
}
