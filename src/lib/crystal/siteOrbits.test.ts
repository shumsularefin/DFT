import { describe, expect, it } from 'vitest';
import kp from '../../../tests/reference/kpaths.json';
import ref from '../../../tests/reference/structure_tools_reference.json';
import { symbolOf } from './elements';
import {
  enantiomorphs,
  expandToOrbits,
  labelledOperations,
  siteOrbits,
  symmetricShift,
  type LabelledCell,
} from './siteOrbits';
import { cellOperations, mismatch } from './symmetryElements';
import type { Mat3, Vec3 } from './types';

type KIn = { lattice_rows: Mat3; frac_coords: Vec3[]; atomic_numbers: number[] };
const K = kp.structures as unknown as Record<string, { input: KIn }>;
const cell = (n: string): LabelledCell => {
  const i = K[n]!.input;
  return { lattice: i.lattice_rows, labels: i.atomic_numbers.map((z) => symbolOf(z)!), frac: i.frac_coords };
};
/** Partition of the atoms as a sorted list of sorted groups, so two labellings can be compared. */
const partition = (labels: readonly number[]): number[][] => {
  const m = new Map<number, number[]>();
  labels.forEach((l, i) => m.set(l, [...(m.get(l) ?? []), i]));
  return [...m.values()].sort((a, b) => a[0]! - b[0]!);
};

describe('symmetry-linked sites against spglib equivalent_atoms (golden, S-032)', () => {
  for (const [name, o] of Object.entries(ref.orbits)) {
    it(name, () => {
      const r = siteOrbits(cell(name));
      expect(partition(r.orbit)).toEqual(partition(o.equivalent_atoms));
    });
  }
});

describe('labels beyond the element (magnetic moments)', () => {
  it('rock salt with type-II spins: an up and a down Na are never linked', () => {
    const c = cell('rocksalt_NaCl');
    // Alternate the moment on the Na sites: the labels differ, so the orbits split by moment.
    const labels = c.labels.map((l, i) => (l === 'Na' ? `Na|${i % 2 ? -1 : 1}` : l));
    const r = siteOrbits({ ...c, labels });
    for (let i = 0; i < labels.length; i++) expect(labels[r.orbit[i]!]).toBe(labels[i]);
    expect(r.nOps).toBeLessThan(siteOrbits(c).nOps);
  });
  it('equal labels give the plain partition', () => {
    const c = cell('rocksalt_NaCl');
    const r = siteOrbits({ ...c, labels: c.labels.map((l) => `${l}|0`) });
    expect(partition(r.orbit)).toEqual(partition(ref.orbits.rocksalt_NaCl.equivalent_atoms));
  });
});

describe('expanding a selection and moving a site with its orbit', () => {
  it('expands one atom to its whole orbit', () => {
    const r = siteOrbits(cell('rocksalt_NaCl'));
    expect(expandToOrbits(r.orbit, [5])).toEqual([4, 5, 6, 7]);
    expect(expandToOrbits(r.orbit, [0])).toEqual([0, 1, 2, 3]);
  });
  it('a shift allowed by the site symmetry keeps every operation (rutile O along [110])', () => {
    const c = cell('rutile_TiO2_tetragonal_P');
    const r = siteOrbits(c);
    const rep = c.labels.indexOf('O');
    const members = r.orbit.flatMap((o, i) => (o === r.orbit[rep] ? [i] : []));
    // O sits at (x, x, 0) on the mirror line; a shift along (d, d, 0) stays on it.
    const moved = symmetricShift(c, r.ops, rep, members, [0.01, 0.01, 0]);
    const frac = c.frac.map((f, i) => (members.includes(i) ? moved[members.indexOf(i)]! : f));
    const after = { lattice: c.lattice, species: c.labels, frac };
    for (const op of r.ops) expect(mismatch(after, op)).toBeLessThan(1e-6);
    expect(siteOrbits({ ...c, frac }).nOps).toBe(r.nOps);
  });
});

describe('the fast operation search', () => {
  it('finds the same operations as cellOperations (checked against moyo) on every golden structure', () => {
    for (const name of Object.keys(ref.orbits)) {
      const c = cell(name);
      const slow = cellOperations({ lattice: c.lattice, species: c.labels, frac: c.frac });
      expect(labelledOperations(c).length, name).toBe(slow.length);
    }
  });
});

describe('enantiomorphic copies (det W = -1, S-105)', () => {
  it('no atom of rock salt (inversion at every site) or of P2_13 (no improper operation) is marked', () => {
    expect(enantiomorphs(cell('rocksalt_NaCl')).some(Boolean)).toBe(false);
    expect(enantiomorphs(cell('v_cP1_P2_13')).some(Boolean)).toBe(false);
  });

  it('P-1: of two atoms at x and -x, the second is the inverted copy', () => {
    const c: LabelledCell = {
      lattice: [
        [3, 0, 0],
        [0.4, 3.7, 0],
        [0.3, 0.5, 4.6],
      ],
      labels: ['Si', 'Si'],
      frac: [
        [0.1, 0.2, 0.3],
        [0.9, 0.8, 0.7],
      ],
    };
    expect(enantiomorphs(c)).toEqual([false, true]);
  });

  it('Pm: the mirror image of a general atom is marked, atoms on the mirrors are not', () => {
    const c: LabelledCell = {
      lattice: [
        [3, 0, 0],
        [0, 4, 0],
        [0, 0, 5],
      ],
      labels: ['Ga', 'Ga', 'O', 'O'],
      frac: [
        [0.1, 0.2, 0.3],
        [0.1, 0.8, 0.3],
        [0.4, 0, 0.6],
        [0.7, 0.5, 0.1],
      ],
    };
    expect(enantiomorphs(c)).toEqual([false, true, false, false]);
  });

  it.todo(
    'Q-086: the mark and the rule match VESTA (which symbol, and which atom of a site is the original)',
  );
});
