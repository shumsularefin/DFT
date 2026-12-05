// E15 numbers: the stacked landscape equals the library's converged potential, exchange is -V_H / 2, and the narrated
// depths are the library values at x = 0.
import { describe, expect, it } from 'vitest';
import { explainer, terms } from './kohn-sham-idea';

describe('kohn-sham-idea numbers', () => {
  it('V_ext + V_H + V_x is the potential the loop used', () => {
    const t = terms();
    for (const j of [50, 149, 220]) expect(t.veff[j]!).toBeCloseTo(t.potential[j]!, 12);
  });
  it('the density holds two electrons', () => {
    const t = terms();
    const h = t.x[1]! - t.x[0]!;
    expect(t.n.reduce((s, v) => s + v * h, 0)).toBeCloseTo(2, 6);
  });
  it('narration numbers match', () => {
    const t = terms();
    const i0 = t.x.findIndex((x) => Math.abs(x) < 1e-9);
    const text = explainer.beats.map((b) => b.narration).join(' ');
    expect(text).toContain(
      `from ${t.vext[i0]!.toFixed(3)} to ${(t.vext[i0]! + t.vh[i0]!).toFixed(3)} hartree`,
    );
    expect(text).toContain(`settles at ${t.veff[i0]!.toFixed(3)} hartree`);
  });
});
