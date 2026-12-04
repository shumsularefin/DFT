// Powder X-ray diffraction pattern (D-140).
// @source S-180 (De Graef and McHenry, Structure of Materials, ch. 11-12: structure factor and Lorentz-polarisation
// factor) and S-034 (pymatgen XRDCalculator; the a_i, b_i scattering parameters and the wavelengths in
// src/data/xrd-scattering.json are copied from pymatgen by scripts/reference/gen_xrd_reference.py).
//   s = sin(theta) / lambda = |g| / 2 with g the crystallographic reciprocal vector (no 2 pi),
//   f(s) = Z - 41.78214 s^2 sum_i a_i exp(-b_i s^2),
//   F(hkl) = sum_j f_j exp(2 pi i (h x_j + k y_j + l z_j)),
//   I = |F|^2 (1 + cos^2 2theta) / (sin^2 theta cos theta).
// Every reciprocal lattice point inside the limiting sphere is summed, so multiplicities come out by themselves;
// reflections at the same angle (within 1e-5 degrees) are merged. No temperature factor (B = 0), full occupancy.
import table from '../../data/xrd-scattering.json';
import { atomicNumber } from './elements';
import { inv3, transpose } from './linalg';
import type { Structure, Vec3 } from './types';

const PARAMS = table.params as unknown as Record<string, [number, number][]>;
export const XRD_WAVELENGTHS = table.wavelengths as Record<string, number>;

export interface XrdPeak {
  twoTheta: number;
  intensity: number;
  d: number;
  /** Families of equivalent indices in this peak: representative (h, k, l) and how many reflections it holds. */
  families: { hkl: Vec3; multiplicity: number }[];
}

const TOL = 1e-5; // degrees, pymatgen TWO_THETA_TOL
const MIN_SCALED = 1e-3; // percent, pymatgen SCALED_INTENSITY_TOL

/** pymatgen Lattice.is_hexagonal: a = b within 0.01 A, two angles at 90 and one at 120 within 5 degrees. */
function isHexagonal(s: Structure): boolean {
  const len = (v: readonly number[]) => Math.hypot(v[0]!, v[1]!, v[2]!);
  const ang = (u: readonly number[], v: readonly number[]) =>
    (Math.acos((u[0]! * v[0]! + u[1]! * v[1]! + u[2]! * v[2]!) / (len(u) * len(v))) * 180) / Math.PI;
  const [a, b, c] = s.lattice;
  const angles = [ang(b, c), ang(a, c), ang(a, b)];
  const lens = [len(a), len(b), len(c)];
  return [0, 1, 2].some((i) => {
    const [j, k] = [0, 1, 2].filter((x) => x !== i) as [number, number];
    return (
      (Math.abs(angles[i]! - 120) < 5 || Math.abs(angles[i]! - 60) < 5) &&
      Math.abs(angles[j]! - 90) < 5 &&
      Math.abs(angles[k]! - 90) < 5 &&
      Math.abs(lens[j]! - lens[k]!) < 0.01
    );
  });
}

/**
 * Families of Miller indices that are permutations of each other up to sign (pymatgen get_unique_families). In a
 * hexagonal cell the permutation is over the four Miller-Bravais indices (h, k, i = -h-k, l), as in pymatgen.
 */
function families(hkls: Vec3[], hex: boolean): { hkl: Vec3; multiplicity: number }[] {
  const groups: Vec3[][] = [];
  const key = (h: Vec3) =>
    (hex ? [h[0], h[1], -h[0] - h[1], h[2]] : [...h])
      .map(Math.abs)
      .sort((a, b) => a - b)
      .join(',');
  const byKey = new Map<string, Vec3[]>();
  for (const h of hkls) {
    const k = key(h);
    if (!byKey.has(k)) {
      byKey.set(k, []);
      groups.push(byKey.get(k)!);
    }
    byKey.get(k)!.push(h);
  }
  const gt = (a: Vec3, b: Vec3) =>
    a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2])));
  return groups.map((g) => ({ hkl: g.reduce((m, h) => (gt(h, m) ? h : m)), multiplicity: g.length }));
}

/** X-ray atomic scattering factor f(s) in electrons, s = sin(theta) / lambda (1/A); f(0) = Z. */
export function atomicScatteringFactor(el: string, s2: number): number {
  const z = atomicNumber(el);
  const c = PARAMS[el];
  if (z === undefined || !c) throw new Error(`No X-ray scattering factors for ${el}.`);
  return z - 41.78214 * s2 * c.reduce((a, [ai, bi]) => a + ai * Math.exp(-bi * s2), 0);
}

export function xrdPattern(s: Structure, wavelength: number, twoThetaMax = 90): XrdPeak[] {
  if (!(wavelength > 0)) throw new Error('The wavelength must be positive.');
  const missing = [...new Set(s.species)].filter((e) => !PARAMS[e] || atomicNumber(e) === undefined);
  if (missing.length) throw new Error(`No X-ray scattering factors for ${missing.join(', ')}.`);
  const maxR = (2 * Math.sin(((twoThetaMax / 2) * Math.PI) / 180)) / wavelength;
  const R = transpose(inv3(s.lattice)); // rows: a*, b*, c* (crystallographic, no 2 pi)
  const lim = s.lattice.map((r) => Math.floor(maxR * Math.hypot(r[0], r[1], r[2]) + 1e-9));
  const groups = [...new Set(s.species)].map((el) => ({
    el,
    sites: s.frac.filter((_, i) => s.species[i] === el),
  }));
  const hex = isHexagonal(s);
  const bins = new Map<number, { I: number; tt: number; d: number; hkls: Vec3[] }>();
  for (let h = -lim[0]!; h <= lim[0]!; h++)
    for (let k = -lim[1]!; k <= lim[1]!; k++)
      for (let l = -lim[2]!; l <= lim[2]!; l++) {
        // one of each Friedel pair (I(-g) = I(g)); the factor 2 cancels in the scaled pattern
        if (!(h > 0 || (h === 0 && k > 0) || (h === 0 && k === 0 && l > 0))) continue;
        const g = [0, 1, 2].map((j) => h * R[0][j]! + k * R[1][j]! + l * R[2][j]!);
        const gl = Math.hypot(g[0]!, g[1]!, g[2]!);
        if (gl > maxR + 1e-12) continue;
        const theta = Math.asin(Math.min(1, (wavelength * gl) / 2));
        const s2 = (gl / 2) ** 2;
        let re = 0;
        let im = 0;
        for (const gr of groups) {
          const f = atomicScatteringFactor(gr.el, s2);
          for (const x of gr.sites) {
            const ph = 2 * Math.PI * (h * x[0] + k * x[1] + l * x[2]);
            re += f * Math.cos(ph);
            im += f * Math.sin(ph);
          }
        }
        const lp = (1 + Math.cos(2 * theta) ** 2) / (Math.sin(theta) ** 2 * Math.cos(theta));
        const I = (re * re + im * im) * lp;
        const tt = (2 * theta * 180) / Math.PI;
        const key = Math.round(tt / TOL);
        const b = bins.get(key);
        const pair: Vec3[] = [
          [h, k, l],
          [-h, -k, -l],
        ];
        if (b) {
          b.I += I;
          b.hkls.push(...pair);
        } else bins.set(key, { I, tt, d: 1 / gl, hkls: pair });
      }
  const all = [...bins.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
  const max = Math.max(...all.map((b) => b.I), 0);
  if (!(max > 0)) return [];
  return all
    .filter((b) => (b.I / max) * 100 > MIN_SCALED)
    .map((b) => ({ twoTheta: b.tt, intensity: (b.I / max) * 100, d: b.d, families: families(b.hkls, hex) }));
}
