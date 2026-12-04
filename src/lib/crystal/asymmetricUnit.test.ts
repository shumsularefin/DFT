// Asymmetric unit rows (D-146). Expected Wyckoff positions and site symmetries are the International Tables A
// entries for these structure types (S-105): NaCl Fm-3m Na 4a, Cl 4b; SrTiO3 Pm-3m Sr 1a, Ti 1b, O 3c (4/mm.m);
// Mg P6_3/mmc 2c (-6m2); rutile P4_2/mnm Ti 2a (m.mm), O 4f (m.2m); GdFeO3-type Pnma A 4c (.m.), B 4b (-1),
// O 4c and 8d. Structures from the golden k-path inputs; orbits from moyo (S-032).
import { beforeAll, describe, expect, it } from 'vitest';
import kp from '../../../tests/reference/kpaths.json';
import { asymmetricUnit } from './asymmetricUnit';
import { symbolOf } from './elements';
import { loadMoyoNode } from './moyo-node';
import { analyzeWith, type MoyoApi } from './symmetry';
import type { Mat3, Structure, Vec3 } from './types';

type KIn = { lattice_rows: Mat3; frac_coords: Vec3[]; atomic_numbers: number[] };
const K = kp.structures as unknown as Record<string, { input: KIn }>;
const cell = (n: string): Structure => ({
  lattice: K[n]!.input.lattice_rows,
  species: K[n]!.input.atomic_numbers.map((z) => symbolOf(z)!),
  frac: K[n]!.input.frac_coords,
});
let api: MoyoApi;
beforeAll(async () => {
  api = await loadMoyoNode();
});
const rows = (s: Structure) =>
  asymmetricUnit(s, analyzeWith(api, s, { symprec: 1e-3 })).map((r) => [
    r.label,
    r.wyckoff,
    r.siteSymmetry,
    r.members.length,
  ]);

describe('asymmetric unit with Wyckoff positions (International Tables A, S-105)', () => {
  it('rock salt: Na 4a and Cl 4b, both m-3m', () => {
    expect(rows(cell('rocksalt_NaCl'))).toEqual([
      ['Na1', '4a', 'm-3m', 4],
      ['Cl1', '4b', 'm-3m', 4],
    ]);
  });
  it('cubic perovskite: Sr 1a, Ti 1b, O 3c', () => {
    expect(rows(cell('cubic_perovskite_SrTiO3'))).toEqual([
      ['Sr1', '1a', 'm-3m', 1],
      ['Ti1', '1b', 'm-3m', 1],
      ['O1', '3c', '4/mm.m', 3],
    ]);
  });
  it('hcp Mg: 2c with site symmetry -6m2', () => {
    expect(rows(cell('hcp_Mg'))).toEqual([['Mg1', '2c', '-6m2', 2]]);
  });
  it('rutile: Ti 2a (m.mm) and O 4f (m.2m)', () => {
    expect(rows(cell('rutile_TiO2_tetragonal_P'))).toEqual([
      ['Ti1', '2a', 'm.mm', 2],
      ['O1', '4f', 'm.2m', 4],
    ]);
  });
  it('Pnma perovskite: A 4c, B 4b, O 4c and 8d', () => {
    expect(rows(cell('pnma_perovskite_like'))).toEqual([
      ['Nd1', '4c', '.m.', 4],
      ['Cu1', '4b', '-1', 4],
      ['O1', '4c', '.m.', 4],
      ['O2', '8d', '1', 8],
    ]);
  });
  it('a primitive fcc cell of one atom still reports the conventional multiplicity, 4a', () => {
    const a = 3.6;
    const s: Structure = {
      lattice: [
        [0, a / 2, a / 2],
        [a / 2, 0, a / 2],
        [a / 2, a / 2, 0],
      ],
      species: ['Cu'],
      frac: [[0, 0, 0]],
    };
    expect(rows(s)).toEqual([['Cu1', '4a', 'm-3m', 1]]);
  });
});
