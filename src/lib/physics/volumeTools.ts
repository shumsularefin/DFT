// Tools on a periodic volumetric grid for the Material Builder's Volume tab (D-144): values between grid points,
// line profiles, lattice-plane slices, sums inside a sphere, a coarser display grid, and an isosurface placed in
// the cell. Grid point (i, j, k) of an [nx, ny, nz] grid sits at fractional position (i/nx, j/ny, k/nz) and the
// values are x-fastest (index i + nx (j + ny k)), as VASP writes them.
// @source S-019 (VASP wiki: CHGCAR, LOCPOT: grid layout and order), S-034 (pymatgen VolumetricData: the same
// conventions; planar averages are checked against it), S-030 (isosurfaces, marchingCubes.ts)
// Between grid points the value is trilinear in the fractional coordinates, which pymatgen's
// VolumetricData.value_at also uses; checking these profiles against it is Q-081.
import { cartToFrac, cellVolume, fracToCart, reciprocalLattice } from '../crystal/lattice';
import type { Mat3, Vec3 } from '../crystal/types';
import { extractIsosurface } from './marchingCubes';

export type Grid3 = readonly [number, number, number];
type Values = ArrayLike<number>;

const mod = (i: number, n: number) => ((i % n) + n) % n;
const at = (v: Values, g: Grid3, i: number, j: number, k: number) =>
  v[mod(i, g[0]) + g[0] * (mod(j, g[1]) + g[1] * mod(k, g[2]))]!;

/** Value at fractional position f, trilinear between the 8 surrounding grid points, periodic. */
export function valueAt(v: Values, g: Grid3, f: Vec3): number {
  const u = [f[0] * g[0], f[1] * g[1], f[2] * g[2]];
  const i0 = u.map(Math.floor) as [number, number, number];
  const t = u.map((x, k) => x - i0[k]!) as [number, number, number];
  let s = 0;
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 2; b++)
      for (let c = 0; c < 2; c++) {
        const w = (a ? t[0] : 1 - t[0]) * (b ? t[1] : 1 - t[1]) * (c ? t[2] : 1 - t[2]);
        if (w !== 0) s += w * at(v, g, i0[0] + a, i0[1] + b, i0[2] + c);
      }
  return s;
}

export interface LineProfile {
  /** Distance from the start, in Angstrom. */
  distance: number[];
  value: number[];
  lengthA: number;
}

/** n evenly spaced values from fractional point a to b (both included), distances in Angstrom. */
export function lineProfile(v: Values, g: Grid3, lattice: Mat3, a: Vec3, b: Vec3, n = 200): LineProfile {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const lengthA = Math.hypot(...fracToCart(d, lattice));
  const m = Math.max(2, Math.round(n));
  const distance: number[] = [];
  const value: number[] = [];
  for (let s = 0; s < m; s++) {
    const t = s / (m - 1);
    distance.push(t * lengthA);
    value.push(valueAt(v, g, [a[0] + t * d[0], a[1] + t * d[1], a[2] + t * d[2]]));
  }
  return { distance, value, lengthA };
}

/** The two lattice axes spanning the plane normal to `axis`: (100) is b, c; (010) is a, c; (001) is a, b. */
export const sliceAxes = (axis: 0 | 1 | 2): [0 | 1 | 2, 0 | 1 | 2] =>
  axis === 0 ? [1, 2] : axis === 1 ? [0, 2] : [0, 1];

export interface Slice {
  /** Points along the first and second in-plane axis. */
  nu: number;
  nv: number;
  /** data[iu + nu * iv]. */
  data: Float64Array;
  min: number;
  max: number;
  /** Fractional corners of the plane in the cell: origin, +u, +u+v, +v. */
  corners: [Vec3, Vec3, Vec3, Vec3];
}

/** The lattice plane normal to `axis` at fractional position t (0 to 1): grid values in the plane, linear across. */
export function latticeSlice(v: Values, g: Grid3, axis: 0 | 1 | 2, t: number): Slice {
  const [ua, va] = sliceAxes(axis);
  const nu = g[ua];
  const nv = g[va];
  const x = (((t % 1) + 1) % 1) * g[axis];
  const k0 = Math.floor(x);
  const w = x - k0;
  const data = new Float64Array(nu * nv);
  let min = Infinity;
  let max = -Infinity;
  const idx = [0, 0, 0];
  for (let iv = 0; iv < nv; iv++)
    for (let iu = 0; iu < nu; iu++) {
      idx[ua] = iu;
      idx[va] = iv;
      idx[axis] = k0;
      const lo = at(v, g, idx[0]!, idx[1]!, idx[2]!);
      idx[axis] = k0 + 1;
      const hi = w === 0 ? lo : at(v, g, idx[0]!, idx[1]!, idx[2]!);
      const val = (1 - w) * lo + w * hi;
      data[iu + nu * iv] = val;
      if (val < min) min = val;
      if (val > max) max = val;
    }
  const p = (cu: number, cv: number): Vec3 => {
    const f: [number, number, number] = [0, 0, 0];
    f[axis] = ((t % 1) + 1) % 1;
    f[ua] = cu;
    f[va] = cv;
    return f;
  };
  return { nu, nv, data, min, max, corners: [p(0, 0), p(1, 0), p(1, 1), p(0, 1)] };
}

/** Integral over the cell: sum of the values times the volume of one grid cell (V / N). */
export function cellIntegral(v: Values, g: Grid3, lattice: Mat3): number {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i]!;
  return (s * cellVolume(lattice)) / (g[0] * g[1] * g[2]);
}

/**
 * Sum over the grid points within r Angstrom of a fractional centre, in the periodic crystal (a sphere larger than
 * the cell meets a grid point once per periodic image), times V / N: the integral of the field over the sphere
 * on this grid. Returns the integral and the number of grid points counted.
 */
export function sphereIntegral(
  v: Values,
  g: Grid3,
  lattice: Mat3,
  centre: Vec3,
  r: number,
): { integral: number; points: number } {
  // The fractional reach along axis k is r |b_k| (b_k a reciprocal vector without 2 pi): |df_k| = |dr . b_k|.
  const B = reciprocalLattice(lattice).map((row) => row.map((x) => x / (2 * Math.PI)));
  const reach = [0, 1, 2].map((k) => r * Math.hypot(...B[k]!));
  const lo = [0, 1, 2].map((k) => Math.ceil((centre[k]! - reach[k]!) * g[k]! - 1e-9));
  const hi = [0, 1, 2].map((k) => Math.floor((centre[k]! + reach[k]!) * g[k]! + 1e-9));
  const r2 = r * r;
  let s = 0;
  let points = 0;
  for (let k = lo[2]!; k <= hi[2]!; k++)
    for (let j = lo[1]!; j <= hi[1]!; j++)
      for (let i = lo[0]!; i <= hi[0]!; i++) {
        const x = fracToCart([i / g[0] - centre[0], j / g[1] - centre[1], k / g[2] - centre[2]], lattice);
        if (x[0] * x[0] + x[1] * x[1] + x[2] * x[2] > r2) continue;
        s += at(v, g, i, j, k);
        points++;
      }
  return { integral: (s * cellVolume(lattice)) / (g[0] * g[1] * g[2]), points };
}

/** The same field on a coarser grid (at most `maxPerAxis` points along each axis), by trilinear values. */
export function resample(v: Values, g: Grid3, maxPerAxis: number): { values: Float32Array; grid: Grid3 } {
  const ng = g.map((n) => Math.min(n, Math.max(2, maxPerAxis))) as unknown as Grid3;
  if (ng[0] === g[0] && ng[1] === g[1] && ng[2] === g[2]) return { values: Float32Array.from(v), grid: g };
  const out = new Float32Array(ng[0] * ng[1] * ng[2]);
  for (let k = 0; k < ng[2]; k++)
    for (let j = 0; j < ng[1]; j++)
      for (let i = 0; i < ng[0]; i++)
        out[i + ng[0] * (j + ng[1] * k)] = valueAt(v, g, [i / ng[0], j / ng[1], k / ng[2]]);
  return { values: out, grid: ng };
}

export interface CellMesh {
  /** Cartesian positions in Angstrom, flat x, y, z. */
  positions: Float32Array;
  indices: Uint32Array;
  triangles: number;
}

/**
 * The isosurface value = level over the cell, in Cartesian Angstrom. `above` marks the side of the surface that is
 * inside: values above the level (a density blob) or below it (a negative spin lobe at a negative level).
 */
export function cellIsosurface(v: Values, g: Grid3, lattice: Mat3, level: number, above = true): CellMesh {
  const m = extractIsosurface(v, g, level, { periodic: true, invert: above });
  const p = m.positions;
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    const x = fracToCart([p[i]! / g[0], p[i + 1]! / g[1], p[i + 2]! / g[2]], lattice);
    out[i] = x[0];
    out[i + 1] = x[1];
    out[i + 2] = x[2];
  }
  return { positions: out, indices: m.indices, triangles: m.triangleCount };
}

/** Smallest, largest and mean value. */
export function stats(v: Values): { min: number; max: number; mean: number } {
  let min = Infinity;
  let max = -Infinity;
  let s = 0;
  for (let i = 0; i < v.length; i++) {
    const x = v[i]!;
    if (x < min) min = x;
    if (x > max) max = x;
    s += x;
  }
  return { min, max, mean: v.length ? s / v.length : 0 };
}

/**
 * a + factor b on the same grid (D-155, VESTA's operations between two data sets): factor -1 gives the difference
 * used for a charge density difference, rho(AB) - rho(A) - rho(B) taken one file at a time. The grids must match
 * point for point, since the files must come from the same cell and FFT grid (NGXF, NGYF, NGZF).
 * @source S-043 (VESTA: arithmetic between volumetric data sets), S-042 (densities per volume add and subtract)
 */
export function combineGrids(a: Values, ga: Grid3, b: Values, gb: Grid3, factor: number): Float64Array {
  if (ga[0] !== gb[0] || ga[1] !== gb[1] || ga[2] !== gb[2])
    throw new RangeError(
      `The grids differ (${ga.join(' x ')} and ${gb.join(' x ')}): run both calculations with the same NGXF, NGYF and NGZF.`,
    );
  if (a.length !== b.length) throw new RangeError('The two files hold a different number of values.');
  const out = new Float64Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = a[i]! + factor * b[i]!;
  return out;
}

/**
 * The field at each point of a mesh (Cartesian positions in Å, flat x, y, z), trilinear between grid points: the
 * colours of an isosurface painted by a second file, such as the electrostatic potential on a density surface
 * (D-159). The second grid may differ from the first; the cell must be the same.
 */
export function valuesAtPoints(
  v: Values,
  g: Grid3,
  lattice: Mat3,
  positions: ArrayLike<number>,
): Float64Array {
  const out = new Float64Array(positions.length / 3);
  for (let i = 0; i < out.length; i++) {
    const f = cartToFrac([positions[3 * i]!, positions[3 * i + 1]!, positions[3 * i + 2]!], lattice);
    out[i] = valueAt(v, g, f);
  }
  return out;
}
