// E26 numbers: the nearest levels and their filling under Gaussian and Fermi-Dirac smearing, the levels on the Fermi
// level half full, and the electron count fixed at 12 for these symmetric schemes.
import { describe, expect, it } from 'vitest';
import { electrons, explainer, LEVELS, occupations } from './smearing-levels';

describe('smearing-levels numbers', () => {
  it('the levels: two on the Fermi level, the nearest others 0.52 eV away', () => {
    expect(LEVELS.filter((e) => Math.abs(e) < 1e-12)).toHaveLength(2);
    expect(-2 * Math.cos((5 * Math.PI) / 12)).toBeCloseTo(-0.518, 3);
  });
  it('the narrated fillings', () => {
    const near = LEVELS.findIndex((e) => Math.abs(e + 0.5176) < 1e-3);
    const g = occupations('gaussian', 0.4)[near]!;
    const f = occupations('fermi', 0.4)[near]!;
    expect(Math.round(100 * g)).toBe(97);
    expect(Math.round(100 * f)).toBe(78);
    expect(occupations('gaussian', 0.01)[6]).toBeCloseTo(0.5, 12);
  });
  it('the count stays 12 at every sigma', () => {
    for (const s of [0.01, 0.1, 0.4, 0.8]) {
      expect(electrons(occupations('gaussian', s))).toBeCloseTo(12, 9);
      expect(electrons(occupations('fermi', s))).toBeCloseTo(12, 9);
    }
  });
  it('is marked as a model band', () => {
    expect(explainer.badge).toBe('toy-model');
    expect(explainer.banner).toContain('not a real metal');
  });
});
