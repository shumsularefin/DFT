// E23 numbers: the counts are the library's reduction, a Gamma-centred even n x n mesh of the square lattice keeps
// (n/2 + 1)(n/2 + 2)/2 points, weights add to 1, every representative lies in the wedge, and narration matches.
import { describe, expect, it } from 'vitest';
import { explainer, fold, sliding } from './kmesh-fold';

describe('kmesh-fold numbers', () => {
  it('no symmetry keeps every point; time reversal pairs k with -k', () => {
    expect(fold(4, 'gamma', 'none').irreducible).toBe(16);
    // 16 points: Gamma, (1/2,0), (0,1/2), (1/2,1/2) are their own partners, the other 12 pair up: 4 + 6 = 10
    expect(fold(4, 'gamma', 'tr').irreducible).toBe(10);
  });
  it('square symmetry: (n/2 + 1)(n/2 + 2)/2 points for even n', () => {
    for (const n of [2, 4, 6, 8])
      expect(fold(n, 'gamma', 'full').irreducible).toBe(((n / 2 + 1) * (n / 2 + 2)) / 2);
  });
  it('weights add to 1 and every representative sits in 0 <= qy <= qx', () => {
    for (const c of ['gamma', 'monkhorst-pack'] as const) {
      const f = fold(6, c, 'full');
      expect(f.reps.reduce((s, r) => s + r.size, 0)).toBe(f.total);
      for (const r of f.reps) {
        const [x, y] = f.q[r.index]!;
        expect(y).toBeGreaterThanOrEqual(-1e-12);
        expect(x).toBeGreaterThanOrEqual(y - 1e-12);
      }
    }
  });
  it('narration numbers match', () => {
    const text = explainer.beats.map((b) => b.narration).join(' ');
    expect(text).toContain(`${fold(4, 'gamma', 'tr').irreducible} remain`);
    expect(text).toContain(`16 points fold into ${fold(4, 'gamma', 'full').irreducible}`);
    expect(text).toContain(`64 points needs only ${fold(8, 'gamma', 'full').irreducible}`);
  });
  it('every drawn point starts on the mesh and lands on its representative', () => {
    for (const c of ['gamma', 'monkhorst-pack'] as const)
      for (const n of [2, 3, 4, 5, 8])
        for (const sym of ['tr', 'full']) {
          const f = fold(n, c, sym);
          f.q.forEach((q, i) => {
            const r = f.q[f.rep[i]!]!;
            const [a, b] = [sliding(q, r, sym, 0), sliding(q, r, sym, 1)];
            expect(Math.hypot(a[0] - q[0], a[1] - q[1])).toBeLessThan(1e-9);
            expect(Math.hypot(b[0] - r[0], b[1] - r[1])).toBeLessThan(1e-9);
          });
        }
  });
  it('six families on the 4 x 4 mesh, as narrated', () => {
    expect(explainer.beats.map((b) => b.narration).join(' ')).toContain(
      `${fold(4, 'gamma', 'full').reps.length} families`,
    );
  });
});
