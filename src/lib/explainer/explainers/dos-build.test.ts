// E25 numbers: the mesh holds n^2 energies in [-4t, 4t], the histogram integrates to 1 state per site, it is symmetric
// about 0 with its peak at 0 (the van Hove saddle at X), and the smearing curve from the library has the same area.
import { describe, expect, it } from 'vitest';
import { gaussianDos } from '../../physics/tightbinding3d';
import { explainer, histogram, meshEnergies } from './dos-build';

describe('dos-build numbers', () => {
  it('n x n energies, all within the band', () => {
    const m = meshEnergies(8);
    expect(m).toHaveLength(64);
    for (const q of m) expect(Math.abs(q.e)).toBeLessThanOrEqual(4 + 1e-12);
  });
  it('the histogram integrates to one state per site', () => {
    for (const w of [0.2, 0.5, 1]) {
      const h = histogram(
        meshEnergies(20).map((q) => q.e),
        w,
      );
      expect(h.reduce((s, b) => s + b.dos * w, 0)).toBeCloseTo(1, 12);
      expect(h.reduce((s, b) => s + b.count, 0)).toBe(400);
    }
  });
  it('symmetric about 0 with the tallest bin at 0', () => {
    const h = histogram(
      meshEnergies(40).map((q) => q.e),
      0.2,
    );
    for (let i = 0; i < h.length; i++) expect(h[i]!.count).toBe(h[h.length - 1 - i]!.count);
    expect(h.reduce((a, b) => (b.count > a.count ? b : a)).centre).toBeCloseTo(0, 12);
  });
  it('the Gaussian curve has the same area', () => {
    const es = meshEnergies(20).map((q) => q.e);
    const grid = Array.from({ length: 801 }, (_, i) => -6 + (12 * i) / 800);
    const g = gaussianDos([es], grid, 0.1);
    expect(g.reduce((s, v) => s + v * (12 / 800), 0)).toBeCloseTo(1, 6);
  });
  it('narration numbers match', () => {
    const text = explainer.beats.map((b) => b.narration).join(' ');
    expect(text).toContain(`${meshEnergies(40).length} points`);
  });
});
