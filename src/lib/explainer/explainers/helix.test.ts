// E8 against the textbook relations (S-047): |e^{i theta}| = 1, one turn per 2 pi / k, a common phase from time.
import { describe, expect, it } from 'vitest';
import { explainer, helixState, psiAt } from './helix';

const P = { amp: 1, k: 1, x: 0, t: 0 };

describe('helix numbers', () => {
  it('|psi|^2 is A^2 at every x and time', () => {
    for (const x of [0, 1.3, 7.7])
      for (const t of [0, 0.25, 0.9]) {
        const [re, im] = psiAt({ ...P, amp: 0.6, x, t }, x);
        expect(re * re + im * im).toBeCloseTo(0.36, 12);
      }
  });
  it('the arrow turns once per 2 pi / k', () => {
    const a = psiAt({ ...P, k: 2 }, 0.4);
    const b = psiAt({ ...P, k: 2 }, 0.4 + Math.PI);
    expect(b[0]).toBeCloseTo(a[0], 12);
    expect(b[1]).toBeCloseTo(a[1], 12);
    expect(helixState({ ...P, k: 2 }).lambda).toBeCloseTo(Math.PI, 12);
  });
  it('a quarter turn later, Re becomes Im (the shadows are a quarter period apart)', () => {
    const [re] = psiAt(P, 0.3);
    const [, im] = psiAt(P, 0.3 + Math.PI / 2);
    expect(im).toBeCloseTo(re, 12);
  });
  it('time adds the same phase everywhere', () => {
    const s0 = helixState({ ...P, x: 1 });
    const s1 = helixState({ ...P, x: 1, t: 0.25 });
    expect((s0.phase - s1.phase + 2 * Math.PI) % (2 * Math.PI)).toBeCloseTo(Math.PI / 2, 12);
  });
  it('narration numbers match the formulas', () => {
    const n = explainer.beats.map((b) => b.narration).join(' ');
    expect(n).toContain((2 * Math.PI).toFixed(2));
    expect(n).toContain(Math.PI.toFixed(2));
    expect(n).toContain((0.6 * 0.6).toFixed(2));
  });
});
