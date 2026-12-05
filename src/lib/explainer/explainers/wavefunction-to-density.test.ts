// E13 numbers: the density is the wavefunction summed over the other electron, it holds two electrons, and the narrated
// centre values are the solver's.
import { describe, expect, it } from 'vitest';
import { densityOf } from '../../physics/twoelectron1d';
import { density, electrons, explainer, model, psi2, sliceSum } from './wavefunction-to-density';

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
  it('the repulsion spreads the density: narrated centre values', () => {
    const text = explainer.beats.map((b) => b.narration).join(' ');
    expect(density(on, 0) < density(off, 0)).toBe(true);
    expect(text).toContain(`from ${density(on, 0).toFixed(2)} to ${density(off, 0).toFixed(2)} per bohr`);
  });
});
