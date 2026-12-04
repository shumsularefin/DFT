// Volume tab tools (D-144). Reference values: the pymatgen planar averages of tests/reference/volumetric_reference.json
// (S-034) for slices and profiles taken at grid planes; the electron count of the file for integrals.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cellVolume } from '../crystal/lattice';
import type { Mat3, Vec3 } from '../crystal/types';
import { parseChgcar } from '../vasp/chgcar';
import { kindFromName, poscarHeader, readVolumetric } from '../vasp/volumetricFile';
import {
  combineGrids,
  cellIntegral,
  cellIsosurface,
  latticeSlice,
  lineProfile,
  resample,
  sphereIntegral,
  stats,
  valueAt,
  valuesAtPoints,
  type Grid3,
} from './volumeTools';

const ref = JSON.parse(readFileSync('tests/reference/volumetric_reference.json', 'utf8')) as {
  files: Record<string, { file: string; average_along_axis: Record<string, number[]> }>;
};
const chgText = readFileSync('tests/reference/volumetric/CHGCAR_spin', 'utf8');
const chg = parseChgcar(chgText);
const g = chg.grid;
const v = chg.totalRaw;
const L = chg.structure.lattice;
const avg = ref.files.CHGCAR_spin!.average_along_axis;
const close = (a: number, b: number, tol = 1e-9) =>
  expect(Math.abs(a - b)).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)));

describe('valueAt', () => {
  it('is the grid value at a grid point, also one cell over (periodic)', () => {
    for (const [i, j, k] of [
      [0, 0, 0],
      [3, 2, 7],
      [5, 4, 15],
    ] as const) {
      const want = v[i + g[0] * (j + g[1] * k)]!;
      close(valueAt(v, g, [i / g[0], j / g[1], k / g[2]]), want);
      close(valueAt(v, g, [i / g[0] + 1, j / g[1] - 2, k / g[2] + 3]), want);
    }
  });
  it('is the mean of the two neighbours halfway between them', () => {
    const a = v[1 + g[0] * (2 + g[1] * 3)]!;
    const b = v[2 + g[0] * (2 + g[1] * 3)]!;
    close(valueAt(v, g, [1.5 / g[0], 2 / g[1], 3 / g[2]]), (a + b) / 2);
  });
});

describe('slices and profiles against the pymatgen planar averages', () => {
  it('the mean of the (001) slice at grid plane k is the average along c at k', () => {
    for (let k = 0; k < g[2]; k++) {
      const s = latticeSlice(v, g, 2, k / g[2]);
      expect([s.nu, s.nv]).toEqual([g[0], g[1]]);
      close(stats(s.data).mean, avg['2']![k]!);
    }
  });
  it('halfway between two planes the slice mean is the mean of the two averages', () => {
    const s = latticeSlice(v, g, 2, 4.5 / g[2]);
    close(stats(s.data).mean, (avg['2']![4]! + avg['2']![5]!) / 2);
  });
  it('the (100) and (010) slice means are the averages along a and b', () => {
    close(stats(latticeSlice(v, g, 0, 3 / g[0]).data).mean, avg['0']![3]!);
    close(stats(latticeSlice(v, g, 1, 2 / g[1]).data).mean, avg['1']![2]!);
  });
  it('profiles along a through every (j, k), averaged at each grid point, give the average along a', () => {
    const sum = new Array<number>(g[0]).fill(0);
    for (let k = 0; k < g[2]; k++)
      for (let j = 0; j < g[1]; j++) {
        const p = lineProfile(v, g, L, [0, j / g[1], k / g[2]], [1, j / g[1], k / g[2]], g[0] + 1);
        for (let i = 0; i < g[0]; i++) sum[i]! += p.value[i]!;
      }
    sum.forEach((s, i) => close(s / (g[1] * g[2]), avg['0']![i]!));
  });
  it('a profile along c is as long as c and its distances run from 0 to c', () => {
    const p = lineProfile(v, g, L, [0, 0, 0], [0, 0, 1], 17);
    close(p.lengthA, 22);
    expect(p.distance[0]).toBe(0);
    close(p.distance.at(-1)!, 22);
  });
});

describe('integrals', () => {
  it('the cell integral of the density is the electron count (sum of rho V over N)', () => {
    const f = readVolumetric(chgText, 'charge');
    close(cellIntegral(f.fields[0]!.values, g, L), chg.electrons);
    close(cellIntegral(f.fields[1]!.values, g, L), chg.magnetization!);
  });
  it('a sphere smaller than one grid step around a grid point holds only that point', () => {
    const r = sphereIntegral(v, g, L, [2 / g[0], 1 / g[1], 5 / g[2]], 0.1);
    expect(r.points).toBe(1);
    close(r.integral, (v[2 + g[0] * (1 + g[1] * 5)]! * cellVolume(L)) / (g[0] * g[1] * g[2]));
  });
  it('a sphere counts each grid point once per periodic image inside it (brute force over images)', () => {
    const c: Vec3 = [0.1, 0.2, 0.55];
    for (const r of [1.3, 2.7, 5.2]) {
      let s = 0;
      let n = 0;
      for (let k = 0; k < g[2]; k++)
        for (let j = 0; j < g[1]; j++)
          for (let i = 0; i < g[0]; i++)
            for (let a = -3; a <= 3; a++)
              for (let b = -3; b <= 3; b++)
                for (let d = -1; d <= 1; d++) {
                  const df = [i / g[0] + a - c[0], j / g[1] + b - c[1], k / g[2] + d - c[2]];
                  const x = df[0]! * 3.9;
                  const y = df[1]! * 4.1;
                  const z = df[2]! * 22;
                  if (x * x + y * y + z * z <= r * r) {
                    s += v[i + g[0] * (j + g[1] * k)]!;
                    n++;
                  }
                }
      const got = sphereIntegral(v, g, L, c, r);
      expect(got.points).toBe(n);
      close(got.integral, (s * cellVolume(L)) / (g[0] * g[1] * g[2]));
    }
  });
  it('works in a skewed cell: a constant field gives value times points times V / N', () => {
    const H: Mat3 = [
      [3, 0, 0],
      [1.5, 2.6, 0],
      [0.4, 0.3, 5],
    ];
    const gg: Grid3 = [8, 8, 12];
    const ones = new Float64Array(8 * 8 * 12).fill(2);
    const r = sphereIntegral(ones, gg, H, [0, 0, 0], 2.2);
    expect(r.points).toBeGreaterThan(1);
    close(r.integral, (2 * r.points * cellVolume(H)) / (8 * 8 * 12));
  });
  it.todo('sphere integrals of the spin density against pymatgen Chgcar.get_integrated_diff (Q-081)');
  it.todo('line profiles between grid points against pymatgen VolumetricData.linear_slice (Q-081)');
});

describe('display helpers', () => {
  it('resampling keeps the grid when it is small enough and keeps grid values at shared points', () => {
    expect(resample(v, g, 64).grid).toEqual(g);
    const r = resample(v, g, 8);
    expect(r.grid).toEqual([6, 5, 8]);
    close(r.values[1 + 6 * (2 + 5 * 3)]!, v[1 + 6 * (2 + 5 * 6)]!, 1e-6);
  });
  it('an isosurface of a periodic field lies inside the cell, in Angstrom', () => {
    const m = cellIsosurface(v, g, L, stats(v).mean, true);
    expect(m.triangles).toBeGreaterThan(0);
    for (let i = 0; i < m.positions.length; i += 3) {
      expect(m.positions[i]!).toBeGreaterThanOrEqual(-1e-4);
      expect(m.positions[i]!).toBeLessThanOrEqual(3.9 + 1e-4);
      expect(m.positions[i + 2]!).toBeLessThanOrEqual(22 + 1e-3);
    }
  });
});

describe('volumetric files', () => {
  it('knows the kind from VASP file names', () => {
    expect(kindFromName('CHGCAR')).toBe('charge');
    expect(kindFromName('PARCHG.0012.ALLK')).toBe('charge');
    expect(kindFromName('AECCAR2')).toBe('charge');
    expect(kindFromName('Fe_CHG')).toBe('charge');
    expect(kindFromName('ELFCAR')).toBe('elf');
    expect(kindFromName('LOCPOT.vasp')).toBe('potential');
    expect(kindFromName('notes.txt')).toBeNull();
  });
  it('reads CHGCAR as a density in e/Å³ (raw over V) and a spin density', () => {
    const f = readVolumetric(chgText, 'charge');
    expect(f.fields.map((x) => x.key)).toEqual(['total', 'spin']);
    close(f.fields[0]!.values[0]!, chg.totalRaw[0]! / cellVolume(L));
    expect(f.fields[1]!.signed).toBe(true);
  });
  it('reads LOCPOT as eV, not divided by the volume', () => {
    const t = readFileSync('tests/reference/volumetric/LOCPOT_slab', 'utf8');
    const f = readVolumetric(t, 'potential');
    expect(f.fields[0]!.unit).toBe('eV');
    close(
      stats(f.fields[0]!.values).mean,
      ref.files.LOCPOT_slab!.average_along_axis['2']!.reduce((a, b) => a + b) / 16,
    );
  });
  it('gives the structure lines as POSCAR text', () => {
    const h = poscarHeader(chgText);
    expect(h.trim().split('\n')).toHaveLength(10);
    expect(() => poscarHeader('one\ntwo')).toThrow(/blank line/);
  });
});

describe('combining two grids (D-155)', () => {
  // closed form: a - b point by point; the cell integral of the difference is the difference of the integrals
  const g: readonly [number, number, number] = [2, 2, 1];
  const L: [[number, number, number], [number, number, number], [number, number, number]] = [
    [2, 0, 0],
    [0, 2, 0],
    [0, 0, 3],
  ];
  it('subtracts point by point, and the integrals subtract too', () => {
    const a = [1, 2, 3, 4];
    const b = [0.5, 0.5, 1, 1];
    const d = combineGrids(a, g, b, g, -1);
    expect([...d]).toEqual([0.5, 1.5, 2, 3]);
    expect(cellIntegral(d, g, L)).toBeCloseTo(cellIntegral(a, g, L) - cellIntegral(b, g, L), 12);
    expect([...combineGrids(a, g, a, g, -1)]).toEqual([0, 0, 0, 0]);
    expect([...combineGrids(a, g, b, g, 1)]).toEqual([1.5, 2.5, 4, 5]);
  });
  it('refuses grids of different sizes', () => {
    expect(() => combineGrids([1, 2, 3, 4], g, [1, 2], [2, 1, 1], -1)).toThrow(/NGXF/);
  });
});

describe('valuesAtPoints (D-159)', () => {
  it('gives the grid value at Cartesian grid points and the trilinear value between them', () => {
    // grid point (2, 1, 3) and (3, 1, 3) of the test CHGCAR, in Å, and the point halfway between them
    const p = (i: number, j: number, k: number) =>
      [0, 1, 2].map((c) => (i / g[0]) * L[0][c]! + (j / g[1]) * L[1][c]! + (k / g[2]) * L[2][c]!);
    const a = p(2, 1, 3);
    const b = p(3, 1, 3);
    const mid = a.map((x, c) => (x + b[c]!) / 2);
    const out = valuesAtPoints(v, g, L, [...a, ...b, ...mid]);
    const at = (i: number, j: number, k: number) => v[i + g[0] * (j + g[1] * k)]!;
    close(out[0]!, at(2, 1, 3));
    close(out[1]!, at(3, 1, 3));
    close(out[2]!, (at(2, 1, 3) + at(3, 1, 3)) / 2);
  });
});
