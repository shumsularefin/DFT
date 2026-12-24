// E28 numbers: the G = 0 coefficient is the average density (6 electrons in 16 square Angstrom), the transform keeps
// everything (Parseval), the transform back on the grid returns the samples, and the narrated cutoff shares.
import { describe, expect, it } from 'vitest';
import { A, density, kept, keptShare, rebuilt, rebuiltGrid, transform } from './fft-grid';

describe('fft-grid numbers', () => {
  it('c(0) is the average density, 6 / 16 = 0.375 per square Angstrom', () => {
    expect(transform(16).c.find((k) => !k.m && !k.n)!.re).toBeCloseTo(0.375, 9);
  });
  it('Parseval: sum |c|^2 is the mean of rho^2 on the grid', () => {
    const { grid, c } = transform(8);
    const lhs = c.reduce((s, k) => s + k.re * k.re + k.im * k.im, 0);
    const rhs = grid.reduce((s, v) => s + v * v, 0) / grid.length;
    expect(lhs).toBeCloseTo(rhs, 10);
  });
  it('the series through all coefficients returns the grid samples', () => {
    const N = 8;
    const { c } = transform(N);
    for (const [i, j] of [
      [0, 0],
      [3, 5],
      [4, 4],
    ])
      expect(rebuilt(c, (A * i!) / N, (A * j!) / N)).toBeCloseTo(density((A * i!) / N, (A * j!) / N), 9);
  });
  it('the narrated cutoffs: 13 coefficients and 89.4 percent at radius 2, 81 and above 99.99 percent at radius 5', () => {
    expect(kept(16, 2)).toHaveLength(13);
    expect(Math.round(1000 * keptShare(16, 2)) / 10).toBe(89.4);
    expect(kept(16, 5)).toHaveLength(81);
    expect(keptShare(16, 5)).toBeGreaterThan(0.9999);
  });
  it('the sheet drawn is the series through the kept coefficients', () => {
    const cs = kept(16, 2);
    const z = rebuiltGrid(16, cs, () => 1);
    for (const [i, j] of [
      [0, 0],
      [3, 11],
      [8, 8],
    ])
      expect(z[i! + 16 * j!]!).toBeCloseTo(rebuilt(cs, (A * i!) / 16, (A * j!) / 16), 10);
  });
});
