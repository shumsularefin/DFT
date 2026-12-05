// E12 numbers: the counts are exact powers, the memory is 8 bytes a number, and the narration says what they say.
import { describe, expect, it } from 'vitest';
import { formatBig } from '../../physics/combinatorics';
import { explainer, gridNumbers, lineNumbers, memory } from './exponential-wall';

describe('exponential-wall numbers', () => {
  it('a line, a grid and a cube of 6 points per axis hold 6, 36 and 216 numbers', () => {
    expect([1, 2, 3].map((n) => lineNumbers(n, 6))).toEqual([6n, 36n, 216n]);
  });
  it('N electrons in 3D need M^(3N) numbers; each one more multiplies by M^3', () => {
    expect(gridNumbers(1, 10)).toBe(1000n);
    expect(gridNumbers(10, 10)).toBe(10n ** 30n);
    expect(gridNumbers(4, 7) / gridNumbers(3, 7)).toBe(343n);
  });
  it('memory is 8 bytes per number', () => {
    expect(memory(10, 10)).toBe(8n * 10n ** 30n);
  });
  it('narration numbers match', () => {
    const text = explainer.beats.map((b) => b.narration).join(' ');
    for (const n of [6, 36, 216]) expect(text).toContain(`${n} numbers`);
    expect(formatBig(gridNumbers(10, 10))).toBe('1.000 x 10^30');
    expect(text).toContain('10^30 numbers: 8 x 10^30 bytes');
  });
});
