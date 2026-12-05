// E30 numbers from the tested relaxation toy: start energy and force, convergence in 61 and 34 steps of steepest
// descent, divergence at 0.17, two steps of conjugate gradients; and F = -grad E by finite differences.
import { describe, expect, it } from 'vitest';
import { LANDSCAPES, relax } from '../../physics/landscape2d';
import { path } from './forces-relax';

describe('forces-relax numbers', () => {
  it('the start', () => {
    const s = path('sd', 0.08).path[0]!;
    expect(s.energy).toBeCloseTo(8.764, 3);
    expect(s.force).toBeCloseTo(13.567, 3);
  });
  it('the narrated step counts', () => {
    expect(path('sd', 0.08).convergedAt).toBe(61);
    expect(path('sd', 0.15).convergedAt).toBe(34);
    expect(path('cg', 0.08).convergedAt).toBe(2);
    expect(relax(LANDSCAPES.valley, { method: 'sd', step: 0.17, steps: 80 }).diverged).toBe(true);
  });
  it('the force is minus the gradient', () => {
    const L = LANDSCAPES.valley;
    const [x, y, d] = [-1.2, 0.4, 1e-6];
    const g = L.gradient(x, y);
    expect(g[0]).toBeCloseTo((L.energy(x + d, y) - L.energy(x - d, y)) / (2 * d), 5);
    expect(g[1]).toBeCloseTo((L.energy(x, y + d) - L.energy(x, y - d)) / (2 * d), 5);
  });
});
