// E11 against the hydrogen library (S-047): psi = R Y, the 2s node at 2 a0, most probable radii 1, 4 and 9 a0.
import { describe, expect, it } from 'vitest';
import { mostProbableRadius, radial, radialNodeRadii, realYlm } from '../../physics/hydrogen';
import { ORBITALS, explainer, psiAt } from './hydrogen-orbital';

describe('hydrogen orbital numbers', () => {
  it('psi is the radial part times the angular part', () => {
    const [x, y, z] = [1.2, -0.7, 2.1];
    const r = Math.hypot(x, y, z);
    expect(psiAt('2pz', x, y, z)).toBeCloseTo(radial(2, 1, r) * realYlm(1, 0, x / r, y / r, z / r), 14);
    expect(psiAt('3dz2', x, y, z)).toBeCloseTo(radial(3, 2, r) * realYlm(2, 0, x / r, y / r, z / r), 14);
  });
  it('2p_z is zero on the plane z = 0 and changes sign across it', () => {
    expect(psiAt('2pz', 1, 2, 0)).toBe(0);
    expect(psiAt('2pz', 0, 0, 2) * psiAt('2pz', 0, 0, -2)).toBeLessThan(0);
  });
  it('the narration numbers are the library values', () => {
    const n = explainer.beats.map((b) => b.narration).join(' ');
    expect(radialNodeRadii(2, 0)[0]).toBeCloseTo(2, 6);
    expect(n).toContain('r = 2 a0');
    for (const [nn, l, v] of [
      [1, 0, 1],
      [2, 1, 4],
      [3, 2, 9],
    ] as const) {
      expect(mostProbableRadius(nn, l)).toBeCloseTo(v, 4);
      expect(n).toContain(`${v} a0`);
    }
  });
  it('every orbital window reaches past its most probable radius', () => {
    for (const o of Object.values(ORBITALS))
      expect(o.win).toBeGreaterThan(mostProbableRadius(o.n, o.l) * 1.5);
  });
  it('moving r reuses the orbital meshes (in-place updates)', () => {
    const v = explainer.views[0]!;
    const a = v.build({ orb: '2s', r: 1 });
    const b = v.build({ orb: '2s', r: 3 });
    expect(b.layers[0]).toBe(a.layers[0]);
  });
});
