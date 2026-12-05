// E21 numbers: u is periodic, psi(x + a) = e^{ika} psi(x) at every k and every x, and the narrated turns are k a.
import { describe, expect, it } from 'vitest';
import { A, cellPhaseDeg, explainer, kOf, psi, u } from './bloch';

describe('bloch numbers', () => {
  it('u has the period a', () => {
    for (const x of [0.1, 1.7, 2.9]) expect(u(x + A)).toBeCloseTo(u(x), 12);
  });
  it('psi(x + a) = e^{ika} psi(x)', () => {
    for (const k of [-0.7, 0.25, 1]) {
      const p = { k, mix: 1, shift: 0 };
      const ka = kOf(p) * A;
      for (const x of [0.3, 1.1, 5.2]) {
        const [r, i] = psi(p, x);
        const [r2, i2] = psi(p, x + A);
        expect(r2).toBeCloseTo(Math.cos(ka) * r - Math.sin(ka) * i, 12);
        expect(i2).toBeCloseTo(Math.sin(ka) * r + Math.cos(ka) * i, 12);
      }
    }
  });
  it('narrated turns are k a', () => {
    expect(cellPhaseDeg({ k: 0.25 })).toBeCloseTo(45, 12);
    expect(cellPhaseDeg({ k: 1 })).toBeCloseTo(180, 12);
    const text = explainer.beats.map((b) => b.narration).join(' ');
    expect(text).toContain('45 degrees');
    expect(text).toContain('180 degrees');
  });
});
