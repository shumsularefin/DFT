// E16 numbers: the explainer reads the library loop, which converges to the same energy for every mixing; the iteration
// counts in the narration are the library's, and the mixing rule holds between consecutive inputs.
import { describe, expect, it } from 'vitest';
import type { Prim } from '../../figure/prim';
import { explainer, iterationOf, loop, magnification, TOL } from './scf-loop';

describe('scf-loop numbers', () => {
  it('every mixing reaches the threshold and the same energy', () => {
    const e = loop(0.3).energy;
    for (const a of [0.5, 1]) {
      expect(loop(a).converged).toBe(true);
      expect(loop(a).energy).toBeCloseTo(e, 5);
    }
    expect(loop(0.3).iterations.at(-1)!.residual).toBeLessThan(TOL);
  });
  it('the next input is (1 - alpha) n_in + alpha n_out', () => {
    const r = loop(0.3);
    const a = r.iterations[2]!;
    const b = r.iterations[3]!;
    for (const j of [100, 149, 180])
      expect(b.densityIn[j]!).toBeCloseTo(0.7 * a.densityIn[j]! + 0.3 * a.densityOut[j]!, 12);
  });
  it('the step parameter is clamped to the iterations taken', () => {
    expect(iterationOf({ alpha: '1', it: 30, stage: 0 }).i).toBe(loop(1).iterations.length);
  });
  it('narration numbers match', () => {
    const text = explainer.beats.map((b) => b.narration).join(' ');
    expect(text).toContain(`After ${loop(0.3).iterations.length} turns`);
    expect(text).toContain(`converges in ${loop(1).iterations.length} turns`);
  });
  it('the change is drawn on the scale of the densities times the factor written under it', () => {
    const range = (prims: Prim[], g: string) => {
      const y = prims.flatMap((q) => (q.k === 'path' && q.g === g ? q.p.filter((_, i) => i % 2) : []));
      return [Math.min(...y), Math.max(...y)] as const;
    };
    const sampled = (_: number, j: number) => j % 2 === 0; // the curves are drawn through every other grid point
    for (const it of [1, 2, 9, 17, 30]) {
      const q = loop(0.3).iterations[it - 1]!;
      const f = magnification(q);
      const { prims } = explainer.art![0]!.build({ alpha: '0.3', it, stage: 3 }, { W: 600, H: 400 });
      const face = prims.find(
        (v) => v.k === 'path' && v.g === 'n-in' && v.closed && v.fill === 'teal' && v.stroke === 'ink',
      )!;
      const y = face.k === 'path' ? face.p.filter((_, i) => i % 2) : [];
      const perUnit = (Math.max(...y) - Math.min(...y)) / Math.max(...q.densityIn.filter(sampled));
      const d = q.densityOut.map((v, j) => v - q.densityIn[j]!).filter(sampled);
      const [lo, hi] = range(prims, 'change');
      expect((hi - lo) / ((Math.max(...d) - Math.min(...d)) * f)).toBeCloseTo(perUnit, 1);
      expect(hi - lo).toBeGreaterThan(16);
    }
  });
});
