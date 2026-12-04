// D-140: the structure in its Niggli cell keeps every atom (same Cartesian positions modulo the lattice).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildSupercell } from './supercell';
import { niggliReduce } from './niggli';
import { niggliCell } from './niggliCell';
import { det3 } from './linalg';
import type { Mat3, Structure, Vec3 } from './types';

const kp = JSON.parse(readFileSync('tests/reference/kpaths.json', 'utf8')).structures as Record<
  string,
  { input: { lattice_rows: number[][]; frac_coords: number[][]; atomic_numbers: number[] } }
>;
const cart = (f: readonly number[], L: Mat3): Vec3 =>
  [0, 1, 2].map((k) => f[0]! * L[0][k]! + f[1]! * L[1][k]! + f[2]! * L[2][k]!) as unknown as Vec3;

/** every atom of b sits on an atom of a of the same species, modulo a lattice vector of a */
function sameCrystal(a: Structure, b: Structure) {
  const Li = a.lattice;
  const inv = (v: Vec3) => {
    // fractional coordinates in a's cell by solving v = f L
    const m = Li;
    const d = det3(m);
    const c = (r: Vec3, s: Vec3) => [
      r[1] * s[2] - r[2] * s[1],
      r[2] * s[0] - r[0] * s[2],
      r[0] * s[1] - r[1] * s[0],
    ];
    const x = c(m[1], m[2]);
    const y = c(m[2], m[0]);
    const z = c(m[0], m[1]);
    return [0, 1, 2].map(
      (i) => (v[0] * [x, y, z][i]![0]! + v[1] * [x, y, z][i]![1]! + v[2] * [x, y, z][i]![2]!) / d,
    );
  };
  b.frac.forEach((f, i) => {
    const fa = inv(cart(f, b.lattice));
    const hit = a.frac.some(
      (g, j) =>
        a.species[j] === b.species[i] &&
        fa.every((x, k) => {
          const d = Math.abs(x - g[k]!) % 1;
          return d < 1e-6 || 1 - d < 1e-6;
        }),
    );
    expect(hit, `atom ${i}`).toBe(true);
  });
}

describe('Niggli-reduced cell of a structure (D-140)', () => {
  for (const [name, { input: d }] of Object.entries(kp))
    it(name, () => {
      const s: Structure = {
        lattice: d.lattice_rows as unknown as Mat3,
        species: d.atomic_numbers.map(String),
        frac: d.frac_coords as unknown as Vec3[],
      };
      for (const v of [
        s,
        buildSupercell(s, [
          [1, 1, 0],
          [0, 1, 0],
          [0, 1, 1],
        ]).structure,
      ]) {
        const r = niggliCell(v);
        expect(r.structure.species).toEqual(v.species);
        expect(Math.abs(det3(r.structure.lattice))).toBeCloseTo(Math.abs(det3(v.lattice)), 6);
        expect(Math.abs(det3(r.transform as unknown as Mat3))).toBe(1);
        expect(r.structure.lattice).toEqual(niggliReduce(v.lattice));
        sameCrystal(v, r.structure);
        r.structure.frac.forEach((f) => f.forEach((x) => expect(x >= 0 && x < 1).toBe(true)));
      }
    });
});
