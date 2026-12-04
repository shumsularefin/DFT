import { describe, expect, it } from 'vitest';

import { parseFaces } from './crystalShape';

describe('crystal shape faces as typed (D-168)', () => {
  it('reads "h k l distance" lines, skipping blank and # lines', () => {
    expect(parseFaces('1 0 0 1\n\n# a comment\n-1 1 1, 1.25\n')).toEqual([
      { hkl: [1, 0, 0], d: 1 },
      { hkl: [-1, 1, 1], d: 1.25 },
    ]);
  });

  it('refuses missing numbers, fractional indices, 0 0 0 and distances that are not positive', () => {
    expect(() => parseFaces('1 0 0')).toThrow(/Line 1/);
    expect(() => parseFaces('1 0.5 0 1')).toThrow(/whole-number/);
    expect(() => parseFaces('0 0 0 1')).toThrow(/0 0 0/);
    expect(() => parseFaces('1 0 0 0')).toThrow(/positive/);
  });
});
