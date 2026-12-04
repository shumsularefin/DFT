import { describe, expect, it } from 'vitest';

import { crystalShape, familyFaces } from './morphology';
import { labelledOperations } from './siteOrbits';
import type { Mat3, Structure, Vec3 } from './types';

const rots = (s: Structure): Mat3[] => {
  const seen = new Set<string>();
  return labelledOperations({ lattice: s.lattice, frac: s.frac, labels: s.species })
    .map((o) => o.rotation as unknown as Mat3)
    .filter((r) => {
      const k = r.flat().join(',');
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
};
const cube = (a: number): Mat3 => [
  [a, 0, 0],
  [0, a, 0],
  [0, 0, a],
];
const fcc: Structure = {
  lattice: cube(3.61),
  species: ['Cu', 'Cu', 'Cu', 'Cu'],
  frac: [
    [0, 0, 0],
    [0.5, 0.5, 0],
    [0.5, 0, 0.5],
    [0, 0.5, 0.5],
  ],
};

describe('crystal shape from face indices (S-194, S-043)', () => {
  it('{100} of a cubic crystal at distance 1 is a cube of side 2: 6 faces of area 4, volume 8', () => {
    const f = familyFaces(fcc.lattice, [1, 0, 0], rots(fcc), 0, 1);
    expect(f).toHaveLength(6);
    const s = crystalShape(f)!;
    expect(s.faces).toHaveLength(6);
    for (const x of s.faces) expect(x.area).toBeCloseTo(4, 10);
    expect(s.volume).toBeCloseTo(8, 10);
  });

  it('{111} of fcc copper is a regular octahedron: volume 4 sqrt 3 r^3, faces of edge sqrt 6 r', () => {
    const f = familyFaces(fcc.lattice, [1, 1, 1], rots(fcc), 0, 1);
    expect(f).toHaveLength(8);
    expect(f.every((x) => x.hkl.every((h) => Math.abs(h) === 1))).toBe(true);
    const s = crystalShape(f)!;
    expect(s.volume).toBeCloseTo(4 * Math.sqrt(3), 10);
    for (const x of s.faces) expect(x.area).toBeCloseTo((Math.sqrt(3) / 4) * 6, 10);
    expect(s.vertices).toHaveLength(6);
  });

  it('{100} at 1 with {111} at 1.5 is a cube with its 8 corners cut: volume 8 - 8 t^3/6, t = 3 - 1.5 sqrt 3', () => {
    const r = rots(fcc);
    const s = crystalShape([
      ...familyFaces(fcc.lattice, [1, 0, 0], r, 0, 1),
      ...familyFaces(fcc.lattice, [1, 1, 1], r, 1, 1.5),
    ])!;
    const t = 3 - 1.5 * Math.sqrt(3);
    expect(s.faces).toHaveLength(14);
    expect(s.volume).toBeCloseTo(8 - (8 * t ** 3) / 6, 10);
    // each corner triangle is equilateral with side t sqrt 2
    expect(s.familyArea[1]).toBeCloseTo(8 * (Math.sqrt(3) / 2) * t * t, 10);
    expect(s.familyArea[0]! + s.familyArea[1]!).toBeCloseTo(s.area, 12);
    // {111} at sqrt 3 only touches the corners: no face
    expect(
      crystalShape([
        ...familyFaces(fcc.lattice, [1, 0, 0], r, 0, 1),
        ...familyFaces(fcc.lattice, [1, 1, 1], r, 1, Math.sqrt(3) + 1e-12),
      ])!.faces,
    ).toHaveLength(6);
  });

  it('{100} and {001} of hcp magnesium make a hexagonal prism: inradius 1, height 4, volume 8 sqrt 3', () => {
    const a = 3.2;
    const hcp: Structure = {
      lattice: [
        [a, 0, 0],
        [-a / 2, (a * Math.sqrt(3)) / 2, 0],
        [0, 0, a * 1.624],
      ],
      species: ['Mg', 'Mg'],
      frac: [
        [1 / 3, 2 / 3, 0.25],
        [2 / 3, 1 / 3, 0.75],
      ],
    };
    const r = rots(hcp);
    const prism = familyFaces(hcp.lattice, [1, 0, 0], r, 0, 1);
    expect(prism).toHaveLength(6);
    const s = crystalShape([...prism, ...familyFaces(hcp.lattice, [0, 0, 1], r, 1, 2)])!;
    expect(s.faces).toHaveLength(8);
    expect(s.volume).toBeCloseTo(8 * Math.sqrt(3), 10);
    // the prism alone is open
    expect(crystalShape(prism)).toBeNull();
  });

  it('without symmetry one face per line; 0 0 0 and non-positive distances are refused', () => {
    expect(familyFaces(fcc.lattice, [1, 0, 0], [], 0, 1)).toHaveLength(1);
    expect(() => familyFaces(fcc.lattice, [0, 0, 0], [])).toThrow(RangeError);
    const f = familyFaces(fcc.lattice, [1, 0, 0], rots(fcc), 0, 1);
    expect(() => crystalShape([...f, { ...f[0]!, d: -1 }])).toThrow(RangeError);
    const v: Vec3 = f[0]!.n;
    expect(Math.hypot(...v)).toBeCloseTo(1, 12);
  });
});
