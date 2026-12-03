// D-136: every per-atom tag (MAGMOM) and per-species tag (LDAUL/U/J) the Input Builder writes lines up with the
// POSCAR it writes, whatever order the input file used (S-065: MAGMOM one value per ion in POSCAR order, LDAU one
// value per species entry). Checked on interleaved species, labelled POTCAR groups, supercells and shuffled atoms.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildSupercell } from '../crystal/supercell';
import { groupBySpecies, parsePoscar, writePoscar } from '../crystal/poscar';
import type { Structure, Vec3 } from '../crystal/types';
import { ldauFromSpecies, magmomFromSpecies, potcarLabels, toWrittenOrder } from './builder';
import { expandRepeats } from './incar';

const poscar = (head: string, n: number) =>
  parsePoscar(
    `t\n1.0\n4 0 0\n0 4 0\n0 0 4\n${head}\nDirect\n` +
      Array.from({ length: n }, (_, i) => `${(i * 0.13) % 1} ${(i * 0.29) % 1} ${(i * 0.41) % 1}`).join(
        '\n',
      ) +
      '\n',
  ).structure;

/** The written POSCAR's species line, counts and per-atom species (in written order). */
function written(s: Structure) {
  const l = writePoscar(s).text.split('\n');
  const names = l[5]!.trim().split(/\s+/);
  const counts = l[6]!.trim().split(/\s+/).map(Number);
  return { names, counts, atoms: names.flatMap((k, i) => Array<string>(counts[i]!).fill(k.split('_')[0]!)) };
}

const MAG: Record<string, string> = {
  Fe: '5',
  O: '0.6',
  Ni: '2',
  Na: '0',
  Cl: '0',
  Ti: '1',
  Sr: '0',
  Cu: '1',
};
const U = (el: string) => ({ l: el === 'O' ? '-1' : '2', u: el === 'O' ? '0' : '4', j: '0' });

function checkOrder(s: Structure) {
  const w = written(s);
  const els = [...new Set(s.species)];
  const mag = Object.fromEntries(els.map((e) => [e, MAG[e] ?? '1']));
  const m = expandRepeats(magmomFromSpecies(s, mag)!);
  expect(m).toHaveLength(w.atoms.length);
  m.forEach((v, i) => expect(v).toBe(Number(mag[w.atoms[i]!])));
  const ld = ldauFromSpecies(s, Object.fromEntries(els.map((e) => [e, U(e)])))!;
  const L = ld.LDAUL.split(' ');
  expect(L).toHaveLength(w.names.length);
  L.forEach((v, i) => expect(v).toBe(U(w.names[i]!.split('_')[0]!).l));
  expect(potcarLabels(s)).toEqual(w.names);
}

describe('MAGMOM and LDAU follow the written POSCAR (D-136)', () => {
  it('interleaved species: Fe O Fe O is written as Fe O / 2 2 and MAGMOM as 2*5 2*0.6', () => {
    const s = poscar('Fe O Fe O\n1 1 1 1', 4);
    expect(written(s).names).toEqual(['Fe', 'O']);
    expect(magmomFromSpecies(s, MAG)).toBe('2*5 2*0.6');
    checkOrder(s);
  });
  it('labelled groups: Fe_up Fe_dn O gives three LDAU values, one per POTCAR entry', () => {
    const s = poscar('Fe_up Fe_dn O\n1 1 2', 4);
    expect(ldauFromSpecies(s, { Fe: U('Fe'), O: U('O') })).toEqual({
      LDAUL: '2 2 -1',
      LDAUU: '4 4 0',
      LDAUJ: '0 0 0',
    });
    checkOrder(s);
  });
  it('a repeated label block (Fe O Fe) merges into one Fe entry', () => {
    const s = poscar('Fe O Fe\n1 2 1', 4);
    expect(written(s)).toMatchObject({ names: ['Fe', 'O'], counts: [2, 2] });
    checkOrder(s);
  });
  it('groupBySpecies is the order writePoscar writes, and is idempotent', () => {
    const s = poscar('Fe O Fe O\n2 1 1 3', 7);
    const g = groupBySpecies(s);
    expect(writePoscar(g.structure).reordered).toBe(false);
    expect(writePoscar(g.structure).text).toBe(writePoscar(s).text);
    expect(groupBySpecies(g.structure).permutation).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
  it('a per-atom MAGMOM handed over in file order moves with its atoms (collinear and non-collinear)', () => {
    const s = poscar('Fe O Fe O\n1 1 1 1', 4);
    // Fe up, O 0, Fe down, O 0 in file order -> written Fe Fe O O
    expect(toWrittenOrder(s, [4, 0, -4, 0])).toEqual([4, -4, 0, 0]);
    expect(toWrittenOrder(s, [0, 0, 4, 0, 0, 0, 0, 0, -4, 0, 0, 0])).toEqual([
      0, 0, 4, 0, 0, -4, 0, 0, 0, 0, 0, 0,
    ]);
    // a wrong count is passed through for the validator to flag
    expect(toWrittenOrder(s, [1, 2, 3])).toEqual([1, 2, 3]);
  });

  const kp = JSON.parse(readFileSync('tests/reference/kpaths.json', 'utf8')).structures as Record<
    string,
    { input: { lattice_rows: number[][]; frac_coords: number[][]; atomic_numbers: number[] } }
  >;
  const SYM = [
    'X',
    'H',
    'He',
    'Li',
    'Be',
    'B',
    'C',
    'N',
    'O',
    'F',
    'Ne',
    'Na',
    'Mg',
    'Al',
    'Si',
    'P',
    'S',
    'Cl',
  ];
  it('every reference structure, its supercells and a shuffled copy', () => {
    for (const [name, { input: d }] of Object.entries(kp)) {
      const s: Structure = {
        lattice: d.lattice_rows as unknown as Structure['lattice'],
        species: d.atomic_numbers.map(
          (z) => SYM[z] ?? `E${z}x`.replace(/\d+/, (q) => 'abcdefghij'[+q % 10]!),
        ),
        frac: d.frac_coords as unknown as Vec3[],
      };
      const shuffled = s.species
        .map((_, i) => i)
        .sort((a, b) => ((a * 7919) % 11) - ((b * 7919) % 11) || a - b);
      for (const v of [
        s,
        { ...s, species: shuffled.map((i) => s.species[i]!), frac: shuffled.map((i) => s.frac[i]!) },
        buildSupercell(s, [
          [2, 0, 0],
          [0, 1, 0],
          [0, 0, 2],
        ]).structure,
        buildSupercell(s, [
          [1, 1, 0],
          [-1, 1, 0],
          [0, 0, 1],
        ]).structure,
      ]) {
        try {
          checkOrder(v);
        } catch (e) {
          throw new Error(`${name}: ${(e as Error).message}`, { cause: e });
        }
      }
    }
  });
});
