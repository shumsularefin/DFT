// Distortion of a coordination polyhedron (D-161), as VESTA reports it: the mean bond length, Baur's distortion
// index, the quadratic elongation and the bond-angle variance of Robinson, Gibbs and Ribbe, and the volume.
//   D = (1/n) sum |l_i - l_av| / l_av                                   (Baur)
//   <lambda> = (1/n) sum (l_i / l_0)^2, l_0 the centre-to-vertex distance of the regular polyhedron of the same
//   volume (octahedron V = 4/3 l_0^3, tetrahedron V = 8 l_0^3 / (9 sqrt 3))         (Robinson et al.)
//   sigma^2 = sum over the m edges (theta_i - theta_0)^2 / (m - 1), theta_0 = 90 deg (octahedron, m = 12) or
//   109.47 deg (tetrahedron, m = 6), theta_i the angle at the centre between the two ends of an edge
// The polyhedron is the convex hull of the ligands; its faces and edges come from the hull.
// @source S-188 (K. Robinson, G. V. Gibbs, P. H. Ribbe 1971: quadratic elongation and bond-angle variance),
// S-189 (W. H. Baur 1974: distortion index), S-043 (VESTA reports these for polyhedra)
import { fracToCart } from './lattice';
import type { Structure, Vec3 } from './types';

export interface Polyhedron {
  centre: number;
  /** Vectors from the centre to each ligand, in Å, with the ligand's atom index. */
  ligands: { j: number; v: Vec3; len: number }[];
}

export interface Distortion {
  n: number;
  meanBond: number;
  /** Baur's distortion index (a fraction). */
  baur: number;
  /** Polyhedron volume in Å³, or null when the ligands do not enclose the centre in a proper hull. */
  volume: number | null;
  /** Quadratic elongation and bond-angle variance (deg²): only for 4 (tetrahedron) or 6 (octahedron) ligands. */
  elongation: number | null;
  angleVariance: number | null;
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/**
 * The ligands of atom `centre`: every atom (over periodic images) within (1 + tol) times the shortest distance
 * from it, of the ligand element when one is given. A rule of thumb (Heuristic), as a bond search would be.
 */
export function polyhedronOf(s: Structure, centre: number, tol = 0.2, ligand?: string): Polyhedron {
  const c = s.frac[centre]!;
  const found: { j: number; v: Vec3; len: number }[] = [];
  s.frac.forEach((f, j) => {
    if (ligand && s.species[j] !== ligand) return;
    const d = [0, 1, 2].map((k) => f[k]! - c[k]! - Math.round(f[k]! - c[k]!));
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++)
        for (let e = -2; e <= 2; e++) {
          const v = fracToCart([d[0]! + a, d[1]! + b, d[2]! + e], s.lattice);
          const len = Math.hypot(v[0], v[1], v[2]);
          if (len > 0.1) found.push({ j, v, len });
        }
  });
  const min = found.reduce((m, x) => Math.min(m, x.len), Infinity);
  return {
    centre,
    ligands: found.filter((x) => x.len <= min * (1 + tol) + 1e-9).sort((x, y) => x.len - y.len),
  };
}

/** Faces of the convex hull of the points (each a triangle of point indices, outward), or null if degenerate. */
function hull(p: readonly Vec3[]): [number, number, number][] | null {
  const n = p.length;
  if (n < 4) return null;
  const faces: [number, number, number][] = [];
  const scale = Math.max(...p.map((x) => Math.hypot(...x)));
  const eps = 1e-7 * scale * scale * scale;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) {
        const nrm = cross(sub(p[j]!, p[i]!), sub(p[k]!, p[i]!));
        let pos = 0;
        let neg = 0;
        let flat = 0;
        for (let m = 0; m < n; m++) {
          if (m === i || m === j || m === k) continue;
          const d = dot(nrm, sub(p[m]!, p[i]!));
          if (d > eps) pos++;
          else if (d < -eps) neg++;
          else flat++;
        }
        if (pos && neg) continue;
        if (flat) return null; // four ligands on one face: not a triangulated hull
        faces.push(pos ? [i, k, j] : [i, j, k]);
      }
  // a closed triangulated surface of n vertices has 2n - 4 faces
  return faces.length === 2 * n - 4 ? faces : null;
}

export function distortion(poly: Polyhedron): Distortion {
  const L = poly.ligands;
  const n = L.length;
  const meanBond = L.reduce((a, x) => a + x.len, 0) / (n || 1);
  const baur = L.reduce((a, x) => a + Math.abs(x.len - meanBond), 0) / (n || 1) / meanBond;
  const faces = hull(L.map((x) => x.v));
  let volume: number | null = null;
  if (faces) {
    // the centre (origin) must be inside: every face seen from it points outward
    const inside = faces.every(
      (f) => dot(cross(sub(L[f[1]]!.v, L[f[0]]!.v), sub(L[f[2]]!.v, L[f[0]]!.v)), L[f[0]]!.v) > 0,
    );
    if (inside) volume = faces.reduce((a, f) => a + dot(L[f[0]]!.v, cross(L[f[1]]!.v, L[f[2]]!.v)) / 6, 0);
  }
  let elongation: number | null = null;
  let angleVariance: number | null = null;
  if (faces && volume !== null && (n === 4 || n === 6)) {
    const l0 = n === 6 ? Math.cbrt((3 * volume) / 4) : Math.cbrt((9 * Math.sqrt(3) * volume) / 8);
    elongation = L.reduce((a, x) => a + (x.len / l0) ** 2, 0) / n;
    const edges = new Set<string>();
    for (const f of faces)
      for (let e = 0; e < 3; e++) {
        const a = f[e]!;
        const b = f[(e + 1) % 3]!;
        edges.add(a < b ? `${a},${b}` : `${b},${a}`);
      }
    const theta0 = n === 6 ? 90 : (Math.acos(-1 / 3) * 180) / Math.PI;
    let sum = 0;
    for (const e of edges) {
      const [a, b] = e.split(',').map(Number) as [number, number];
      const cos = dot(L[a]!.v, L[b]!.v) / (L[a]!.len * L[b]!.len);
      const t = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
      sum += (t - theta0) ** 2;
    }
    angleVariance = sum / (edges.size - 1);
  }
  return { n, meanBond, baur, volume, elongation, angleVariance };
}
