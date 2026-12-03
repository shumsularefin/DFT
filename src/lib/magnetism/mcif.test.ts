import { describe, expect, it } from 'vitest';
import { readStructure } from '../crystal/io';
import { fromParameters } from '../crystal/lattice';
import type { Structure } from '../crystal/types';
import { writeMcif } from './mcif';

// D-134: the structure part must read back as the same cell, and each non-zero moment must appear once, along c
// for a collinear value and in crystal-axis components for a Cartesian vector. Values are exact by construction.
const cubic: Structure = {
  lattice: [
    [4, 0, 0],
    [0, 4, 0],
    [0, 0, 8],
  ],
  species: ['Sr', 'Mn', 'Mn', 'O'],
  frac: [
    [0, 0, 0],
    [0.5, 0.5, 0.25],
    [0.5, 0.5, 0.75],
    [0.5, 0, 0.25],
  ],
};

describe('magnetic CIF writer (D-134)', () => {
  it('writes P1 with one site per atom and the collinear moments along c, skipping zeros', () => {
    const t = writeMcif({ structure: cubic, moments: [0, 3, -3, 0], title: 'test' });
    expect(t).toContain('1 x,y,z,+1');
    expect(t).toMatch(/\nMn1 0\.0000 0\.0000 3\.0000\n/);
    expect(t).toMatch(/\nMn2 0\.0000 0\.0000 -3\.0000\n/);
    expect(t.match(/^(Sr1|O1) [-0-9.]+ [-0-9.]+ [-0-9.]+$/gm)).toBeNull();
    const r = readStructure('test.mcif', t);
    expect(r.structure.species).toEqual(cubic.species);
    expect(r.structure.frac[2]).toEqual([0.5, 0.5, 0.75]);
  });
  it('turns a Cartesian moment into components along a, b and c (hexagonal cell)', () => {
    const L = fromParameters(3, 3, 5, 90, 90, 120);
    const s: Structure = { lattice: L, species: ['Fe'], frac: [[0, 0, 0]] };
    // a moment of 2 along the lattice vector b
    const b = L[1]!;
    const n = Math.hypot(...b);
    const t = writeMcif({ structure: s, moments: [[(2 * b[0]) / n, (2 * b[1]) / n, (2 * b[2]) / n]] });
    expect(t).toMatch(/\nFe1 0\.0000 2\.0000 0\.0000\n/);
  });
  it('needs one moment per atom', () => {
    expect(() => writeMcif({ structure: cubic, moments: [1] })).toThrow(/one moment per atom/);
  });
});
