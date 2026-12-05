// E14 numbers: a constant shift leaves the density and raises E by the shift, different potentials give different
// densities, and the way back recovers V - E wherever the density is not tiny.
import { describe, expect, it } from 'vitest';
import { invert, pair, POTENTIALS } from './hohenberg-kohn';

describe('hohenberg-kohn numbers', () => {
  it('a constant shift: same density, E up by the shift', () => {
    const a = pair(1);
    const b = pair(1, 2);
    expect(b.E - a.E).toBeCloseTo(2, 9);
    for (let i = 0; i < a.n.length; i += 17) expect(b.n[i]).toBeCloseTo(a.n[i]!, 9);
  });
  it('different potentials, different densities', () => {
    for (let k = 1; k < POTENTIALS.length; k++) {
      const a = pair(0).n;
      const b = pair(k).n;
      let d = 0;
      for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i]! - b[i]!));
      expect(d).toBeGreaterThan(0.05);
    }
  });
  it('the way back recovers V - E where the density is not tiny', () => {
    for (let k = 0; k < POTENTIALS.length; k++) {
      const p = pair(k);
      const back = invert(p.n);
      const m = Math.max(...p.n);
      for (let i = 0; i < p.n.length; i++)
        if (p.n[i]! > 1e-4 * m) expect(back[i]! + p.E).toBeCloseTo(p.V[i]!, 4);
    }
  });
});
