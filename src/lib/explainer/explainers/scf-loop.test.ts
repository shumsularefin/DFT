// E16 numbers: the explainer reads the library loop, which converges to the same energy for every mixing; the iteration
// counts in the narration are the library's, and the mixing rule holds between consecutive inputs.
import { describe, expect, it } from 'vitest';
import { explainer, iterationOf, loop, TOL } from './scf-loop';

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
});
