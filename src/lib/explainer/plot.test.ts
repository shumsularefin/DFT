import { describe, expect, it } from 'vitest';
import { niceTicks, sampleFn, yRangeOf } from './plot';

describe('plot helpers', () => {
  it('samples a function and drops poles', () => {
    const pts = sampleFn((x) => 1 / x, -1, 1, 3);
    expect(pts).toEqual([
      [-1, -1],
      [1, 1],
    ]);
  });
  it('picks round ticks', () => {
    expect(niceTicks(0, 80, 4)).toEqual([0, 20, 40, 60, 80]);
    expect(niceTicks(-1.25, 1.25, 4)).toEqual([-1, -0.5, 0, 0.5, 1]);
  });
  it('keeps zero inside the y range', () => {
    const [lo, hi] = yRangeOf([
      [
        [0, 2],
        [1, 3],
      ],
    ]);
    expect(lo).toBe(0);
    expect(hi).toBeGreaterThan(3);
  });
});
