import { describe, expect, it } from 'vitest';
import golden from '../../../../tests/reference/magnetic_reference.json';
import { parsePoscar } from '../../../lib/crystal/poscar';
import { validateSpec } from '../../../lib/scene/spec';
import { buildComposite } from '../../studio/ordering';
import { magmomFor } from '../../../lib/magnetism/magmom';
import { buildNamed, EXAMPLE_POSCAR, request, sceneFor, suggestedElements } from './magneticModel';

const cell = parsePoscar(EXAMPLE_POSCAR).structure;

describe('magnetic model', () => {
  it('suggests the d-block element of the example, never a moment', () => {
    expect(suggestedElements(cell)).toEqual(['Mn']);
  });
  it('builds one common cell for the batch, with the golden determinant', () => {
    const b = buildNamed(cell, ['FM', 'A', 'C', 'G'], 'G', 'auto', ['Mn'], true);
    expect(b.error).toBeUndefined();
    expect(b.det).toBe(golden.common_supercell.cubic_perovskite_SrTiO3.det);
    expect(new Set(b.batch.map((c) => c.structure.species.length)).size).toBe(1);
  });
  it('builds the smallest cell for G on its own', () => {
    const b = buildNamed(cell, ['G'], 'G', 'auto', ['Mn'], false);
    expect(b.current!.structure.species.length).toBe(
      golden.orderings.cubic_perovskite_SrTiO3.cases.G.minimal_cell.n_atoms,
    );
  });
  it('turns a configuration into a valid scene with spins and optional polyhedra', () => {
    const c = buildNamed(cell, ['G'], 'G', 'auto', ['Mn'], false).current!;
    const spec = sceneFor(c, { Mn: 4 }, { polyhedra: true, repeat: false, selected: 2 });
    expect(validateSpec(spec)).toEqual([]);
    expect(spec.spins!.filter((x) => x === 4).length).toBe(1);
    expect(spec.spins!.filter((x) => x === -4).length).toBe(1);
    expect(spec.show!.polyhedra!.ligand).toEqual(['O']);
    expect(spec.badge).toBe('computed');
  });
  it('passes an axis only to A and C', () => {
    expect(request('A', 1)).toEqual({ kind: 'A', axis: 1 });
    expect(request('G', 1)).toEqual({ kind: 'G' });
  });
  it('reports an unfittable request as a message, not a crash', () => {
    const b = buildNamed(cell, ['G'], 'G', 'auto', ['Xx'], true);
    expect(b.error).toBeTruthy();
  });

  // The site owner's relaxed Pbnm NdCuO3 (same cell as src/lib/magnetism/distorted.test.ts).
  const nd = parsePoscar(`Nd4 Cu4 O12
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
`).structure;
  it('suggests only Cu for NdCuO3 (rare earth unticked when a d-block element is present)', () => {
    expect(suggestedElements(nd)).toEqual(['Cu']);
  });
  it('orders Nd and Cu each on its own sublattice, matching the Builder composite (D-131)', () => {
    const b = buildNamed(nd, ['FM', 'A', 'C', 'G'], null, 'auto', ['Nd', 'Cu'], true);
    expect(b.error).toBeUndefined();
    for (const [i, kind] of (['FM', 'A', 'C', 'G'] as const).entries()) {
      const c = b.batch[i]!;
      const mine = magmomFor({ ...c, magnitudes: c.signs.map((x) => Math.abs(x)) }).magmom;
      const ref = buildComposite(nd, {
        sublattices: [
          { element: 'Nd', kind, moment: 1 },
          { element: 'Cu', kind, moment: 1 },
        ],
        cell: 'common',
      });
      expect(ref.ok).toBe(true);
      if (ref.ok) expect(mine).toBe(ref.magmom);
    }
  });
});
