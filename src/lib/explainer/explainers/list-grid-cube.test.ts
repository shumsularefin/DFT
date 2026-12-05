// E1: counts of a list, a grid and a cube (N, N^2, N^3) and the build stages; the DFT values are illustrative only.
import { describe, expect, it } from 'vitest';
import { N, countAt, explainer, rankOf, value } from './list-grid-cube';

describe('list, grid, cube', () => {
  it('counts are N, N^2, N^3', () => {
    expect(countAt(1)).toBe(N);
    expect(countAt(2)).toBe(N * N);
    expect(countAt(3)).toBe(N ** 3);
    expect(countAt(0)).toBe(0);
    expect(countAt(0.5)).toBe(2);
  });
  it('rank follows the build stage', () => {
    expect([0, 0.3, 1, 1.4, 2, 2.2, 3].map(rankOf)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
  it('the built frame holds exactly the counted dots', () => {
    for (const b of [1, 2, 3]) {
      const f = explainer.views[0]!.build({ b, use: 'plain' });
      const dots = f.layers
        .filter((l) => l.kind === 'atoms')
        .reduce((s, l) => s + (l.kind === 'atoms' ? l.positions.length : 0), 0);
      expect(dots).toBe(countAt(b));
    }
  });
  it('illustrative DFT values: the Hamiltonian is largest on its diagonal', () => {
    expect(value('dft', 2, 2, 0)).toBeGreaterThan(value('dft', 2, 1, 0));
    expect(explainer.badge).toBe('illustrative');
  });
  it('narration counts match', () => {
    const n = explainer.beats.map((b) => b.narration).join(' ');
    expect(n).toContain(`${N * N} numbers`);
    expect(n).toContain(`${N ** 3} numbers`);
  });
});
