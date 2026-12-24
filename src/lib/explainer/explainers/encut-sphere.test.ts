// E20 against the plane-wave library (S-049, S-031): exact counts from gVectorsWithin, the E^{3/2} scaling, the narration.
import { describe, expect, it } from 'vitest';
import { continuumEstimate, gVectorsWithin } from '../../physics/planewaves';
import { countAt, cubic, energies, explainer } from './encut-sphere';

describe('ENCUT sphere numbers', () => {
  it('the sorted energies give the exact count at any cutoff', () => {
    const e = energies(4);
    for (const c of [0, 10, 55, 100, 400]) expect(countAt(e, c)).toBe(gVectorsWithin(cubic(4), c).count);
  });
  it('the counts and the sphere radius drawn are those of the library for other cells too', () => {
    for (const a of [3.5, 4.37, 5, 5.5])
      for (const encut of [10, 100, 233, 420]) {
        const set = gVectorsWithin(cubic(a), encut);
        const drawn = explainer.views[0]!.build({ a, encut }).readouts!.map((r) => r.value);
        expect(drawn).toContain(String(set.count));
        expect(drawn).toContain(`${set.gCut.toFixed(2)} 1/Å`);
      }
  });
  it('G = 0 and the six neighbours first', () => {
    expect(countAt(energies(4), 10)).toBe(7);
  });
  it('the count follows V k_c^3 / 6 pi^2: four times ENCUT gives about eight times the waves', () => {
    const e = energies(4);
    expect(countAt(e, 400) / countAt(e, 100)).toBeCloseTo(8, 0);
    expect(continuumEstimate(cubic(4), 400) / continuumEstimate(cubic(4), 100)).toBeCloseTo(8, 10);
  });
  it('narration numbers match the library', () => {
    const n = explainer.beats.map((b) => b.narration).join(' ');
    for (const [a, c] of [
      [4, 100],
      [4, 400],
      [5, 400],
    ] as const)
      expect(n).toContain(String(gVectorsWithin(cubic(a), c).count));
  });
});
