import { beforeAll, describe, expect, it } from 'vitest';
import { loadMoyoNode } from '../../lib/crystal/moyo-node';
import { analyzeWith, type MoyoApi, type SymmetryOperation } from '../../lib/crystal/symmetry';
import type { Structure } from '../../lib/crystal/types';
import { breaking, isCentrosymmetric, jonesSymbols, sgLabel } from './spaceGroup';

let api: MoyoApi;
beforeAll(async () => {
  api = await loadMoyoNode();
});

const rocksalt = (): Structure => ({
  lattice: [
    [4.2, 0, 0],
    [0, 4.2, 0],
    [0, 0, 4.2],
  ],
  species: ['Mg', 'Mg', 'Mg', 'Mg', 'O', 'O', 'O', 'O'],
  frac: [
    [0, 0, 0],
    [0, 0.5, 0.5],
    [0.5, 0, 0.5],
    [0.5, 0.5, 0],
    [0.5, 0.5, 0.5],
    [0.5, 0, 0],
    [0, 0.5, 0],
    [0, 0, 0.5],
  ],
});

describe('the Builder space group (D-171)', () => {
  it('names rock salt Fm-3m (No. 225), centrosymmetric (S-105)', () => {
    const r = analyzeWith(api, rocksalt(), { symprec: 1e-3 });
    expect(sgLabel(r)).toBe('Fm-3m (No. 225)');
    expect(isCentrosymmetric(r.operations)).toBe(true);
    expect(jonesSymbols(r.operations)).toContain('-x, -y, -z');
    expect(jonesSymbols(r.operations)).toContain('x, y+1/2, z+1/2');
  });
  it('zinc blende has no inversion (F-43m, S-105)', () => {
    const rs = rocksalt();
    const s: Structure = {
      ...rs,
      frac: rs.frac.map((f, i) => (i < 4 ? f : [f[0] - 0.25, f[1] - 0.25, f[2] - 0.25])),
    };
    const r = analyzeWith(api, s, { symprec: 1e-3 });
    expect(r.number).toBe(216);
    expect(isCentrosymmetric(r.operations)).toBe(false);
  });
  it('writes the 2_1 screw of P2_1/c as -x, y+1/2, -z+1/2 (S-105), snapping a translation within 1e-3', () => {
    const op: SymmetryOperation = {
      rotation: [
        [-1, 0, 0],
        [0, 1, 0],
        [0, 0, -1],
      ],
      translation: [0, 0.4996, 0.5],
    };
    expect(jonesSymbols([op])).toEqual(['-x, y+1/2, -z+1/2']);
  });
  it('falls back to moyo symbol without spaces when the type table is absent', () => {
    expect(sgLabel({ number: 194, hmSymbol: 'P 6_3/m m c' })).toBe('P6_3/mmc (No. 194)');
  });
  it('reports symmetry breaking only when the loosest and tightest tolerance differ', () => {
    const cubic = analyzeWith(api, rocksalt(), { symprec: 1e-3 });
    const rs = rocksalt();
    const s: Structure = { ...rs, frac: rs.frac.map((f, i) => (i === 0 ? [0.002, 0, 0] : f)) };
    const low = analyzeWith(api, s, { symprec: 1e-4 });
    expect(low.number).not.toBe(225);
    expect(
      breaking([
        { tol: 0.0005, result: low },
        { tol: 0.1, result: cubic },
      ]),
    ).toEqual({ loose: 'Fm-3m (No. 225) at 0.1 Å', tight: `${sgLabel(low)} at 0.0005 Å` });
    expect(
      breaking([
        { tol: 0.0005, result: cubic },
        { tol: 0.1, result: cubic },
      ]),
    ).toBeNull();
  });
});
