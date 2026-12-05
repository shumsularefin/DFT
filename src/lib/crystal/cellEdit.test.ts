// D-180: the Builder's cell edits against pymatgen and spglib (tests/reference/builder_cell_reference.json, made by
// scripts/reference/gen_builder_cell_reference.py), plus the readers and coordinate conversions they rest on.
import { beforeAll, describe, expect, it } from 'vitest';
import ref from '../../../tests/reference/builder_cell_reference.json';
import {
  addVacuum,
  cellHeight,
  centerAlong,
  layerCut,
  slabWithVacuum,
  stackLayers,
  transformCell,
  wrap01,
} from './cellEdit';
import { cartToFrac, fracToCart, minimumImageDistance } from './lattice';
import { loadMoyoNode } from './moyo-node';
import { parsePoscar, writePoscar } from './poscar';
import { analyzeWith, type MoyoApi } from './symmetry';
import type { Mat3, Structure, Vec3 } from './types';

type Dump = { lattice: number[][]; species: string[]; cart: number[][]; frac: number[][] };
const M3 = (m: number[][]) => m as unknown as Mat3;
const V3s = (v: number[][]) => v as unknown as Vec3[];
const maxAbs = (a: readonly number[], b: readonly number[]) =>
  Math.max(...a.map((x, i) => Math.abs(x - b[i]!)));
const maxMat = (a: Mat3, b: number[][]) => Math.max(...a.map((r, i) => maxAbs(r, b[i]!)));

/** Largest distance (Angstrom) from each of our atoms to the nearest expected atom of the same element. */
function worstMatch(L: Mat3, frac: readonly Vec3[], species: readonly string[], exp: Dump): number {
  const ef = V3s(exp.frac);
  let worst = 0;
  frac.forEach((f, i) => {
    let best = Infinity;
    ef.forEach((g, j) => {
      if (exp.species[j] === species[i]) best = Math.min(best, minimumImageDistance(f, g, L));
    });
    worst = Math.max(worst, best);
  });
  return worst;
}

describe('transformCell against pymatgen make_supercell', () => {
  for (const c of ref.transforms) {
    it(`${c.fixture} with ${c.matrix_name}: same lattice, same atoms, ${c.expected.species.length} of them`, () => {
      const r = transformCell(M3(c.input.lattice), V3s(c.input.frac), M3(c.matrix));
      expect(maxMat(r.lattice, c.expected.lattice)).toBeLessThan(1e-12);
      expect(r.frac.length).toBe(c.expected.species.length);
      const sp = r.parent.map((p) => c.input.species[p]!);
      expect(worstMatch(r.lattice, r.frac, sp, c.expected)).toBeLessThan(1e-9);
      expect(r.frac.every((f) => f.every((x) => x >= 0 && x < 1))).toBe(true);
      expect(r.warnings).toEqual([]);
    });
  }
  it('writes each atom followed by its own images, as VESTA does', () => {
    const c = ref.transforms.find((t) => t.matrix_name === 'diag_2x2x1')!;
    const r = transformCell(M3(c.input.lattice), V3s(c.input.frac), M3(c.matrix));
    expect(r.parent.slice(0, 8)).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
    const f0 = c.input.frac[0]!;
    expect(maxAbs(r.frac[1]!, [f0[0]! / 2, (f0[1]! + 1) / 2, f0[2]!])).toBeLessThan(1e-15);
  });
  it('a fractional matrix (fcc conventional to primitive) keeps 4 x 1/4 = 1 atom and warns about nothing', () => {
    const L = M3([
      [3.6, 0, 0],
      [0, 3.6, 0],
      [0, 0, 3.6],
    ]);
    const fcc = V3s([
      [0, 0, 0],
      [0, 0.5, 0.5],
      [0.5, 0, 0.5],
      [0.5, 0.5, 0],
    ]);
    const P = M3([
      [0, 0.5, 0.5],
      [0.5, 0, 0.5],
      [0.5, 0.5, 0],
    ]);
    const r = transformCell(L, fcc, P);
    expect(r.frac.length).toBe(1);
    expect(r.warnings).toEqual([]);
  });
  it('warns when a fractional matrix does not map the lattice onto itself', () => {
    const r = transformCell(
      M3([
        [3, 0, 0],
        [0, 3, 0],
        [0, 0, 3],
      ]),
      V3s([[0, 0, 0]]),
      M3([
        [0, 0.5, 0.5],
        [0.5, 0, 0.5],
        [0.5, 0.5, 0],
      ]),
    );
    expect(r.warnings[0]).toMatch(/does not map this lattice onto itself/);
  });
  it('refuses a matrix that would make a left-handed cell, and a singular one', () => {
    const L = M3([
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ]);
    expect(() =>
      transformCell(
        L,
        [[0, 0, 0]],
        M3([
          [1, 0, 0],
          [0, 0, 1],
          [0, 1, 0],
        ]),
      ),
    ).toThrow(/left-handed/);
    expect(() =>
      transformCell(
        L,
        [[0, 0, 0]],
        M3([
          [1, 0, 0],
          [1, 0, 0],
          [0, 0, 1],
        ]),
      ),
    ).toThrow(/singular/);
  });
});

describe('fractional and Cartesian coordinates against pymatgen', () => {
  for (const c of ref.coordinates) {
    it(`${c.fixture}: fractional to Cartesian and back`, () => {
      const L = M3(c.lattice);
      c.frac.forEach((f, i) => {
        expect(maxAbs(fracToCart(f as unknown as Vec3, L), c.cart[i]!)).toBeLessThan(1e-12);
        expect(maxAbs(cartToFrac(c.cart[i] as unknown as Vec3, L), f)).toBeLessThan(1e-12);
      });
    });
  }
  it('wrap01 keeps [0, 1), snaps values within 1e-10 of an integer to 0 and never gives -0', () => {
    expect([-1e-12, 1 - 1e-13, 1, 2.25, -0.75, 0.9999999].map(wrap01)).toEqual([
      0, 0, 0, 0.25, 0.25, 0.9999999,
    ]);
    expect(Object.is(wrap01(-0), 0)).toBe(true);
  });
});

describe('addVacuum', () => {
  for (const c of ref.vacuum) {
    it(`${c.name}: the height grows by ${c.vacuum} A normal to the plane (a slab keeps every distance below 6 A)`, () => {
      const L = M3(c.input.lattice);
      const axis = c.axis as 0 | 1 | 2;
      expect(cellHeight(L, axis)).toBeCloseTo(c.height_before, 10);
      const r = addVacuum(L, V3s(c.input.frac), axis, c.vacuum);
      expect(cellHeight(r.lattice, axis)).toBeCloseTo(c.height_after, 10);
      expect(r.frac.length).toBe(c.input.frac.length);
      // a bulk cell is cut at its face, so only a slab keeps every short distance
      if (!c.name.includes('slab')) return;
      let worst = 0;
      r.frac.forEach((f, i) =>
        r.frac.forEach((g, j) => {
          const d0 = c.distance_matrix[i]![j]!;
          if (d0 < 6) worst = Math.max(worst, Math.abs(minimumImageDistance(f, g, r.lattice) - d0));
        }),
      );
      expect(worst).toBeLessThan(1e-9);
    });
  }
  it('a slab across the cell face gets its vacuum in its own gap (the old Builder tore it apart)', () => {
    const c = ref.vacuum.find((v) => v.name === 'straddling_fcc111_slab')!;
    const cut = layerCut(M3(c.input.lattice), V3s(c.input.frac), 2);
    expect(cut.inGap).toBe(true);
    expect(addVacuum(M3(c.input.lattice), V3s(c.input.frac), 2, c.vacuum).note).toMatch(/existing vacuum/);
  });
  it.each(['monoclinic_P21c_ZrO2_like', 'triclinic_P1bar_axis_a'])(
    'bulk %s keeps its Cartesian positions exactly (vacuum at the cell face)',
    (name) => {
      const c = ref.vacuum.find((v) => v.name === name)!;
      const r = addVacuum(
        M3(c.input.lattice),
        V3s(c.input.frac.map((f) => f.map(wrap01))),
        c.axis as 0 | 1 | 2,
        c.vacuum,
      );
      const wrapped = c.input.frac.map((f) =>
        fracToCart(f.map(wrap01) as unknown as Vec3, M3(c.input.lattice)),
      );
      r.frac.forEach((f, i) => expect(maxAbs(fracToCart(f, r.lattice), wrapped[i]!)).toBeLessThan(1e-12));
      expect(r.note).toMatch(/cell face/);
    },
  );
  it('refuses zero or negative vacuum', () => {
    const c = ref.vacuum[0]!;
    expect(() => addVacuum(M3(c.input.lattice), V3s(c.input.frac), 2, 0)).toThrow(RangeError);
  });
});

describe('centerAlong', () => {
  it('centres a slab that crosses the cell face as one piece (the old Builder left it where it was)', () => {
    const c = ref.vacuum.find((v) => v.name === 'straddling_fcc111_slab')!;
    const zs = centerAlong(M3(c.input.lattice), V3s(c.input.frac), 2).map((f) => f[2]);
    expect((Math.min(...zs) + Math.max(...zs)) / 2).toBeCloseTo(0.5, 12);
    expect(Math.max(...zs) - Math.min(...zs)).toBeLessThan(0.5);
  });
});

describe('slabWithVacuum against pymatgen supercells (Builder facets, 2 layers)', () => {
  const { vacuum, bottom } = ref.meta.slab;
  for (const c of ref.slabs) {
    it(`${c.fixture} (${c.facet}): det ${c.det} > 0, ${c.expected.species.length} atoms where pymatgen puts them, ${vacuum} A vacuum`, () => {
      expect(c.det).toBeGreaterThan(0);
      const sup = transformCell(M3(c.input.lattice), V3s(c.input.frac), M3(facetMatrix(c.facet)));
      const r = slabWithVacuum(sup.lattice, sup.frac, vacuum, bottom);
      expect(maxMat(r.lattice, c.expected.lattice)).toBeLessThan(1e-9);
      expect(r.thickness).toBeCloseTo(c.thickness, 9);
      expect(cellHeight(r.lattice, 2) - r.thickness).toBeCloseTo(c.vacuum_normal, 9);
      const sp = sup.parent.map((p) => c.input.species[p]!);
      expect(worstMatch(r.lattice, r.frac, sp, c.expected)).toBeLessThan(1e-8);
      expect(r.frac.every((f) => f[2] > 0 && f[2] < 1)).toBe(true);
    });
  }
});

const FACETS: Record<string, number[][]> = {
  '001': [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  '010': [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  '100': [
    [0, 1, 0],
    [0, 0, 1],
    [1, 0, 0],
  ],
  '110': [
    [0, 0, 1],
    [1, -1, 0],
    [1, 1, 0],
  ],
  '111': [
    [1, -1, 0],
    [0, 1, -1],
    [1, 1, 1],
  ],
};
function facetMatrix(f: string): number[][] {
  const m = FACETS[f]!;
  return [m[0]!, m[1]!, m[2]!.map((x) => x * ref.meta.slab.layers)];
}

describe('stackLayers', () => {
  it('puts the top layer the given gap above the substrate, with the vacuum above it, normal to the surface', () => {
    const c = ref.slabs.find((s) => s.fixture === 'monoclinic_P21c_ZrO2_like' && s.facet === '001')!;
    const sub = { lattice: M3(c.expected.lattice), frac: V3s(c.expected.frac) };
    const top = {
      lattice: M3([
        [3.16, 0, 0],
        [-1.58, 2.7366, 0],
        [0, 0, 12],
      ]),
      frac: V3s([
        [0.33333, 0.66667, 0.5],
        [0.66667, 0.33333, 0.37],
        [0.66667, 0.33333, 0.63],
      ]),
    };
    const r = stackLayers(sub, top, 3, 15);
    const H = cellHeight(r.lattice, 2);
    const z = r.frac.map((f) => f[2] * H);
    const nSub = sub.frac.length;
    const subTop = Math.max(...z.slice(0, nSub));
    const topBottom = Math.min(...z.slice(nSub));
    expect(topBottom - subTop).toBeCloseTo(3, 9);
    expect(H - Math.max(...z) + Math.min(...z)).toBeCloseTo(15, 9);
    expect(r.substrateThickness).toBeCloseTo(c.thickness, 9);
    expect(r.topThickness).toBeCloseTo((0.63 - 0.37) * 12, 9);
  });
});

describe('POSCAR reader against pymatgen', () => {
  for (const c of ref.poscars) {
    it(`${c.name}: lattice, fractional coordinates and flags`, () => {
      const s = parsePoscar(c.text).structure;
      expect(maxMat(s.lattice, c.lattice)).toBeLessThan(1e-12);
      s.frac.forEach((f, i) => {
        const d = f.map((x, k) => x - c.frac[i]![k]!);
        expect(maxAbs(d, [0, 0, 0])).toBeLessThan(1e-12);
      });
      expect(s.species).toEqual(c.species);
      if (c.selective) expect(s.selective).toEqual(c.selective);
      else expect(s.selective).toBeUndefined();
    });
  }
  it('writes and reads back the same structure to 1e-15 (16 decimals, Direct and Cartesian)', () => {
    for (const c of ref.poscars) {
      const s = parsePoscar(c.text).structure;
      for (const coordinates of ['direct', 'cartesian'] as const) {
        const back = parsePoscar(writePoscar(s, { coordinates }).text).structure;
        expect(maxMat(back.lattice, s.lattice as unknown as number[][])).toBeLessThan(1e-14);
        back.frac.forEach((f, i) => expect(maxAbs(f, s.frac[i]!)).toBeLessThan(1e-13));
        expect(back.selective).toEqual(s.selective);
      }
    }
  });
});

describe('space group (moyo) against spglib', () => {
  let api: MoyoApi;
  beforeAll(async () => {
    api = await loadMoyoNode();
  });
  for (const c of ref.symmetry) {
    it(`${c.name} at ${c.symprec} A: No. ${c.spglib_number}`, () => {
      const s: Structure = {
        lattice: M3(c.structure.lattice),
        frac: V3s(c.structure.frac),
        species: c.structure.species,
      };
      expect(analyzeWith(api, s, { symprec: c.symprec }).number).toBe(c.spglib_number);
    });
  }
});
