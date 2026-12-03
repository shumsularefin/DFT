// D-135: robustness of the named orderings, checked against the definitions themselves (S-058, S-177) by an oracle
// that does not use the ordering code: for every magnetic site, its nearest magnetic neighbours are found by brute
// force over periodic images and counted as parallel or antiparallel.
//   FM 6/0, A 4/2 (the 2 antiparallel along the stacking axis), C 2/4 (the 2 parallel along the chain axis), G 0/6,
//   rock-salt II on an fcc sublattice 6/6 among the 12 nearest (ferromagnetic (111) planes, antiparallel neighbours).
// Every structure is also checked after supercells (diagonal and rotated), a shuffled atom order and a shifted origin,
// and the MAGMOM line is checked against the signs in POSCAR order. Structures without a pseudocubic or fcc magnetic
// sublattice must be refused with a MagneticError, never fail in another way.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildSupercell } from '../crystal/supercell';
import type { IntMat3 } from '../crystal/reduction';
import type { Structure, Vec3 } from '../crystal/types';
import { magmomFor } from './magmom';
import { namedOrdering, type MagneticConfiguration, type NamedKind } from './orderings';
import { MagneticError } from './sublattice';

const kp = JSON.parse(readFileSync('tests/reference/kpaths.json', 'utf8')).structures as Record<
  string,
  { input: { lattice_rows: number[][]; frac_coords: number[][]; atomic_numbers: number[] } }
>;
const Z: Record<number, string> = { 8: 'O', 11: 'Na', 17: 'Cl', 22: 'Ti', 29: 'Cu', 38: 'Sr', 60: 'Nd' };
const fixture = (name: string, swap: Record<string, string> = {}): Structure => {
  const d = kp[name]!.input;
  return {
    lattice: d.lattice_rows as unknown as Structure['lattice'],
    species: d.atomic_numbers.map((z) => {
      const e = Z[z] ?? `X${z}`;
      return swap[e] ?? e;
    }),
    frac: d.frac_coords as unknown as Vec3[],
  };
};
const NDCUO3 = parsePoscarText(
  readFileSync('src/lib/magnetism/distorted.test.ts', 'utf8').match(/const NDCUO3 = `([\s\S]*?)`/)![1]!,
);
function parsePoscarText(t: string): Structure {
  const l = t.trim().split(/\n/);
  const L = [2, 3, 4].map((i) => l[i]!.trim().split(/\s+/).map(Number)) as unknown as Structure['lattice'];
  const el = l[5]!.trim().split(/\s+/);
  const n = l[6]!.trim().split(/\s+/).map(Number);
  const species = el.flatMap((e, i) => Array<string>(n[i]!).fill(e));
  const frac = l
    .slice(8, 8 + species.length)
    .map((r) => r.trim().split(/\s+/).slice(0, 3).map(Number) as unknown as Vec3);
  return { lattice: L, species, frac };
}

const cart = (f: Vec3, L: Structure['lattice']): Vec3 =>
  [0, 1, 2].map((k) => f[0] * L[0][k]! + f[1] * L[1][k]! + f[2] * L[2][k]!) as unknown as Vec3;

/** The n nearest magnetic neighbours of site i (brute force, images -2..2); null when the n-th shell is not clear. */
function nearest(c: MagneticConfiguration, i: number, n: number): { j: number; d: Vec3; r: number }[] | null {
  const s = c.structure;
  const out: { j: number; d: Vec3; r: number }[] = [];
  const pi = cart(s.frac[i]!, s.lattice);
  for (const j of c.magneticSites)
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++)
        for (let g = -2; g <= 2; g++) {
          const f = s.frac[j]!;
          const pj = cart([f[0] + a, f[1] + b, f[2] + g], s.lattice);
          const d: Vec3 = [pj[0] - pi[0], pj[1] - pi[1], pj[2] - pi[2]];
          const r = Math.hypot(...d);
          if (r > 1e-6) out.push({ j, d, r });
        }
  out.sort((x, y) => x.r - y.r);
  if (out.length <= n || out[n]!.r < out[n - 1]!.r * 1.05) return null;
  return out.slice(0, n);
}

const WANT: Record<NamedKind, [number, number]> = {
  FM: [6, 0],
  A: [4, 2],
  C: [2, 4],
  G: [0, 6],
  RS2: [6, 6],
};

/** Check a configuration against the definition; returns the axis (A: antiparallel pair, C: parallel pair). */
function check(c: MagneticConfiguration, kind: NamedKind, fcc = false): Vec3 | null {
  const n = kind === 'RS2' || fcc ? 12 : 6;
  let axis: Vec3 | null = null;
  for (const i of c.magneticSites) {
    const nb = nearest(c, i, n);
    expect(nb, `site ${i}: the ${n} nearest magnetic neighbours are not a clear shell`).not.toBeNull();
    const par = nb!.filter((x) => c.signs[x.j] === c.signs[i]);
    const anti = nb!.filter((x) => c.signs[x.j] === -c.signs[i]!);
    expect([par.length, anti.length], `${kind} at site ${i}`).toEqual(
      fcc && kind === 'FM' ? [12, 0] : WANT[kind],
    );
    const pair = kind === 'A' ? anti : kind === 'C' ? par : null;
    if (pair) {
      // the special pair is one line through the site, the same line at every site
      const u = pair[0]!.d.map((x) => x / pair[0]!.r) as unknown as Vec3;
      const v = pair[1]!.d.map((x) => x / pair[1]!.r) as unknown as Vec3;
      expect(u[0] * v[0] + u[1] * v[1] + u[2] * v[2]).toBeLessThan(-0.9);
      if (axis) expect(Math.abs(u[0] * axis[0] + u[1] * axis[1] + u[2] * axis[2])).toBeGreaterThan(0.9);
      else axis = u;
    }
  }
  // a named antiferromagnet is compensated in its cell
  if (kind !== 'FM') expect(c.signs.reduce<number>((a, b) => a + b, 0)).toBe(0);
  // MAGMOM in POSCAR order: one value per atom, the sign of each site times its magnitude
  const m = magmomFor(c, { magnitudes: Object.fromEntries(c.structure.species.map((e) => [e, 2])) });
  const vals = m.magmom
    .replace(/^MAGMOM\s*=\s*/, '')
    .trim()
    .split(/\s+/)
    .flatMap((t) => {
      const r = /^(\d+)\*(.+)$/.exec(t);
      return r ? Array<number>(+r[1]!).fill(Number(r[2])) : [Number(t)];
    });
  expect(vals).toHaveLength(c.structure.species.length);
  m.permutation.forEach((orig, p) => expect(vals[p]).toBe(2 * c.signs[orig]!));
  return axis;
}

const ROT: IntMat3 = [
  [1, 1, 0],
  [-1, 1, 0],
  [0, 0, 1],
];
const variants = (s: Structure): [string, Structure][] => {
  const shuffled = s.species.map((_, i) => i).sort((a, b) => ((a * 7919) % 13) - ((b * 7919) % 13) || a - b);
  return [
    ['as given', s],
    [
      '2x1x1',
      buildSupercell(s, [
        [2, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ]).structure,
    ],
    [
      '1x2x1',
      buildSupercell(s, [
        [1, 0, 0],
        [0, 2, 0],
        [0, 0, 1],
      ]).structure,
    ],
    [
      '1x1x2',
      buildSupercell(s, [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 2],
      ]).structure,
    ],
    [
      '2x2x2',
      buildSupercell(s, [
        [2, 0, 0],
        [0, 2, 0],
        [0, 0, 2],
      ]).structure,
    ],
    ['rotated sqrt2 x sqrt2 x 1', buildSupercell(s, ROT).structure],
    [
      'shuffled atoms',
      { ...s, species: shuffled.map((i) => s.species[i]!), frac: shuffled.map((i) => s.frac[i]!) },
    ],
    [
      'shifted origin',
      { ...s, frac: s.frac.map((f) => [f[0] + 0.137, f[1] + 0.291, f[2] + 0.413] as unknown as Vec3) },
    ],
  ];
};

const CASES: {
  name: string;
  s: Structure;
  el: string;
  kinds: NamedKind[];
  axisOf?: (s: Structure) => Vec3;
}[] = [
  {
    name: 'cubic perovskite (Ti site)',
    s: fixture('cubic_perovskite_SrTiO3'),
    el: 'Ti',
    kinds: ['FM', 'A', 'C', 'G'],
  },
  {
    name: 'tetragonal perovskite (c stretched 6 %)',
    s: (() => {
      const s = fixture('cubic_perovskite_SrTiO3');
      return {
        ...s,
        lattice: [
          s.lattice[0],
          s.lattice[1],
          s.lattice[2].map((x) => x * 1.06),
        ] as unknown as Structure['lattice'],
      };
    })(),
    el: 'Ti',
    kinds: ['FM', 'A', 'C', 'G'],
  },
  {
    name: 'Pnma perovskite (Cu, long b)',
    s: fixture('pnma_perovskite_like'),
    el: 'Cu',
    kinds: ['FM', 'A', 'C', 'G'],
  },
  { name: 'Pbnm NdCuO3 (Cu, long c)', s: NDCUO3, el: 'Cu', kinds: ['FM', 'A', 'C', 'G'] },
  {
    name: 'rock salt (Na as the magnetic fcc site)',
    s: fixture('rocksalt_NaCl', { Na: 'Ni' }),
    el: 'Ni',
    kinds: ['FM', 'RS2'],
  },
];

describe('named orderings against their definitions, on every variant of each structure (D-135)', () => {
  for (const cs of CASES)
    for (const kind of cs.kinds)
      it(`${cs.name}: ${kind}`, () => {
        let axis0: Vec3 | null = null;
        for (const [vname, s] of variants(cs.s)) {
          let c: MagneticConfiguration;
          try {
            c = namedOrdering(s, { kind }, { elements: [cs.el] });
          } catch (e) {
            throw new Error(`${vname}: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
          }
          const axis = check(c, kind, cs.name.startsWith('rock salt'));
          // the stacking or chain axis is the same direction in space for every variant of a non-cubic cell
          if (axis && !cs.name.startsWith('cubic')) {
            if (!axis0) axis0 = axis;
            else
              expect(
                Math.abs(axis[0] * axis0[0] + axis[1] * axis0[1] + axis[2] * axis0[2]),
                `${vname}: the ${kind} axis moved`,
              ).toBeGreaterThan(0.9);
          }
        }
      });
});

describe('every other test structure is either ordered correctly or refused clearly (D-135)', () => {
  for (const name of Object.keys(kp))
    it(name, () => {
      const s = fixture(name);
      for (const el of [...new Set(s.species)])
        for (const kind of ['FM', 'A', 'C', 'G', 'RS2'] as const) {
          let c: MagneticConfiguration | undefined;
          try {
            c = namedOrdering(s, { kind }, { elements: [el] });
          } catch (e) {
            expect(e, `${name} ${el} ${kind}: ${String(e)}`).toBeInstanceOf(MagneticError);
            expect((e as Error).message.length).toBeGreaterThan(20);
            continue;
          }
          // what is built must meet the definition whenever the neighbour shell is clear
          const n = kind === 'RS2' ? 12 : 6;
          if (c.magneticSites.every((i) => nearest(c!, i, n))) check(c, kind);
        }
    });
});
