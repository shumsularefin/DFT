// Structure factors of the model and the maps made from them (D-152, VESTA's Utilities): the X-ray structure
// factor F(hkl) of every reflection down to a d spacing, the Fourier synthesis of the electron density from them
// (the model's own phases), the Patterson function from |F|^2 alone, and a search for the highest points of a map.
// @source S-180 (structure factor F(hkl) = sum_j f_j exp(2 pi i (h x_j + k y_j + l z_j)) with the atomic scattering
// factors of pymatgen, as in xrd.ts), S-184 (Fourier synthesis rho(r) = (1/V) sum F(hkl) exp(-2 pi i h.r) and the
// Patterson function P(u) = (1/V) sum |F(hkl)|^2 cos(2 pi h.u), whose peaks sit at the vectors between atoms)
import { cellVolume } from './lattice';
import { inv3, transpose } from './linalg';
import { atomicScatteringFactor } from './xrd';
import type { Mat3, Structure, Vec3 } from './types';

export interface Reflection {
  hkl: Vec3;
  /** d spacing, Angstrom. */
  d: number;
  /** Real and imaginary parts of F(hkl), electrons. */
  re: number;
  im: number;
  /** |F| and its phase in degrees (-180 to 180). */
  amp: number;
  phaseDeg: number;
}

/**
 * Structure factors of every reflection with d >= dMin (both members of each Friedel pair, and F(000) first).
 * No temperature factor, full occupancy, X-ray atomic scattering factors.
 */
export function structureFactors(s: Structure, dMin: number): Reflection[] {
  if (!(dMin > 0)) throw new RangeError('d_min must be above 0.');
  const R = transpose(inv3(s.lattice)); // rows a*, b*, c* (no 2 pi)
  const gMax = 1 / dMin;
  const lim = s.lattice.map((r) => Math.floor(gMax * Math.hypot(r[0], r[1], r[2]) + 1e-9));
  const els = [...new Set(s.species)];
  const out: Reflection[] = [];
  for (let h = -lim[0]!; h <= lim[0]!; h++)
    for (let k = -lim[1]!; k <= lim[1]!; k++)
      for (let l = -lim[2]!; l <= lim[2]!; l++) {
        const g = [0, 1, 2].map((j) => h * R[0][j]! + k * R[1][j]! + l * R[2][j]!);
        const gl = Math.hypot(g[0]!, g[1]!, g[2]!);
        if (gl > gMax + 1e-12) continue;
        const s2 = (gl / 2) ** 2;
        const f = new Map(els.map((el) => [el, atomicScatteringFactor(el, s2)]));
        let re = 0;
        let im = 0;
        s.frac.forEach((x, j) => {
          const fj = f.get(s.species[j]!)!;
          const ph = 2 * Math.PI * (h * x[0] + k * x[1] + l * x[2]);
          re += fj * Math.cos(ph);
          im += fj * Math.sin(ph);
        });
        const amp = Math.hypot(re, im);
        out.push({
          hkl: [h, k, l],
          d: gl > 0 ? 1 / gl : Infinity,
          re,
          im,
          amp,
          phaseDeg: amp > 1e-9 ? (Math.atan2(im, re) * 180) / Math.PI : 0,
        });
      }
  return out.sort((a, b) => b.d - a.d || b.amp - a.amp);
}

/**
 * A map on an n0 x n1 x n2 grid (x fastest, as VASP writes CHGCAR) from the reflections: the electron density
 * rho(r) = (1/V) sum F exp(-2 pi i h.r) in electrons per cubic Angstrom, or the Patterson function
 * P(u) = (1/V) sum |F|^2 cos(2 pi h.u). The sum is done one axis at a time, so it costs about
 * reflections x (n0 + n1 + n2) rather than reflections x points.
 */
export function fourierMap(
  lattice: Mat3,
  refl: readonly Reflection[],
  grid: readonly [number, number, number],
  kind: 'density' | 'patterson',
): Float64Array {
  const [n0, n1, n2] = grid;
  const V = cellVolume(lattice);
  // coefficients: density uses conj(F) so that rho = (1/V) sum conj(F) exp(+2 pi i h.r); Patterson uses |F|^2
  const coef = new Map<string, { re: number; im: number }>();
  for (const r of refl) {
    const c = kind === 'density' ? { re: r.re, im: -r.im } : { re: r.amp * r.amp, im: 0 };
    coef.set(r.hkl.join(','), c);
  }
  const hs = [...new Set(refl.map((r) => r.hkl[0]))];
  const out = new Float64Array(n0 * n1 * n2);
  // stage 1: for each (h, k), sum over l into z
  const byHK = new Map<string, { h: number; k: number; terms: { l: number; re: number; im: number }[] }>();
  for (const r of refl) {
    const key = `${r.hkl[0]},${r.hkl[1]}`;
    if (!byHK.has(key)) byHK.set(key, { h: r.hkl[0], k: r.hkl[1], terms: [] });
    const c = coef.get(r.hkl.join(','))!;
    byHK.get(key)!.terms.push({ l: r.hkl[2], ...c });
  }
  const tw = (n: number, m: number) => {
    const a = (2 * Math.PI * m) / n;
    return [Math.cos(a), Math.sin(a)] as const;
  };
  for (const h of hs) {
    // B[y][z] for this h
    const bRe = new Float64Array(n1 * n2);
    const bIm = new Float64Array(n1 * n2);
    for (const { h: hh, k, terms } of byHK.values()) {
      if (hh !== h) continue;
      const aRe = new Float64Array(n2);
      const aIm = new Float64Array(n2);
      for (let z = 0; z < n2; z++)
        for (const t of terms) {
          const [c, s] = tw(n2, (((t.l * z) % n2) + n2) % n2);
          aRe[z] = aRe[z]! + t.re * c - t.im * s;
          aIm[z] = aIm[z]! + t.re * s + t.im * c;
        }
      for (let y = 0; y < n1; y++) {
        const [c, s] = tw(n1, (((k * y) % n1) + n1) % n1);
        for (let z = 0; z < n2; z++) {
          bRe[y * n2 + z] = bRe[y * n2 + z]! + aRe[z]! * c - aIm[z]! * s;
          bIm[y * n2 + z] = bIm[y * n2 + z]! + aRe[z]! * s + aIm[z]! * c;
        }
      }
    }
    for (let x = 0; x < n0; x++) {
      const [c, s] = tw(n0, (((h * x) % n0) + n0) % n0);
      for (let y = 0; y < n1; y++)
        for (let z = 0; z < n2; z++)
          out[x + n0 * (y + n1 * z)] =
            out[x + n0 * (y + n1 * z)]! + bRe[y * n2 + z]! * c - bIm[y * n2 + z]! * s;
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = out[i]! / V;
  return out;
}

export interface Peak {
  /** Fractional position, refined between grid points by a parabola along each axis. */
  frac: Vec3;
  value: number;
}

/**
 * The highest local maxima of a periodic map (x fastest), each higher than its 26 neighbours, highest first, at
 * most `max`, and at least `minRel` of the highest value.
 */
export function findPeaks(
  values: ArrayLike<number>,
  grid: readonly [number, number, number],
  max = 30,
  minRel = 0.05,
): Peak[] {
  const [n0, n1, n2] = grid;
  const at = (x: number, y: number, z: number) =>
    values[(((x % n0) + n0) % n0) + n0 * ((((y % n1) + n1) % n1) + n1 * (((z % n2) + n2) % n2))]!;
  let top = -Infinity;
  for (let i = 0; i < values.length; i++) top = Math.max(top, values[i]!);
  const found: Peak[] = [];
  for (let z = 0; z < n2; z++)
    for (let y = 0; y < n1; y++)
      for (let x = 0; x < n0; x++) {
        const v = at(x, y, z);
        if (top > 0 && v < minRel * top) continue;
        let isMax = true;
        for (let dz = -1; dz <= 1 && isMax; dz++)
          for (let dy = -1; dy <= 1 && isMax; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              if (!dx && !dy && !dz) continue;
              const w = at(x + dx, y + dy, z + dz);
              // ties go to the first point in grid order, so a flat top gives one peak
              const earlier = dz < 0 || (dz === 0 && (dy < 0 || (dy === 0 && dx < 0)));
              if (w > v || (w === v && earlier)) {
                isMax = false;
                break;
              }
            }
        if (!isMax) continue;
        const refine = (m: number, c: number, p: number) => {
          const den = m - 2 * c + p;
          return den < 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (m - p)) / den)) : 0;
        };
        const ox = refine(at(x - 1, y, z), v, at(x + 1, y, z));
        const oy = refine(at(x, y - 1, z), v, at(x, y + 1, z));
        const oz = refine(at(x, y, z - 1), v, at(x, y, z + 1));
        const w = (q: number) => {
          const t = q - Math.floor(q);
          return t > 1 - 1e-9 ? 0 : t;
        };
        found.push({ frac: [w((x + ox) / n0), w((y + oy) / n1), w((z + oz) / n2)], value: v });
      }
  return found.sort((a, b) => b.value - a.value).slice(0, max);
}
