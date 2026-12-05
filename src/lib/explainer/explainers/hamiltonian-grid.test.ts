// E17 numbers: the table is symmetric, its diagonal is the kinetic energy plus V(0), its eigenvalues are the library's
// solveToy levels, and the narrated sizes and levels are the library's.
import { describe, expect, it } from 'vitest';
import { solveToy } from '../../physics/kp1d';
import { A, explainer, hamiltonian, levels, POT } from './hamiltonian-grid';

describe('hamiltonian-grid numbers', () => {
  it('symmetric, with V(0) added to the kinetic diagonal', () => {
    const h = hamiltonian(200);
    for (let r = 0; r < h.n; r++)
      for (let c = 0; c < h.n; c++) expect(h.H[r * h.n + c]).toBeCloseTo(h.H[c * h.n + r]!, 12);
    expect(h.H[0]! - h.T[0]!).toBeCloseTo((POT.v0 * (POT.kind === 'kronig-penney' ? POT.width : 0)) / A, 12);
  });
  it('the levels are the library toy solver at k = 0', () => {
    for (const encut of [100, 250, 400]) {
      const ref = solveToy({ a: A, potential: POT, k: 0, encutEv: encut, nBands: 4 }).energies;
      levels(hamiltonian(encut))
        .slice(0, 4)
        .forEach((e, i) => expect(e).toBeCloseTo(ref[i]!, 9));
    }
  });
  it('narration numbers match', () => {
    const text = explainer.beats.map((b) => b.narration).join(' ');
    const h1 = hamiltonian(50);
    const h4 = hamiltonian(400);
    expect(text).toContain(`${h1.n} plane waves fit`);
    expect(text).toContain(`${h4.n} plane waves and an ${h4.n * h4.n}-entry table`);
    expect(text).toContain(`to ${levels(h1)[0]!.toFixed(2)} eV with them`);
    expect(text).toContain(`from ${levels(h1)[0]!.toFixed(2)} to ${levels(h4)[0]!.toFixed(2)} eV`);
    expect(levels(hamiltonian(50, false))[0]).toBeCloseTo(0, 12);
  });
});
