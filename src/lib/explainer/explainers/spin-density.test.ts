// E29 numbers: 16 electrons whatever the moment, m integrates to the total moment, and the narrated totals.
import { describe, expect, it } from 'vitest';
import { explainer, moment, SITES, spinDensities, totalMoment } from './spin-density';

const integrate = (f: (x: number) => number) => {
  let s = 0;
  const h = 0.005;
  for (let x = -12; x <= 12; x += h) s += f(x) * h;
  return s;
};

describe('spin-density numbers', () => {
  it('16 electrons, and m integrates to the moment', () => {
    for (const order of ['fm', 'afm']) {
      const n = integrate((x) => spinDensities(1, order, x).up + spinDensities(1, order, x).down);
      expect(n).toBeCloseTo(16, 6);
      const m = integrate((x) => spinDensities(1, order, x).up - spinDensities(1, order, x).down);
      expect(m).toBeCloseTo(totalMoment(1, order)[2], 6);
    }
  });
  it('totals: 8 for the ferromagnet, 0 for the antiferromagnet and the helix; 45 degrees per atom', () => {
    expect(totalMoment(1, 'fm')[2]).toBeCloseTo(8, 12);
    expect(Math.hypot(...totalMoment(1, 'afm'))).toBeCloseTo(0, 12);
    expect(Math.hypot(...totalMoment(1, 'helix'))).toBeCloseTo(0, 12);
    const a = moment('helix', 0);
    const b = moment('helix', 1);
    expect((Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) * 180) / Math.PI).toBeCloseTo(360 / SITES, 9);
  });
  it('1 Bohr magneton: 1.5 electrons up and 0.5 down per atom', () => {
    expect(integrate((x) => spinDensities(1, 'fm', x).up) / SITES).toBeCloseTo(1.5, 6);
  });
  it('nothing in the plot is cut, up to the full moment of 2, where one spin peaks at 2 / (sqrt(2 pi) 0.35) = 2.28', () => {
    expect(spinDensities(2, 'fm', -0.8).up).toBeCloseTo(2.28, 2);
    for (const order of ['fm', 'afm', 'helix'])
      for (const mu of [0, 1, 2]) {
        const d = explainer.plots![0]!.build({ mu, order });
        for (const s of d.series)
          for (const [, y] of s.points) {
            expect(y).toBeLessThan(d.yRange![1]);
            expect(y).toBeGreaterThan(d.yRange![0]);
          }
      }
  });
});
