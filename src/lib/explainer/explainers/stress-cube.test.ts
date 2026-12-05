// E4 numbers: sigma = C e for the cubic test tensor (C11 168.4, C12 121.4, C44 75.4 GPa), and the traction on face j is
// column j of sigma, so T(n) = sigma n for the unit normals.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { C_CUBIC, stress, traction } from './stress-cube';

const ref = JSON.parse(readFileSync('tests/reference/elastic_reference.json', 'utf8')) as {
  cases: Record<string, { voigt_GPa: number[][] }>;
};

describe('stress-cube numbers', () => {
  it('uses the cubic golden tensor', () => expect(C_CUBIC).toEqual(ref.cases.cubic!.voigt_GPa));
  it('a 1 percent stretch: 1.684 GPa along x, 1.214 GPa sideways, no shear', () => {
    const s = stress('stretch', 1);
    expect(s[0]![0]).toBeCloseTo(1.684, 9);
    expect(s[1]![1]).toBeCloseTo(1.214, 9);
    expect(s[2]![2]).toBeCloseTo(1.214, 9);
    expect(s[0]![1]).toBe(0);
  });
  it('a 1 percent engineering shear in xy: sigma_xy = C44 e6 = 0.754 GPa, symmetric', () => {
    const s = stress('shear', 1);
    expect(s[0]![1]).toBeCloseTo(0.754, 9);
    expect(s[1]![0]).toBeCloseTo(0.754, 9);
    expect(s[0]![0]).toBe(0);
  });
  it('the traction on face j is sigma times its normal', () => {
    const s = stress('stretch', 0.7);
    for (let j = 0; j < 3; j++) {
      const n = [0, 0, 0];
      n[j] = 1;
      const t = traction(s, j);
      for (let i = 0; i < 3; i++)
        expect(t[i]).toBeCloseTo(
          s[i]!.reduce((a, v, k) => a + v * n[k]!, 0),
          12,
        );
    }
  });
});
