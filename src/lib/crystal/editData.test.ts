// Structure parameters table (D-145). Site rows and multiplicities: spglib equivalent_atoms in the golden file
// (S-032); cell parameters: lattice.ts round trips; the flat cell with three 120 degree angles has zero volume.
import { describe, expect, it } from 'vitest';
import kp from '../../../tests/reference/kpaths.json';
import ref from '../../../tests/reference/structure_tools_reference.json';
import {
  coordinateValue,
  elementSymbol,
  labelValue,
  occupancyValue,
  partialSites,
  siteRows,
  validParameters,
  withParameters,
  type EditAtom,
} from './editData';
import { symbolOf } from './elements';
import { latticeParameters } from './lattice';
import type { Mat3, Vec3 } from './types';

type KIn = { lattice_rows: Mat3; frac_coords: Vec3[]; atomic_numbers: number[] };
const K = kp.structures as unknown as Record<string, { input: KIn }>;
const atomsOf = (n: string): EditAtom[] =>
  K[n]!.input.frac_coords.map((f, i) => ({ el: symbolOf(K[n]!.input.atomic_numbers[i]!)!, frac: f }));
const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-9);

describe('one row per symmetry site, with its multiplicity (spglib equivalent_atoms, S-032)', () => {
  for (const [name, o] of Object.entries(ref.orbits)) {
    it(name, () => {
      const rows = siteRows(atomsOf(name), o.equivalent_atoms);
      const want = new Map<number, number>();
      o.equivalent_atoms.forEach((e) => want.set(e, (want.get(e) ?? 0) + 1));
      expect(rows.map((r) => r.rep)).toEqual([...want.keys()]);
      expect(rows.map((r) => r.members.length)).toEqual([...want.values()]);
      rows.forEach((r) => expect(r.members[0]).toBe(r.rep));
    });
  }
  it('rock salt: Na1 and Cl1, four of each in the conventional cell', () => {
    const rows = siteRows(atomsOf('rocksalt_NaCl'), ref.orbits.rocksalt_NaCl.equivalent_atoms);
    expect(rows.map((r) => [r.label, r.members.length])).toEqual([
      ['Na1', 4],
      ['Cl1', 4],
    ]);
  });
  it('P1 gives one row per atom, numbered per element', () => {
    const rows = siteRows(atomsOf('cubic_perovskite_SrTiO3'), null);
    expect(rows.map((r) => r.label)).toEqual(['Sr1', 'Ti1', 'O1', 'O2', 'O3']);
  });
  it('keeps labels and occupancies the file gave', () => {
    const rows = siteRows(
      [
        { el: 'Fe', frac: [0, 0, 0], label: 'Fe_a', occ: 0.5 },
        { el: 'Co', frac: [0, 0, 0], occ: 0.5 },
        { el: 'O', frac: [0.5, 0.5, 0.5] },
      ],
      null,
    );
    expect(rows.map((r) => [r.label, r.occ])).toEqual([
      ['Fe_a', 0.5],
      ['Co1', 0.5],
      ['O1', 1],
    ]);
    expect(partialSites(rows).map((r) => r.rep)).toEqual([0, 1]);
  });
});

describe('typed values', () => {
  it('elements in any case, nothing else', () => {
    expect(elementSymbol(' fe ')).toBe('Fe');
    expect(elementSymbol('O')).toBe('O');
    expect(elementSymbol('Xx')).toBeNull();
    expect(elementSymbol('Fe2')).toBeNull();
  });
  it('coordinates as decimals or fractions', () => {
    expect(coordinateValue('0.25')).toBe(0.25);
    expect(coordinateValue(' 1/3 ')).toBeCloseTo(1 / 3, 15);
    expect(coordinateValue('-2/3')).toBeCloseTo(-2 / 3, 15);
    expect(coordinateValue('.5')).toBe(0.5);
    expect(coordinateValue('1/0')).toBeNull();
    expect(coordinateValue('x')).toBeNull();
    expect(coordinateValue('')).toBeNull();
  });
  it('occupancy above 0, at most 1 (CIF core, S-181)', () => {
    expect(occupancyValue('0.25')).toBe(0.25);
    expect(occupancyValue('1')).toBe(1);
    expect(occupancyValue('0')).toBeNull();
    expect(occupancyValue('1.2')).toBeNull();
    expect(occupancyValue('half')).toBeNull();
  });
  it('labels that stay one CIF token', () => {
    expect(labelValue('O1a')).toBe('O1a');
    expect(labelValue("Fe(2)'")).toBe("Fe(2)'");
    expect(labelValue('two words')).toBeNull();
    expect(labelValue('1Fe')).toBeNull();
  });
});

describe('cell parameters', () => {
  const L = K.rutile_TiO2_tetragonal_P!.input.lattice_rows;
  it('new lengths with the same angles stretch the vectors and keep their directions', () => {
    const q = latticeParameters(L);
    const N = withParameters(L, { ...q, a: q.a * 1.02, c: q.c * 0.99 });
    const p = latticeParameters(N);
    close(p.a, q.a * 1.02);
    close(p.b, q.b);
    close(p.c, q.c * 0.99);
    for (let i = 0; i < 3; i++) {
      const s = Math.hypot(...N[i]!) / Math.hypot(...L[i]!);
      for (let j = 0; j < 3; j++) close(N[i]![j]!, L[i]![j]! * s);
    }
  });
  it('new angles rebuild the cell with exactly the typed parameters', () => {
    const want = { a: 5, b: 6, c: 7, alpha: 80, beta: 95, gamma: 110 };
    const p = latticeParameters(withParameters(L, want));
    for (const k of Object.keys(want) as (keyof typeof want)[]) close(p[k], want[k]);
  });
  it('rejects lengths of zero and angles that give no volume', () => {
    expect(validParameters({ a: 4, b: 4, c: 4, alpha: 90, beta: 90, gamma: 90 })).toBe(true);
    expect(validParameters({ a: 0, b: 4, c: 4, alpha: 90, beta: 90, gamma: 90 })).toBe(false);
    expect(validParameters({ a: 4, b: 4, c: 4, alpha: 120, beta: 120, gamma: 120 })).toBe(false);
    expect(validParameters({ a: 4, b: 4, c: 4, alpha: 60, beta: 60, gamma: 60 })).toBe(true);
  });
});
