// E13 numbers: the density is the wavefunction summed over the other electron, it holds two electrons, and the narrated
// centre values are the solver's.
import { describe, expect, it } from 'vitest';
import { densityOf } from '../../physics/twoelectron1d';
import { density, electrons, explainer, model, psi, psi2, slabOf, sliceSum } from './wavefunction-to-density';

describe('wavefunction-to-density numbers', () => {
  const on = model('on');
  const off = model('off');
  it('each slice summed over x2 is the density at that x1', () => {
    for (const i of [10, 30, 47]) expect(sliceSum(on, i)).toBeCloseTo(on.n[i]!, 12);
    expect(Array.from(densityOf(on.s.psi, on.s.M, on.s.h))).toEqual(Array.from(on.n));
  });
  it('the area under n is 2 with and without the repulsion', () => {
    expect(electrons(on)).toBeCloseTo(2, 6);
    expect(electrons(off)).toBeCloseTo(2, 6);
  });
  it('interpolation returns the grid values at grid points, and Psi is symmetric (a singlet)', () => {
    const x = on.s.x;
    expect(density(on, x[20]!)).toBeCloseTo(on.n[20]!, 12);
    expect(psi2(on, x[12]!, x[40]!)).toBeCloseTo(psi2(on, x[40]!, x[12]!), 10);
  });
  it('Psi has one sign (no node in the ground singlet), so drawing it positive hides nothing', () => {
    for (const m of [on, off]) for (const v of m.s.psi) expect(v * m.sign).toBeGreaterThan(-1e-9);
    const x = on.s.x;
    expect(psi(on, x[25]!, x[31]!) ** 2).toBeCloseTo(psi2(on, x[25]!, x[31]!), 12);
  });
  it('the drawn window holds nearly all of both electrons, and x1 falls in its slab', () => {
    let inside = 0;
    on.s.x.forEach((x, i) => (inside += Math.abs(x) <= 4 ? on.n[i]! * on.s.h : 0));
    expect(inside / 2).toBeGreaterThan(0.99);
    expect([-3.9, 0.75, 3.9].map(slabOf)).toEqual([0, 9, 15]);
  });
  it('the picture names the real peak of Psi, |Psi|^2 and n, since each is drawn to its own height', () => {
    const start = { square: 0, squash: 0, probe: 0, slab: 0, repulsion: 'on' };
    const seen = (p: object) =>
      JSON.stringify(explainer.views[0]!.build({ ...start, ...p }).layers.slice(-4));
    for (const [key, m] of [
      ['on', on],
      ['off', off],
    ] as const) {
      const top = Math.max(...Array.from(m.s.psi, Math.abs));
      expect(seen({ repulsion: key })).toContain(`own scale: peak ${top.toFixed(2)} per bohr)`);
      expect(seen({ repulsion: key, square: 1 })).toContain(`peak ${(top * top).toFixed(2)} per bohr²)`);
      const n = density(m, 0).toFixed(2);
      expect(seen({ repulsion: key, square: 1, squash: 1 })).toContain(`peak ${n} per bohr)`);
    }
  });
  it('the repulsion spreads the density: narrated centre values', () => {
    const text = explainer.beats.map((b) => b.narration).join(' ');
    expect(density(on, 0) < density(off, 0)).toBe(true);
    expect(text).toContain(`from ${density(on, 0).toFixed(2)} to ${density(off, 0).toFixed(2)} per bohr`);
  });
});
