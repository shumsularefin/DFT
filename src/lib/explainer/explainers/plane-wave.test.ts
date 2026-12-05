// E7 against the textbook relations (S-047): lambda = 2 pi / |k|, crests perpendicular to k, phase k.r - omega t.
import { describe, expect, it } from 'vitest';
import { clipToSquare, explainer, planeWave } from './plane-wave';

const P = { kmag: 2, angle: 60, d: Math.PI, t: 0 };

describe('plane wave numbers', () => {
  it('wavelength is 2 pi over |k|', () => {
    expect(planeWave(P).lambda).toBeCloseTo(Math.PI, 12);
    expect(planeWave({ ...P, kmag: 1 }).lambda).toBeCloseTo(2 * Math.PI, 12);
  });
  it('k points along the chosen angle with the chosen length', () => {
    const { k } = planeWave(P);
    expect(Math.hypot(...k)).toBeCloseTo(2, 12);
    expect(Math.atan2(k[1], k[0])).toBeCloseTo(Math.PI / 3, 12);
  });
  it('neighbouring crests are one wavelength apart and each has phase 2 pi n', () => {
    const s = planeWave({ ...P, t: 0.3 });
    for (let i = 1; i < s.crests.length; i++)
      expect(s.crests[i]! - s.crests[i - 1]!).toBeCloseTo(s.lambda, 10);
    for (const c of s.crests) {
      const ph = s.kmag * c - 2 * Math.PI * 0.3;
      expect(Math.abs(ph / (2 * Math.PI) - Math.round(ph / (2 * Math.PI)))).toBeLessThan(1e-9);
    }
  });
  it('one wavelength along k adds 2 pi to the phase', () => {
    expect(planeWave(P).phase).toBeCloseTo(0, 9);
    expect(planeWave({ ...P, d: Math.PI / 2 }).phase).toBeCloseTo(Math.PI, 9);
  });
  it('crest lines are perpendicular to k and lie in the square', () => {
    const u: [number, number, number] = [Math.cos(1), Math.sin(1), 0];
    const seg = clipToSquare(u, 1.3)!;
    const d = [seg[1][0] - seg[0][0], seg[1][1] - seg[0][1]];
    expect(d[0]! * u[0] + d[1]! * u[1]).toBeCloseTo(0, 10);
    for (const p of seg) expect(Math.max(Math.abs(p[0]), Math.abs(p[1]))).toBeLessThanOrEqual(5 + 1e-9);
    expect(clipToSquare([1, 0, 0], 6)).toBeNull();
  });
  it('narration numbers match the library', () => {
    const shorten = explainer.beats.find((b) => b.id === 'shorten')!;
    expect(shorten.narration).toContain((2 * Math.PI).toFixed(2));
    expect(shorten.narration).toContain(Math.PI.toFixed(2));
  });
});
