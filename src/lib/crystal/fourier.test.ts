// @source S-180 (structure factor; rock salt: F(h k l all even) = 4 (f_Na + f_Cl), F(h k l all odd) =
// 4 (f_Na - f_Cl), mixed parity 0), S-184 (Fourier synthesis and Patterson function: density peaks at the atoms,
// Patterson peaks at the vectors between atoms, the (000) term carries the electron count)
import { describe, expect, it } from 'vitest';
import { findPeaks, fourierMap, structureFactors } from './fourier';
import { atomicScatteringFactor } from './xrd';
import type { Structure, Vec3 } from './types';

const nacl: Structure = {
  lattice: [
    [5.64, 0, 0],
    [0, 5.64, 0],
    [0, 0, 5.64],
  ],
  species: ['Na', 'Na', 'Na', 'Na', 'Cl', 'Cl', 'Cl', 'Cl'],
  frac: [
    [0, 0, 0],
    [0, 0.5, 0.5],
    [0.5, 0, 0.5],
    [0.5, 0.5, 0],
    [0.5, 0.5, 0.5],
    [0.5, 0, 0],
    [0, 0.5, 0],
    [0, 0, 0.5],
  ],
};
const find = (r: ReturnType<typeof structureFactors>, hkl: Vec3) =>
  r.find((x) => x.hkl.join() === hkl.join())!;
const fAt = (el: string, d: number) => atomicScatteringFactor(el, (1 / (2 * d)) ** 2);

describe('structure factors', () => {
  const r = structureFactors(nacl, 1.0);
  it('gives F(000) = the electrons in the cell, 4 x (11 + 17)', () => {
    expect(r[0]!.hkl).toEqual([0, 0, 0]);
    expect(r[0]!.amp).toBeCloseTo(112, 9);
  });
  it('follows the rock salt rules: all even 4 (f_Na + f_Cl), all odd 4 (f_Na - f_Cl), mixed 0', () => {
    const d200 = 5.64 / 2;
    expect(find(r, [2, 0, 0]).re).toBeCloseTo(4 * (fAt('Na', d200) + fAt('Cl', d200)), 9);
    const d111 = 5.64 / Math.sqrt(3);
    expect(find(r, [1, 1, 1]).re).toBeCloseTo(4 * (fAt('Na', d111) - fAt('Cl', d111)), 9);
    expect(find(r, [1, 1, 1]).phaseDeg).toBeCloseTo(180, 6);
    expect(find(r, [1, 0, 0]).amp).toBeCloseTo(0, 9);
    expect(find(r, [2, 1, 0]).amp).toBeCloseTo(0, 9);
  });
  it('keeps only reflections with d >= d_min, both members of each Friedel pair', () => {
    expect(r.every((x) => x.d >= 1.0 - 1e-12)).toBe(true);
    expect(find(r, [-1, -1, -1]).re).toBeCloseTo(find(r, [1, 1, 1]).re, 12);
    expect(find(r, [-1, -1, -1]).im).toBeCloseTo(-find(r, [1, 1, 1]).im, 12);
  });
});

describe('Fourier and Patterson maps', () => {
  const r = structureFactors(nacl, 0.7);
  const grid = [24, 24, 24] as const;
  it('puts the density on the atoms, Cl highest, and keeps the electron count', () => {
    const rho = fourierMap(nacl.lattice, r, grid, 'density');
    const V = 5.64 ** 3;
    const total = (rho.reduce((a, b) => a + b, 0) * V) / rho.length;
    expect(total).toBeCloseTo(112, 6);
    const peaks = findPeaks(rho, grid, 8, 0.2);
    expect(peaks).toHaveLength(8);
    // the four highest are Cl (17 electrons), at a (1/2 0 0)-type position
    for (const p of peaks.slice(0, 4))
      expect(p.frac.filter((x) => Math.abs(x - 0.5) < 1e-6).length % 2).toBe(1);
  });
  it('puts the Patterson peaks at the vectors between atoms: the fcc translations, then (1/2 0 0)', () => {
    const P = fourierMap(nacl.lattice, r, grid, 'patterson');
    const peaks = findPeaks(P, grid, 8, 0.1);
    const halves = (f: Vec3) => f.filter((x) => Math.abs(x - 0.5) < 1e-6).length;
    // the origin and the three face centres: every atom maps on an atom of its own kind, so they are equal
    expect(peaks.slice(0, 4).map((p) => halves(p.frac) % 2)).toEqual([0, 0, 0, 0]);
    expect(peaks[0]!.frac).toEqual([0, 0, 0]);
    for (const p of peaks.slice(1, 4)) expect(p.value).toBeCloseTo(peaks[0]!.value, 6);
    // the Na-Cl vectors, (1/2 0 0) and the body centre, are lower
    expect(halves(peaks[4]!.frac) % 2).toBe(1);
    expect(peaks[4]!.value).toBeLessThan(peaks[0]!.value * 0.95);
  });
});

describe('peak search', () => {
  it('finds two Gaussian blobs, refined between grid points, the taller first', () => {
    const n = 20;
    const g = new Float64Array(n * n * n);
    const blob = (c: Vec3, h: number, x: number, y: number, z: number) => {
      const d = [x / n - c[0], y / n - c[1], z / n - c[2]].map((t) => t - Math.round(t));
      return h * Math.exp(-(d[0]! ** 2 + d[1]! ** 2 + d[2]! ** 2) / (2 * 0.04 ** 2));
    };
    for (let z = 0; z < n; z++)
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++)
          g[x + n * (y + n * z)] = blob([0.26, 0.5, 0.5], 2, x, y, z) + blob([0.98, 0.1, 0.75], 1, x, y, z);
    const p = findPeaks(g, [n, n, n], 5, 0.1);
    expect(p).toHaveLength(2);
    expect(p[0]!.frac[0]).toBeCloseTo(0.26, 2);
    expect(p[1]!.frac[0]).toBeCloseTo(0.98, 2);
    expect(p[1]!.frac[2]).toBeCloseTo(0.75, 2);
  });
});
