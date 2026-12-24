// E11 against the hydrogen library (S-047): psi = R Y, the 2s node at 2 a0, most probable radii 1, 4 and 9 a0.
import { describe, expect, it } from 'vitest';
import { mostProbableRadius, radial, radialNodeRadii, realYlm } from '../../physics/hydrogen';
import { LOBES, ORBITALS, edgeAt, explainer, psiAt, type OrbitalKey } from './hydrogen-orbital';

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
    expect(n).toContain('2 Bohr radii');
    for (const [nn, l, v] of [
      [1, 0, 1],
      [2, 1, 4],
      [3, 2, 9],
    ] as const) {
      expect(mostProbableRadius(nn, l)).toBeCloseTo(v, 4);
      expect(n).toContain(v === 1 ? '1 Bohr radius' : `${v} Bohr radii`);
    }
  });
  it('every orbital window reaches past its most probable radius', () => {
    for (const o of Object.values(ORBITALS))
      expect(o.win).toBeGreaterThan(mostProbableRadius(o.n, o.l) * 1.5);
  });
  it('every lobe is drawn around the place where |psi| is largest in it', () => {
    for (const key of Object.keys(LOBES) as OrbitalKey[])
      for (const { at, sign } of LOBES[key]) {
        const here = sign * psiAt(key, at[0], 0, at[1]);
        expect(here).toBeGreaterThan(0);
        for (const [dx, dz] of [
          [0.3, 0],
          [-0.3, 0],
          [0, 0.3],
          [0, -0.3],
        ] as const)
          expect(sign * psiAt(key, at[0] + dx, 0, at[1] + dz)).toBeLessThan(here);
      }
  });
  it('the outline of a lobe lies on the level: for 1s, exp(-r) = q gives r = -ln q', () => {
    const peak = psiAt('1s', 0, 0, 0);
    expect(edgeAt('1s', [0, 0], 1, 0.7, 0.06 * peak)).toBeCloseTo(-Math.log(0.06), 5);
    const top = psiAt('2pz', 0, 0, 2);
    const t = edgeAt('2pz', [0, 2], 1, 2.2, 0.15 * top);
    expect(psiAt('2pz', t * Math.sin(2.2), 0, 2 + t * Math.cos(2.2)) / top).toBeCloseTo(0.15, 5);
  });
  it('the picture names the level of its surface, a fraction of the largest |psi| anywhere', () => {
    for (const key of Object.keys(ORBITALS) as OrbitalKey[]) {
      const text = JSON.stringify(explainer.views[0]!.build({ orb: key, r: 1 }).layers.slice(-6));
      expect(text).toContain(`= ${{ '1s': 6, '2s': 4, '2pz': 15, '3dz2': 15 }[key]}% of its peak`);
      const peak = Math.abs(psiAt(key, LOBES[key][0]!.at[0], 0, LOBES[key][0]!.at[1]));
      for (let x = 0; x < 20; x += 0.5)
        for (let z = -20; z < 20; z += 0.5)
          expect(Math.abs(psiAt(key, x, 0, z))).toBeLessThanOrEqual(peak * (1 + 1e-9));
    }
  });
  it('moving r reuses the orbital meshes (in-place updates)', () => {
    const v = explainer.views[0]!;
    const a = v.build({ orb: '2s', r: 1 });
    const b = v.build({ orb: '2s', r: 3 });
    expect(b.layers[0]).toBe(a.layers[0]);
  });
});
