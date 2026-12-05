// E24 numbers: the surface is the library band (and the sc tight-binding band in a kz plane), the special points have
// the textbook energies -4t, 0 and 4t, and the path distances are pi, pi and pi sqrt 2.
import { describe, expect, it } from 'vitest';
import { bandEnergy } from '../../physics/tightbinding3d';
import { energy, explainer, pathPoint, STOPS } from './bands-surface';

describe('bands-surface numbers', () => {
  it('matches the 3D simple cubic band in the plane kz a = pi / 2', () => {
    for (const k of [
      [0.3, 1.1],
      [2.2, -0.7],
    ] as [number, number][])
      expect(energy(k, 1.2)).toBeCloseTo(
        bandEnergy({ lattice: 'sc', a: 1, e0: 0, t1: 1.2 }, [k[0], k[1], Math.PI / 2]),
        12,
      );
  });
  it('special points: -4t at Gamma, 0 at X, 4t at M', () => {
    expect(energy(pathPoint(0).k, 1)).toBeCloseTo(-4, 12);
    expect(energy(pathPoint(1).k, 1)).toBeCloseTo(0, 12);
    expect(energy(pathPoint(2).k, 1)).toBeCloseTo(4, 12);
    expect(energy(pathPoint(3).k, 1)).toBeCloseTo(-4, 12);
  });
  it('the path distances', () => {
    expect(STOPS[3]).toBeCloseTo(Math.PI * (2 + Math.SQRT2), 12);
    expect(pathPoint(2.5).d).toBeCloseTo(2 * Math.PI + (Math.PI * Math.SQRT2) / 2, 12);
  });
  it('narration numbers match', () => {
    const text = explainer.beats.map((b) => b.narration).join(' ');
    expect(text).toContain(`${energy([0, 0], 1).toFixed(2)} eV`);
    expect(text).toContain(`${energy([Math.PI, Math.PI], 1).toFixed(2)} eV`);
    expect(text).toContain(`from ${8 * 1} to ${8 * 1.5} eV`);
  });
});
