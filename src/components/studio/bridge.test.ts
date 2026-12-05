import { describe, expect, it } from 'vitest';
import { SiteBridge } from './bridge';
import { parsePoscar } from '../../lib/crystal/poscar';

// Two Na atoms 0.4 Angstrom apart in a 10 Angstrom cube: the B001 case from src/lib/chem/validity.test.ts.
const TWO_NA = `two Na
1.0
10 0 0
0 10 0
0 0 10
Na
2
Direct
0.2 0.2 0.2
0.24 0.2 0.2
`;

describe('SiteBridge (DFT Studio to the site code)', () => {
  it('runs the site structure checks on Studio POSCAR text', () => {
    const issues = SiteBridge.check(TWO_NA);
    const b001 = issues.find((i) => i.code === 'B001');
    expect(b001?.severity).toBe('error');
    expect(b001?.atoms).toEqual([0, 1]);
    expect(b001?.fixes[0]).toMatch(/Merge/);
  });
  it('applies the main fix through the same code as the site (merge to the midpoint)', () => {
    const i = SiteBridge.check(TWO_NA).findIndex((x) => x.code === 'B001');
    const fixed = SiteBridge.applyFix(TWO_NA, i, 0)!;
    const s = parsePoscar(fixed).structure;
    expect(s.species).toEqual(['Na']);
    expect(s.frac[0]![0]).toBeCloseTo(0.22, 12);
    expect(SiteBridge.check(fixed).some((x) => x.code === 'B001')).toBe(false);
    expect(SiteBridge.applyFix(TWO_NA, 99)).toBeNull();
  });
  it('gate blocks errors without a reason and writes the reason into the comment line', () => {
    expect(SiteBridge.gate(TWO_NA).allowed).toBe(false);
    expect(SiteBridge.gate(TWO_NA).blocking[0]).toMatch(/^B001/);
    const g = SiteBridge.gate(TWO_NA, 'testing a dimer');
    expect(g.allowed).toBe(true);
    expect(g.poscar.split('\n')[0]).toContain('testing a dimer');
  });
  it('clean-up operations return POSCAR text (merge works within 0.1 Angstrom, rules.ts mergeDistance)', () => {
    expect(SiteBridge.op('merge', TWO_NA).changed).toBe(false); // 0.4 Angstrom apart: not a duplicate
    const dup = TWO_NA.replace('0.24 0.2 0.2', '0.205 0.2 0.2'); // 0.05 Angstrom apart
    const merged = SiteBridge.op('merge', dup);
    expect(merged.changed).toBe(true);
    expect(parsePoscar(merged.poscar).structure.species).toEqual(['Na']);
  });
  it('exposes the handbook templates and Z = 1 to 103 on the periodic-table grid', () => {
    const per = SiteBridge.templates.find((t) => t.id === 'perovskite')!;
    expect(parsePoscar(per.poscar).structure.species).toHaveLength(5);
    expect(SiteBridge.elements).toHaveLength(103);
    const la = SiteBridge.elements.find((e) => e.symbol === 'La')!;
    const fe = SiteBridge.elements.find((e) => e.symbol === 'Fe')!;
    expect([la.row, la.col]).toEqual([9, 4]);
    expect([fe.row, fe.col]).toEqual([4, 8]);
  });
  it('runs the site INCAR rules on Studio input', () => {
    const out = SiteBridge.validateIncar('ISMEAR = -5\nSIGMA = 0.05\n', TWO_NA);
    expect(Array.isArray(out)).toBe(true);
    for (const r of out) expect(r.rule).toMatch(/^[A-Z]+-?\d+/);
  });
  it('lists the Input Builder tasks and writes a preset INCAR with ENCUT from ENMAX and MAGMOM (D-108)', () => {
    expect(SiteBridge.tasks.map((t) => t.id)).toContain('convergence');
    expect(SiteBridge.tasks.map((t) => t.id)).toContain('phonon-finite-displacement');
    const inc = SiteBridge.presetIncar('convergence', 400, '2*4.0');
    expect(inc).toMatch(/^ENCUT\s*=\s*\d+/m);
    expect(inc).toMatch(/^ISPIN\s*=\s*2/m);
    expect(inc).toMatch(/^MAGMOM\s*=\s*2\*4\.0/m);
    expect(SiteBridge.presetIncar('no-such-task')).toBe('');
  });
});

describe('SiteBridge.readPoscarOrXyz: the Builder reads POSCAR and XYZ with the site readers (D-173)', () => {
  const vasp5 = 'MgO\n1.0\n4.2 0 0\n0 4.2 0\n0 0 4.2\nMg O\n1 1\nDirect\n0 0 0\n0.5 0.5 0.5\n';
  it('reads a VASP 5 POSCAR', () => {
    const r = SiteBridge.readPoscarOrXyz('POSCAR', vasp5);
    expect(r.species).toEqual(['Mg', 'O']);
    expect(r.frac[1]).toEqual([0.5, 0.5, 0.5]);
    expect(r.comment).toBe('MgO');
    expect(r.selective).toBeNull();
  });
  it('takes the element from a POTCAR-style name such as Mg_pv', () => {
    const r = SiteBridge.readPoscarOrXyz('POSCAR', vasp5.replace('Mg O', 'Mg_pv O'));
    expect(r.species).toEqual(['Mg', 'O']);
  });
  it('refuses a VASP 4 POSCAR without element names instead of inventing them', () => {
    expect(() => SiteBridge.readPoscarOrXyz('POSCAR', vasp5.replace('Mg O\n', ''))).toThrow(
      /no line of element names/,
    );
  });
  it('a negative scale is the cell volume, and Cartesian coordinates are scaled with the cell (S-019)', () => {
    const text = 'x\n-8\n1 0 0\n0 1 0\n0 0 1\nSi\n1\nCartesian\n0.5 0.5 0.5\n';
    const r = SiteBridge.readPoscarOrXyz('POSCAR', text);
    expect(r.lattice[0][0]).toBeCloseTo(2, 12);
    expect(r.frac[0]![0]).toBeCloseTo(0.5, 12);
  });
  it('reads an XYZ molecule into a box', () => {
    const r = SiteBridge.readPoscarOrXyz('structure.xyz', '2\nH2\nH 0 0 0\nH 0 0 0.74\n');
    expect(r.species).toEqual(['H', 'H']);
    expect(r.warnings.join(' ')).toMatch(/box/);
  });
});
