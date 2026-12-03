import { describe, expect, it } from 'vitest';
import { readStructure } from './io';
import { looksLikeVesta, parseVesta } from './vesta';

// Hand-made files in the layout VESTA writes (D-132). Values are exact by construction, not taken from a source.
const head = () => `#VESTA_FORMAT_VERSION 3.5.0

CRYSTAL

TITLE
Test cell

GROUP
1 1 P 1
SYMOP
`;
const identity =
  ' 0.000000  0.000000  0.000000  1  0  0   0  1  0   0  0  1   1\n -1.0 -1.0 -1.0  0 0 0  0 0 0  0 0 0\n';
const cellp = (a: number) =>
  `TRANM 0\n 0 0 0 1 0 0 0 1 0 0 0 1\nCELLP\n  ${a}  ${a}  ${a}  90.000000  90.000000  90.000000\n  0.000000   0.000000   0.000000   0.000000   0.000000   0.000000\n`;
const struc = (rows: [string, number, number, number][]) =>
  'STRUC\n' +
  rows
    .map(
      ([el, x, y, z], i) =>
        `  ${i + 1} ${el}        ${el}${i + 1}  1.0000   ${x}   ${y}   ${z}    1a       1\n                            0.000000   0.000000   0.000000  0.00`,
    )
    .join('\n') +
  '\n  0 0 0 0 0 0 0\nTHERI 0\n';

describe('VESTA reader (D-132)', () => {
  it('reads a file exported from a POSCAR (identity only) site by site', () => {
    const text =
      head() +
      identity +
      cellp(4) +
      struc([
        ['Sr', 0, 0, 0],
        ['Ti', 0.5, 0.5, 0.5],
        ['O', 0.5, 0.5, 0],
      ]);
    expect(looksLikeVesta(text)).toBe(true);
    const { structure: s } = parseVesta(text);
    expect(s.species).toEqual(['Sr', 'Ti', 'O']);
    expect(s.frac[1]).toEqual([0.5, 0.5, 0.5]);
    expect(s.lattice[0]![0]).toBeCloseTo(4, 12);
    expect(s.lattice[2]![2]).toBeCloseTo(4, 12);
    expect(s.comment).toBe('Test cell');
  });
  it('builds the full cell from symmetry operations (face centring: 2 sites give 8 atoms)', () => {
    const fc = [
      [0, 0, 0],
      [0, 0.5, 0.5],
      [0.5, 0, 0.5],
      [0.5, 0.5, 0],
    ]
      .map((t) => ` ${t.join(' ')}  1 0 0  0 1 0  0 0 1  1`)
      .join('\n');
    const text =
      head() +
      fc +
      '\n -1.0 -1.0 -1.0  0 0 0  0 0 0  0 0 0\n' +
      cellp(5.64) +
      struc([
        ['Na', 0, 0, 0],
        ['Cl', 0.5, 0.5, 0.5],
      ]);
    const r = readStructure('NaCl.vesta', text);
    expect(r.format).toBe('vesta');
    expect(r.structure.species.filter((e) => e === 'Na')).toHaveLength(4);
    expect(r.structure.species.filter((e) => e === 'Cl')).toHaveLength(4);
    expect(r.structure.frac).toContainEqual([0, 0.5, 0.5]);
  });
  it('refuses operations that do not form a group as read, instead of guessing', () => {
    const bad =
      ' 0 0 0  1 0 0  0 1 0  0 0 1  1\n 0.25 0 0  1 0 0  0 1 0  0 0 1  1\n -1.0 -1.0 -1.0  0 0 0  0 0 0  0 0 0\n';
    const text = head() + bad + cellp(4) + struc([['Fe', 0, 0, 0]]);
    expect(() => parseVesta(text)).toThrow(/do not form a group/);
  });
  it('says what is missing', () => {
    expect(() => parseVesta('#VESTA_FORMAT_VERSION 3\nSTRUC\n')).toThrow(/CELLP/);
  });
});
