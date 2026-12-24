// E18 against S-049: the Fourier series of a periodic Gaussian converges to it; the cutoff energy is hbar^2 G_max^2 / 2m (S-031).
import { describe, expect, it } from 'vitest';
import { HBAR2_OVER_2M_EV_A2 } from '../../physics/constants';
import {
  A,
  N_MAX,
  coefficient,
  encutFor,
  explainer,
  growingSum,
  maxError,
  partialSum,
  target,
  waveCount,
} from './fourier-build';

describe('Fourier build numbers', () => {
  it('the G = 0 coefficient is the cell average of the target', () => {
    let s = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) s += target(-A / 2 + (A * (i + 0.5)) / n, 0.5);
    expect(coefficient(0, 0.5)).toBeCloseTo(s / n, 10);
  });
  it('the full series reproduces the target', () => {
    for (const x of [0, 0.4, 2.9]) expect(partialSum(x, 60, 0.3)).toBeCloseTo(target(x, 0.3), 10);
  });
  it('the sum on its way is the old sum, then the new one, and halfway it is their mean', () => {
    for (const x of [0, 0.7, 2.2]) {
      const [a, b] = [partialSum(x, 3, 0.3), partialSum(x, 4, 0.3)];
      expect(growingSum(x, 3, 0.3)).toBeCloseTo(a, 12);
      expect(growingSum(x, 4, 0.3)).toBeCloseTo(b, 12);
      expect(growingSum(x, 3.5, 0.3)).toBeCloseTo((a + b) / 2, 12);
    }
  });
  it('the error falls as waves are added and a sharper bump converges more slowly', () => {
    expect(maxError(4, 0.6)).toBeLessThan(maxError(2, 0.6));
    expect(maxError(N_MAX, 0.3)).toBeLessThan(1e-3);
    expect(maxError(N_MAX, 0.12)).toBeGreaterThan(0.1);
  });
  it('ENCUT is hbar^2 G_max^2 / 2m and the wave count is 2 n + 1', () => {
    expect(encutFor(1)).toBeCloseTo(HBAR2_OVER_2M_EV_A2 * ((2 * Math.PI) / A) ** 2, 12);
    expect(waveCount(N_MAX)).toBe(25);
  });
  it('narration numbers match the library', () => {
    const more = explainer.beats.find((b) => b.id === 'more')!.narration;
    expect(more).toContain(`${waveCount(N_MAX)} waves`);
    expect(more).toContain(`${encutFor(N_MAX).toFixed(0)} eV`);
  });
});
