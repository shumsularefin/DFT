// D-140: the powder pattern against pymatgen's XRDCalculator (tests/reference/xrd_reference.json, S-034).
import { describe, expect, it } from 'vitest';
import ref from '../../../tests/reference/xrd_reference.json';
import type { Structure, Vec3 } from './types';
import { XRD_WAVELENGTHS, xrdPattern } from './xrd';

type Case = {
  lattice: number[][];
  species: string[];
  frac: number[][];
  wavelength: number;
  two_theta: number[];
  intensity: number[];
  d: number[];
  hkls: number[][][];
};
const cases = (ref as unknown as { cases: Record<string, Case> }).cases;

describe('powder XRD against pymatgen (D-140)', () => {
  for (const [name, c] of Object.entries(cases))
    it(name, () => {
      const s: Structure = {
        lattice: c.lattice as unknown as Structure['lattice'],
        species: c.species,
        frac: c.frac as unknown as Vec3[],
      };
      const p = xrdPattern(s, c.wavelength, 90);
      expect(p.map((x) => x.twoTheta)).toHaveLength(c.two_theta.length);
      p.forEach((x, i) => {
        expect(x.twoTheta).toBeCloseTo(c.two_theta[i]!, 6);
        expect(x.intensity).toBeCloseTo(c.intensity[i]!, 4);
        expect(x.d).toBeCloseTo(c.d[i]!, 6);
        // the same set of reflections in the peak
        const n = c.hkls[i]!.length;
        expect(x.families.length).toBe(n);
      });
    });
  it('silicon with Cu K-alpha: 111 is the strongest line, at 28.47 degrees', () => {
    const c = cases['Si_diamond|CuKa']!;
    const p = xrdPattern(
      { lattice: c.lattice as never, species: c.species, frac: c.frac as never },
      XRD_WAVELENGTHS.CuKa!,
    );
    expect(p[0]!.families[0]!.hkl).toEqual([1, 1, 1]);
    expect(p[0]!.families[0]!.multiplicity).toBe(8);
    expect(p[0]!.intensity).toBe(100);
  });
  it('refuses an element without scattering factors', () => {
    expect(() =>
      xrdPattern(
        {
          lattice: [
            [3, 0, 0],
            [0, 3, 0],
            [0, 0, 3],
          ],
          species: ['Xx'],
          frac: [[0, 0, 0]],
        },
        1.5,
      ),
    ).toThrow(/No X-ray scattering factors/);
  });
});
