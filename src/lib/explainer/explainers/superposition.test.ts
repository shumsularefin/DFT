// E9 against S-047: one plane wave has a flat envelope; a Gaussian superposition has sigma_x sigma_k = 1/2.
import { describe, expect, it } from 'vitest';
import { DK, K0, explainer, kOf, packet, psiAt, widthOf } from './superposition';

describe('superposition numbers', () => {
  it('adds k values from the middle outward, alternately', () => {
    expect([0, 1, 2, 3, 4].map(kOf)).toEqual(
      [K0, K0 + DK, K0 - DK, K0 + 2 * DK, K0 - 2 * DK].map((k) => expect.closeTo(k, 12)),
    );
  });
  it('one wave: |psi| is 1 everywhere', () => {
    const pk = packet({ n: 1, spread: 0.25 });
    for (const x of [-7, 0, 3.3]) expect(Math.hypot(...psiAt(pk, x))).toBeCloseTo(1, 12);
  });
  it('two waves beat with period 2 pi / dk: they cancel half a beat away', () => {
    const pk = packet({ n: 2, spread: 10 }); // nearly equal weights
    expect(Math.hypot(...psiAt(pk, Math.PI / DK))).toBeLessThan(1e-3);
  });
  it('Gaussian weights: sigma_x sigma_k = 1/2', () => {
    for (const s of [0.25, 0.5]) {
      const w = widthOf(packet({ n: 51, spread: s }));
      expect(w * s).toBeCloseTo(0.5, 2);
    }
  });
  it('narration numbers match the widths', () => {
    const narrow = explainer.beats.find((b) => b.id === 'narrow')!.narration;
    expect(widthOf(packet({ n: 51, spread: 0.25 }))).toBeCloseTo(2, 1);
    expect(widthOf(packet({ n: 51, spread: 0.5 }))).toBeCloseTo(1, 1);
    expect(narrow).toContain('2 Angstrom becoming 1');
  });
});
