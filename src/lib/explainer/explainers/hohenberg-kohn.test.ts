// E14 numbers: a constant shift leaves the density and raises E by the shift, different potentials give different
// densities, and the way back recovers V - E wherever the density is not tiny.
import { describe, expect, it } from 'vitest';
import { explainer, invert, pair, POTENTIALS } from './hohenberg-kohn';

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
  it('the double well gives a broad, flat top, as narrated: its dip is under 1 percent', () => {
    const { n } = pair(3);
    const mid = n[(n.length - 1) / 2]!;
    const top = Math.max(...n);
    expect(mid).toBeCloseTo(0.295, 3);
    expect(top).toBeCloseTo(0.297, 3);
    expect(1 - mid / top).toBeGreaterThan(0.005);
    expect(1 - mid / top).toBeLessThan(0.01);
    expect(explainer.beats.find((b) => b.id === 'double')!.narration).toContain('broad, flat top');
  });
  it('the picture says that its tall walls are cut off', () => {
    const f = explainer.views[0]!.build({ pick: 0, shift: 0, invert: 0 });
    const said = f.layers.flatMap((l) => (l.kind === 'labels' ? l.items.map((q) => q.text) : []));
    expect(said).toContain('walls cut off 7.5 eV above the bottom');
  });
});
