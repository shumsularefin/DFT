// E32 numbers: S is the inverse of C, and the directional Young's modulus of the cubic test tensor along [100] is
// 1/S11 and along [111] follows the cubic closed form 1/E = S11 - 2 (S11 - S12 - S44/2) / 3 (S-158).
import { describe, expect, it } from 'vitest';
import { C_CUBIC } from './stress-cube';
import { S_CUBIC, young } from './elastic-tensor';

describe('elastic-tensor numbers', () => {
  it('S C = I', () => {
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++)
        expect(S_CUBIC[i]!.reduce((s, v, k) => s + v * C_CUBIC[k]![j]!, 0)).toBeCloseTo(i === j ? 1 : 0, 12);
  });
  it('E along [100] and [111]: about 67 and 191 GPa', () => {
    const [s11, s12, s44] = [S_CUBIC[0]![0]!, S_CUBIC[0]![1]!, S_CUBIC[3]![3]!];
    expect(young([1, 0, 0])).toBeCloseTo(1 / s11, 9);
    expect(young([1, 1, 1])).toBeCloseTo(1 / (s11 - (2 * (s11 - s12 - s44 / 2)) / 3), 9);
    expect(Math.round(young([1, 0, 0]))).toBe(67);
    expect(Math.round(young([1, 1, 1]))).toBe(191);
  });
});
