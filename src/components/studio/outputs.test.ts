import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { studioDoscar, studioEigenval, studioEos } from './outputs';

const dir = 'tests/reference/vasp-outputs';
const expected = JSON.parse(readFileSync(`${dir}/expected.json`, 'utf8'));
const eos = JSON.parse(readFileSync('tests/reference/eos_reference.json', 'utf8')) as {
  cases: { name: string; volumes: number[]; energies: number[]; pymatgen?: Record<string, number> }[];
};

describe('the Builder Analyze step uses the site readers (D-173)', () => {
  it('DOSCAR: energies relative to E_F and both spins, as pymatgen reads them (S-019)', () => {
    const d = studioDoscar(readFileSync(`${dir}/DOSCAR_ispin2_lorbit11`, 'utf8'));
    const exp = expected.DOSCAR_ispin2_lorbit11;
    expect(d.ef).toBeCloseTo(exp.efermi, 6);
    expect(d.spin).toBe(true);
    expect(d.e).toEqual(exp.energies.map((x: number) => x - exp.efermi));
    exp.total_up.forEach((v: number, i: number) => expect(d.up[i]).toBeCloseTo(v, 5));
    exp.total_down.forEach((v: number, i: number) => expect(d.dn![i]).toBeCloseTo(v, 5));
  });

  for (const name of ['EIGENVAL_ispin1', 'EIGENVAL_ispin2'] as const) {
    it(`${name}: bands and the gap match pymatgen (S-019)`, () => {
      const b = studioEigenval(readFileSync(`${dir}/${name}`, 'utf8'));
      const exp = expected[name];
      const [gap, cbm, vbm, direct] = exp.eigenvalue_band_properties;
      expect(b.ispin).toBe(exp.ispin);
      expect(b.nkpts).toBe(exp.nkpt);
      expect(b.nbands).toBe(exp.nbands);
      expect(b.kpts).toEqual(exp.kpoints);
      expect(b.E[0]![0]![0]).toBeCloseTo(exp.eigenvalues_and_occupations_by_spin['1'][0][0][0], 5);
      expect(b.gap!.gap).toBeCloseTo(gap, 5);
      expect(b.gap!.cbm).toBeCloseTo(cbm, 5);
      expect(b.gap!.vbm).toBeCloseTo(vbm, 5);
      expect(b.gap!.direct).toBe(direct);
    });
  }

  it('E(V): third-order Birch-Murnaghan, the same answer as pymatgen (S-061)', () => {
    const c = eos.cases.find((x) => x.name === 'set_a_birch_murnaghan_clean')!;
    const f = studioEos(c.volumes.map((v, i) => [v, c.energies[i]!]));
    expect(f.v0).toBeCloseTo(c.pymatgen!.v0!, 4);
    expect(f.e0).toBeCloseTo(c.pymatgen!.e0!, 6);
    expect(f.b0).toBeCloseTo(c.pymatgen!.b0_GPa!, 1);
    expect(f.b0p).toBeCloseTo(c.pymatgen!.b1!, 2);
    expect(f.inRange).toBe(true);
    expect(f.curve(f.v0)).toBeCloseTo(f.e0, 9);
  });

  it('E(V): fewer than four points is refused', () => {
    expect(() =>
      studioEos([
        [10, -3],
        [11, -3.1],
        [12, -3.05],
      ]),
    ).toThrow();
  });
});
