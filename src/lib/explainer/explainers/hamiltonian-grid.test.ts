// E17 numbers: the table is symmetric, its diagonal is the kinetic energy plus V(0), its eigenvalues are the library's
// solveToy levels, and the narrated sizes and levels are the library's.
import { describe, expect, it } from 'vitest';
import { fourier, solveToy } from '../../physics/kp1d';
import { A, barrierAt, explainer, hamiltonian, levels, lowestAt, POT, waveAt } from './hamiltonian-grid';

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
  it('the convergence curve reads the same levels', () => {
    for (const e of [10, 50, 179, 400]) expect(lowestAt(e)).toBeCloseTo(levels(hamiltonian(e))[0]!, 12);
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
  it('the drawn waves and barriers give the entries of the table, sign included', () => {
    const N = 60000;
    for (const m of [0, 1, 2, 4]) {
      let s = 0;
      for (let i = 0; i < N; i++) s += barrierAt((i + 0.5) / N) * waveAt(m, (i + 0.5) / N);
      expect(s / N).toBeCloseTo(fourier(POT, A, m), 3);
    }
    expect(fourier(POT, A, 1)).toBeCloseTo(3.31, 2);
  });
  it('the amber blocks are drawn where the barriers are', () => {
    const { prims } = explainer.art![0]!.build({ fill: 2, encut: 50 }, { W: 600, H: 400 });
    const blocks = prims.filter(
      (q) => q.k === 'path' && q.g === 'offdiag' && q.fill === 'amber' && q.stroke === 'ink',
    );
    expect(blocks).toHaveLength(2);
    for (const b of blocks) {
      const u = b.k === 'path' ? ((b.p[0]! + b.p[2]!) / 2 - 392) / 194 : NaN;
      expect(waveAt(1, u)).toBeCloseTo(1, 9);
      expect(barrierAt(u)).toBe(POT.v0);
    }
  });
});
