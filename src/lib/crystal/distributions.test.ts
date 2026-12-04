import { describe, expect, it } from 'vitest';

import { bondAngles, bondLengths, rdf } from './distributions';
import type { Structure } from './types';

const sc = (a: number): Structure => ({
  lattice: [
    [a, 0, 0],
    [0, a, 0],
    [0, 0, a],
  ],
  species: ['Po'],
  frac: [[0, 0, 0]],
});
const rocksalt = (a: number): Structure => ({
  lattice: [
    [a, 0, 0],
    [0, a, 0],
    [0, 0, a],
  ],
  species: ['Na', 'Na', 'Na', 'Na', 'Cl', 'Cl', 'Cl', 'Cl'],
  frac: [
    [0, 0, 0],
    [0.5, 0.5, 0],
    [0.5, 0, 0.5],
    [0, 0.5, 0.5],
    [0.5, 0, 0],
    [0, 0.5, 0],
    [0, 0, 0.5],
    [0.5, 0.5, 0.5],
  ],
});
const shell = (lo: number, hi: number) => (4 / 3) * Math.PI * (hi ** 3 - lo ** 3);

describe('distributions (S-190)', () => {
  it('g(r) of a simple cubic lattice: 6 neighbours at a and 12 at a sqrt 2, in their shells', () => {
    const a = 2.1;
    const g = rdf(sc(a), 4, 0.25);
    expect(g.x).toHaveLength(16);
    expect(g.y[8]).toBeCloseTo((a ** 3 * 6) / shell(2, 2.25), 12);
    expect(g.y[11]).toBeCloseTo((a ** 3 * 12) / shell(2.75, 3), 12);
    expect(g.y[0]).toBe(0);
  });

  it('partial g(r) of rock salt: Na-Cl first shell of 6 at a/2, no Na-Na there', () => {
    const a = 5.64;
    const s = rocksalt(a);
    const naCl = rdf(s, 4, 0.2, 'Na', 'Cl');
    const k = Math.floor(a / 2 / 0.2);
    // V / (N_Na N_Cl) * (4 Na x 6 Cl) / shell
    expect(naCl.y[k]).toBeCloseTo((a ** 3 * 24) / (4 * 4 * shell(k * 0.2, (k + 1) * 0.2)), 10);
    expect(rdf(s, 4, 0.2, 'Na', 'Na').y[k]).toBe(0);
  });

  it('bond lengths count each pair once, also with only one element given', () => {
    expect(bondLengths(sc(2.1), 2.5, 0.1).n).toBe(3);
    const s = rocksalt(5.64);
    expect(bondLengths(s, 3, 0.1, 'Na', 'Cl').n).toBe(24);
    expect(bondLengths(s, 3, 0.1, 'Na').n).toBe(24);
    expect(bondLengths(s, 3, 0.1).n).toBe(24);
    expect(bondLengths(s, 4.1, 0.1, 'Na', 'Na').n).toBe(24); // 12 Na neighbours of each of 4 Na, halved
  });

  it('bond angles of an octahedron: 12 at 90 degrees and 3 at 180', () => {
    const h = bondAngles(sc(2.1), 2.5, 1);
    expect(h.n).toBe(15);
    expect(h.y[90]).toBe(12);
    expect(h.y[179]).toBe(3);
  });
});
