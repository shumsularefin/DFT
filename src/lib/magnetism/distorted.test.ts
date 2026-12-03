// D-128: named orderings on strongly distorted perovskites. The six pseudocubic neighbours of a B site are the six
// nearest (not one distance shell), and displaced A sites take the cube centres of the B grid.
// @source S-058 (A, C, G definitions), S-034 (golden neighbour counts, tests/reference/magnetic_reference.json)
import { describe, expect, it } from 'vitest';
import golden from '../../../tests/reference/magnetic_reference.json';
import { parsePoscar } from '../crystal/poscar';
import { supercell } from '../crystal/structure';
import type { Structure } from '../crystal/types';
import { bondStatistics, namedOrdering, type NamedKind } from './orderings';
import {
  MagneticError,
  hostedPseudocubicGrid,
  repeatsAlong,
  pseudocubicGrid,
  selectMagneticSites,
} from './sublattice';
import { buildComposite, buildOrdering } from '../../components/studio/ordering';

// A relaxed Pbnm NdCuO3 cell supplied by the site owner (c is the long axis). Each Cu has two Cu neighbours at
// 3.59 A along c and four at 4.14 A in the ab plane, 15 % apart, so a single distance shell holds only two.
const NDCUO3 = `Nd4 Cu4 O12
1.0
5.33507122 0 0
0 6.34205783 0
0 0 7.17680555
Nd Cu O
4 4 12
direct
0.97420635 0.89919155 0.75
0.02579365 0.10080845 0.25
0.47420635 0.60080845 0.25
0.52579365 0.39919155 0.75
0.5 0.0 0.5
0.0 0.5 0.5
0.5 0.0 0.0
0.0 0.5 0.0
0.10086249 0.5281695 0.75
0.21750911 0.84044461 0.04457261
0.21750911 0.84044461 0.45542739
0.28249089 0.34044461 0.04457261
0.28249089 0.34044461 0.45542739
0.39913751 0.0281695 0.75
0.60086249 0.97183050 0.25
0.71750911 0.65955539 0.54457261
0.71750911 0.65955539 0.95542739
0.78249089 0.15955539 0.54457261
0.78249089 0.15955539 0.95542739
0.89913751 0.4718305 0.25
`;
const nd = (): Structure => parsePoscar(NDCUO3).structure;

type Counts = { nn_parallel_antiparallel_per_site: number[][] };
const pnmaGolden = (
  golden.orderings.pnma_perovskite_like as unknown as {
    cases: Record<string, { minimal_cell: Counts }>;
  }
).cases;

describe('distorted B sublattice (six nearest neighbours)', () => {
  it('finds three perpendicular axis pairs although the neighbours fall in two distance shells', () => {
    const s = nd();
    const g = pseudocubicGrid(s, selectMagneticSites(s, ['Cu']));
    expect(g.coords).toHaveLength(4);
    expect(g.maxResidual).toBeLessThan(0.05);
  });

  for (const kind of ['FM', 'A', 'C', 'G'] as NamedKind[]) {
    it(`${kind}: each Cu has the parallel and antiparallel neighbours of the golden Pnma case`, () => {
      const c = namedOrdering(nd(), { kind }, { elements: ['Cu'] });
      // the six pseudocubic neighbours are shells 1 (two along c) and 2 (four in the ab plane) together
      const st = bondStatistics(c, { shells: 2 });
      const got = st.sites.map((x) => [
        x.shells[0]!.parallel + x.shells[1]!.parallel,
        x.shells[0]!.antiparallel + x.shells[1]!.antiparallel,
      ]);
      expect(got).toEqual(pnmaGolden[kind]!.minimal_cell.nn_parallel_antiparallel_per_site);
    });
  }

  it('still refuses a sublattice with more than six equally near neighbours', () => {
    const fcc: Structure = {
      lattice: [
        [4, 0, 0],
        [0, 4, 0],
        [0, 0, 4],
      ],
      frac: [
        [0, 0, 0],
        [0.5, 0.5, 0],
        [0.5, 0, 0.5],
        [0, 0.5, 0.5],
      ],
      species: ['Ni', 'Ni', 'Ni', 'Ni'],
    };
    expect(() => pseudocubicGrid(fcc, [0, 1, 2, 3])).toThrow(MagneticError);
    expect(() => pseudocubicGrid(fcc, [0, 1, 2, 3])).toThrow(/12 nearest/);
  });
});

describe('A sites on the cube centres of the B grid', () => {
  // The same cell with Nd moved to its ideal cube-centre sites: there Nd finds its own pseudocubic grid, an
  // independent route to the same pattern.
  const ideal = (): Structure => {
    const s = nd();
    const frac = s.frac.map((f, i) =>
      s.species[i] === 'Nd' ? ([Math.round(f[0] * 2) / 2, Math.round(f[1] * 2) / 2, f[2]] as typeof f) : f,
    );
    return { ...s, frac };
  };

  it('the displaced Nd sites have no grid of their own, and are placed on the Cu grid', () => {
    const s = nd();
    expect(() => pseudocubicGrid(s, selectMagneticSites(s, ['Nd']))).toThrow(MagneticError);
    const g = hostedPseudocubicGrid(s, selectMagneticSites(s, ['Nd']), selectMagneticSites(s, ['Cu']));
    expect(g.hostElement).toBe('Cu');
    expect(g.maxResidual).toBeLessThan(0.25);
  });

  for (const kind of ['FM', 'A', 'C', 'G'] as NamedKind[]) {
    it(`${kind} on Nd equals the ordering of the ideal Nd sites on their own grid`, () => {
      const displaced = namedOrdering(nd(), { kind }, { elements: ['Nd'] });
      const own = namedOrdering(ideal(), { kind }, { elements: ['Nd'] });
      expect(own.notes.join(' ')).not.toMatch(/cube centres/);
      // FM needs no grid; A, C and G are placed on the Cu grid
      if (kind !== 'FM') expect(displaced.notes.join(' ')).toMatch(/cube centres of the Cu/);
      expect(displaced.signs).toEqual(own.signs);
    });
  }
});

describe('one ordering per element (Builder, D-128)', () => {
  it('a single element gives what buildOrdering gives', () => {
    for (const kind of ['FM', 'A', 'C', 'G'] as NamedKind[]) {
      const one = buildOrdering(nd(), { kind, elements: ['Cu'], magnitudes: { Cu: 1 } });
      const comp = buildComposite(nd(), { sublattices: [{ element: 'Cu', kind, moment: 1 }] });
      expect(one.ok && comp.ok).toBe(true);
      if (one.ok && comp.ok) expect(comp.values).toEqual(one.values);
    }
  });

  it('G on Nd and G on Cu combine site by site in POSCAR order', () => {
    const s = nd();
    const r = buildComposite(s, {
      sublattices: [
        { element: 'Nd', kind: 'G', moment: 3 },
        { element: 'Cu', kind: 'G', moment: 1 },
      ],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const ndG = namedOrdering(s, { kind: 'G' }, { elements: ['Nd'] });
    const cuG = namedOrdering(s, { kind: 'G' }, { elements: ['Cu'] });
    expect(r.values).toEqual(
      s.species.map((x, j) => (x === 'Nd' ? 3 * ndG.signs[j]! : x === 'Cu' ? cuG.signs[j]! : 0)),
    );
    expect(r.det).toBe(1);
  });

  it('a negative moment flips that sublattice only', () => {
    const plus = buildComposite(nd(), {
      sublattices: [
        { element: 'Nd', kind: 'C', moment: 3 },
        { element: 'Cu', kind: 'G', moment: 1 },
      ],
    });
    const minus = buildComposite(nd(), {
      sublattices: [
        { element: 'Nd', kind: 'C', moment: -3 },
        { element: 'Cu', kind: 'G', moment: 1 },
      ],
    });
    expect(plus.ok && minus.ok).toBe(true);
    if (plus.ok && minus.ok) expect(minus.values).toEqual(plus.values.map((v, j) => (j < 4 ? -v : v)));
  });

  it('asks for a moment instead of guessing one', () => {
    const r = buildComposite(nd(), { sublattices: [{ element: 'Cu', kind: 'G', moment: 0 }] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/starting magnitude for Cu/);
  });
});

// D-133: the owner found A-type wrong on NdCuO3 supercells. The stacking axis was chosen as the longest vector of
// the cell, so a 2x1x1 cell (a = 10.67 A) stacked along a. Every supercell must give the parent's pattern: each Cu
// has the sign of the parent Cu it repeats (up to one global flip).
describe('NdCuO3 supercells keep the parent ordering (D-133)', () => {
  const parent = nd();
  const near = (a: number, b: number) => {
    const d = Math.abs(a - b) % 1;
    return d < 1e-3 || 1 - d < 1e-3;
  };
  it('counts the repeats of a supercell along each axis', () => {
    expect(([0, 1, 2] as const).map((i) => repeatsAlong(parent, i))).toEqual([1, 1, 1]);
    expect(([0, 1, 2] as const).map((i) => repeatsAlong(supercell(parent, 2, 3, 1), i))).toEqual([2, 3, 1]);
  });
  for (const d of [
    [2, 1, 1],
    [1, 2, 1],
    [1, 1, 2],
    [2, 2, 1],
    [2, 2, 2],
  ] as const)
    for (const kind of ['A', 'C', 'G'] as const)
      it(`${d.join('x')}: ${kind}-type matches the parent cell site by site`, () => {
        const ref = namedOrdering(parent, { kind }, { elements: ['Cu'] });
        expect(ref.matrix).toEqual([
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ]);
        const big = supercell(parent, d[0], d[1], d[2]);
        const c = namedOrdering(big, { kind }, { elements: ['Cu'], cell: 'as-given' });
        let flip = 0;
        for (const j of c.magneticSites) {
          const f = c.structure.frac[j]!.map((x, i) => x * d[i]!);
          const k = ref.magneticSites.find((m) => ref.structure.frac[m]!.every((x, i) => near(x, f[i]!)))!;
          expect(k).toBeDefined();
          const rel = c.signs[j]! * ref.signs[k]!;
          if (flip === 0) flip = rel;
          expect(rel).toBe(flip);
        }
      });
});
