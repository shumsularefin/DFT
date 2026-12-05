// E5 numbers: every turned face lands on Mohr's circle, the shear vanishes at the principal angle, and the principal
// stresses equal the eigenvalues of sigma from the library solver.
import { describe, expect, it } from 'vitest';
import { symmetricEigen3 } from '../../physics/tensor3';
import { circle, onFace, principalAngle, SIGMA } from './mohr';

describe('mohr numbers', () => {
  it('the face point stays on the circle', () => {
    const { centre, radius } = circle();
    for (let th = 0; th <= 90; th += 7.5) {
      const f = onFace(th);
      expect(Math.hypot(f.normal - centre, f.shear)).toBeCloseTo(radius, 12);
    }
  });
  it('the start point: 2 GPa normal, -1 GPa shear', () => {
    const f = onFace(0);
    expect(f.normal).toBeCloseTo(2, 12);
    expect(f.shear).toBeCloseTo(-1, 12);
  });
  it('the shear vanishes at the principal angle, about 16.85 degrees, and sigma_n is the largest eigenvalue', () => {
    const th = principalAngle();
    expect(th).toBeCloseTo(16.845, 3);
    expect(Math.abs(onFace(16.85).shear)).toBeLessThan(0.002);
    const ev = symmetricEigen3(SIGMA).values;
    expect(onFace(th).normal).toBeCloseTo(ev[2]!, 9);
    expect(onFace(th + 90).normal).toBeCloseTo(ev[0]!, 9);
    expect(ev[2]).toBeCloseTo(2.303, 3);
    expect(ev[0]).toBeCloseTo(-1.303, 3);
  });
});
