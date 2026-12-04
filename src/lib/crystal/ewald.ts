// Electrostatic (Madelung) energy of point charges in a periodic crystal by the Ewald sum (D-152, VESTA's Madelung
// energy): the charges given per element (formal oxidation states), the energy per cell in eV, and the Madelung
// constant of a binary crystal referred to its shortest cation-anion distance.
// @source S-184 (Ewald summation: E = E_real + E_reciprocal + E_self + E_background,
//   E_real = (1/2) sum_{i,j,n}' q_i q_j erfc(eta r) / r,
//   E_recip = (2 pi / V) sum_{G != 0} exp(-G^2 / 4 eta^2) / G^2 |sum_j q_j exp(i G.r_j)|^2,
//   E_self = -(eta / sqrt pi) sum_j q_j^2, E_background = -(pi / 2 V eta^2) (sum_j q_j)^2, in units of e^2 / A,
//   times 14.399645 eV A per e^2), S-050 (Madelung constants: NaCl 1.747565, CsCl 1.762675, zinc blende 1.6381)
import { cellVolume, reciprocalLattice } from './lattice';
import type { Mat3, Vec3 } from './types';

/** e^2 / (4 pi eps0) in eV Angstrom (CODATA 2018 values). */
export const COULOMB_EV_A = 14.399645;

/** Complementary error function, |error| below 1.2e-7 (Numerical Recipes erfcc, S-068). */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? r : 2 - r;
}

export interface EwaldResult {
  /** Total electrostatic energy of one cell, eV. */
  energy: number;
  real: number;
  reciprocal: number;
  self: number;
  /** Correction for a cell that is not neutral (a uniform background), eV; 0 when neutral. */
  background: number;
  /** Net charge of the cell, e. */
  netCharge: number;
  /** Energy of each atom (its share of the sum, eV): the site potential times half its charge. */
  perAtom: number[];
}

/** Ewald sum of point charges `q` (units of e) at fractional positions in the cell. */
export function ewaldEnergy(
  lattice: Mat3,
  frac: readonly Vec3[],
  q: readonly number[],
  accuracy = 1e-8,
): EwaldResult {
  const n = frac.length;
  if (!n || q.length !== n) throw new RangeError('One charge per atom is needed.');
  const V = cellVolume(lattice);
  const cart = frac.map((f) =>
    [0, 1, 2].map((c) => f[0] * lattice[0][c]! + f[1] * lattice[1][c]! + f[2] * lattice[2][c]!),
  );
  // eta balances the real and reciprocal sums (as pymatgen's default: sqrt(pi) (N / V^2)^(1/3))
  const eta = Math.sqrt(Math.PI) * Math.cbrt(n / (V * V));
  const p = Math.log(1 / accuracy);
  const rMax = Math.sqrt(p) / eta;
  const gMax = 2 * eta * Math.sqrt(p);
  const perAtom = new Array<number>(n).fill(0);
  // real space
  const span = lattice.map((_, k) => {
    const rec = reciprocalLattice(lattice)[k]!;
    return Math.ceil((rMax * Math.hypot(rec[0], rec[1], rec[2])) / (2 * Math.PI)) + 1;
  });
  let real = 0;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      for (let a = -span[0]!; a <= span[0]!; a++)
        for (let b = -span[1]!; b <= span[1]!; b++)
          for (let c = -span[2]!; c <= span[2]!; c++) {
            if (i === j && !a && !b && !c) continue;
            const d = [0, 1, 2].map(
              (k) =>
                cart[j]![k]! + a * lattice[0][k]! + b * lattice[1][k]! + c * lattice[2][k]! - cart[i]![k]!,
            );
            const r = Math.hypot(d[0]!, d[1]!, d[2]!);
            if (r > rMax) continue;
            const e = (0.5 * q[i]! * q[j]! * erfc(eta * r)) / r;
            real += e;
            perAtom[i]! += e;
          }
  // reciprocal space
  const B = reciprocalLattice(lattice);
  const gspan = B.map((_, k) => Math.ceil((gMax * Math.hypot(...lattice[k]!)) / (2 * Math.PI)) + 1);
  let reciprocal = 0;
  for (let h = -gspan[0]!; h <= gspan[0]!; h++)
    for (let k = -gspan[1]!; k <= gspan[1]!; k++)
      for (let l = -gspan[2]!; l <= gspan[2]!; l++) {
        if (!h && !k && !l) continue;
        const G = [0, 1, 2].map((c) => h * B[0][c]! + k * B[1][c]! + l * B[2][c]!);
        const g2 = G[0]! ** 2 + G[1]! ** 2 + G[2]! ** 2;
        if (g2 > gMax * gMax) continue;
        const pre = ((2 * Math.PI) / V) * (Math.exp(-g2 / (4 * eta * eta)) / g2);
        let sRe = 0;
        let sIm = 0;
        const ph = cart.map((x) => G[0]! * x[0]! + G[1]! * x[1]! + G[2]! * x[2]!);
        for (let j = 0; j < n; j++) {
          sRe += q[j]! * Math.cos(ph[j]!);
          sIm += q[j]! * Math.sin(ph[j]!);
        }
        reciprocal += pre * (sRe * sRe + sIm * sIm);
        // per atom: q_i Re(exp(-i G.r_i) S(G))
        for (let i = 0; i < n; i++)
          perAtom[i]! += pre * q[i]! * (Math.cos(ph[i]!) * sRe + Math.sin(ph[i]!) * sIm);
      }
  let self = 0;
  for (let i = 0; i < n; i++) {
    const e = (-eta / Math.sqrt(Math.PI)) * q[i]! ** 2;
    self += e;
    perAtom[i]! += e;
  }
  const net = q.reduce((a, b) => a + b, 0);
  const background = Math.abs(net) < 1e-12 ? 0 : (-Math.PI / (2 * V * eta * eta)) * net * net;
  for (let i = 0; i < n; i++) perAtom[i]! += background / n;
  const k = COULOMB_EV_A;
  return {
    energy: k * (real + reciprocal + self + background),
    real: k * real,
    reciprocal: k * reciprocal,
    self: k * self,
    background: k * background,
    netCharge: net,
    perAtom: perAtom.map((x) => k * x),
  };
}

/**
 * Madelung constant of an AB ionic crystal (one positive and one negative charge of equal size, in equal numbers):
 * alpha = -E r0 / (N z^2 k), with r0 the shortest distance between a positive and a negative ion, N the number of
 * formula units in the cell and z the charge. Null for any other set of charges.
 */
export function madelungConstant(
  lattice: Mat3,
  frac: readonly Vec3[],
  q: readonly number[],
  energyEv: number,
): number | null {
  const pos = [...new Set(q.filter((x) => x > 0))];
  const neg = [...new Set(q.filter((x) => x < 0))];
  if (pos.length !== 1 || neg.length !== 1 || q.some((x) => x === 0)) return null;
  const np = q.filter((x) => x > 0).length;
  const nn = q.filter((x) => x < 0).length;
  if (np !== nn || Math.abs(pos[0]! + neg[0]!) > 1e-9) return null;
  const cart = frac.map((f) =>
    [0, 1, 2].map((c) => f[0] * lattice[0][c]! + f[1] * lattice[1][c]! + f[2] * lattice[2][c]!),
  );
  let r0 = Infinity;
  for (let i = 0; i < frac.length; i++)
    for (let j = 0; j < frac.length; j++) {
      if (!(q[i]! > 0 && q[j]! < 0)) continue;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (let c = -1; c <= 1; c++) {
            const d = [0, 1, 2].map(
              (k) =>
                cart[j]![k]! + a * lattice[0][k]! + b * lattice[1][k]! + c * lattice[2][k]! - cart[i]![k]!,
            );
            r0 = Math.min(r0, Math.hypot(d[0]!, d[1]!, d[2]!));
          }
    }
  return (-energyEv * r0) / (np * pos[0]! * pos[0]! * COULOMB_EV_A);
}
