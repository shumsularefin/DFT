import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import type { Structure } from '../crystal/types';
import { BOHR_RADIUS_ANGSTROM } from '../physics/constants';

import { readVolumetric } from './volumetricFile';
import { writeCube, writeVaspVolumetric } from './volumetricWrite';

describe('writing volumetric files (D-160)', () => {
  it('a CHGCAR written from its own charge density reads back the same (S-019, S-042)', () => {
    const a = readVolumetric(readFileSync('tests/reference/volumetric/CHGCAR_spin', 'utf8'), 'charge');
    for (const f of a.fields) {
      const text = writeVaspVolumetric(a.structure, a.grid, f, 'test');
      const b = readVolumetric(text, 'charge');
      expect(b.grid).toEqual(a.grid);
      expect(b.structure.species).toEqual(a.structure.species);
      const back = b.fields[0]!.values;
      for (let i = 0; i < back.length; i++)
        expect(Math.abs(back[i]! - f.values[i]!)).toBeLessThanOrEqual(
          1e-9 * Math.max(1, Math.abs(f.values[i]!)),
        );
    }
  });

  it('a cube file has the atoms, the voxel vectors in Bohr and the values z-fastest (S-187)', () => {
    const s: Structure = {
      lattice: [
        [2, 0, 0],
        [0, 3, 0],
        [0, 0, 4],
      ],
      species: ['O', 'H'],
      frac: [
        [0, 0, 0],
        [0.5, 0, 0],
      ],
    };
    const grid = [2, 3, 4] as const;
    const values = new Float64Array(24);
    for (let k = 0; k < 4; k++)
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 2; i++) values[i + 2 * (j + 3 * k)] = i + 10 * j + 100 * k;
    const lines = writeCube(s, grid, { label: 'Test', unit: '', values }, 'two atoms').split('\n');
    const nums = (l: string) => l.trim().split(/\s+/).map(Number);
    expect(nums(lines[2]!)).toEqual([2, 0, 0, 0]);
    expect(nums(lines[3]!)[0]).toBe(2);
    expect(nums(lines[3]!)[1]).toBeCloseTo(1 / BOHR_RADIUS_ANGSTROM, 6);
    expect(nums(lines[5]!)[3]).toBeCloseTo(1 / BOHR_RADIUS_ANGSTROM, 6);
    expect(nums(lines[6]!)[0]).toBe(8);
    expect(nums(lines[7]!)[2]).toBeCloseTo(1 / BOHR_RADIUS_ANGSTROM, 6);
    // data: x slowest, z fastest; each z column of 4 values on one line
    const data = lines
      .slice(8)
      .filter((l) => l.trim())
      .map(nums);
    expect(data).toHaveLength(6);
    expect(data[0]).toEqual([0, 100, 200, 300]);
    expect(data[1]).toEqual([10, 110, 210, 310]);
    expect(data[3]).toEqual([1, 101, 201, 301]);
  });

  it('a cube file stores a density per Bohr³ and a potential in Hartree (S-031)', () => {
    const s: Structure = {
      lattice: [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ],
      species: ['H'],
      frac: [[0, 0, 0]],
    };
    const one = new Float64Array([1]);
    const val = (unit: string) =>
      Number(writeCube(s, [1, 1, 1], { label: 'x', unit, values: one }, 'c').trim().split('\n').at(-1));
    expect(val('e/Å³')).toBeCloseTo(BOHR_RADIUS_ANGSTROM ** 3, 5);
    // 1 eV is 1 / 27.211386 Hartree (CODATA 2018)
    expect(val('eV')).toBeCloseTo(1 / 27.211386245988, 5);
    expect(val('')).toBe(1);
  });

  it.todo('Q-084: a cube file written here reads back in ASE or VESTA with the same cell, atoms and data');
});
