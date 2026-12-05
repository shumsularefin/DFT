// E27 numbers: the invented shapes agree beyond r_c, the all-electron one has nodes inside, and the plane-wave counting
// the narration quotes (99 percent of the weight, cutoff energy, count ratio).
import { describe, expect, it } from 'vitest';
import { nodeCount } from '../../physics/paw';
import { curves, encutFor, qNeeded } from './pseudo-smooth';

describe('pseudo-smooth numbers', () => {
  it('the curves agree outside r_c; the pseudo one has no nodes', () => {
    const { ae, ps } = curves(1.5);
    for (const r of [1.5, 2, 4, 7]) expect(ae(r)).toBeCloseTo(ps(r), 12);
    expect(nodeCount(ps, 6)).toBe(0);
    expect(nodeCount(ae, 1.5)).toBeGreaterThan(1);
  });
  it('99 percent of the weight: 2.25 and 14.0 per Angstrom, 19 and 747 eV, more than 200 times the plane waves', () => {
    const { ae, ps } = curves(1.5);
    const qa = qNeeded(ae);
    const qp = qNeeded(ps);
    expect(qp).toBeCloseTo(2.25, 9);
    expect(qa).toBeCloseTo(14, 9);
    expect(Math.round(encutFor(qp))).toBe(19);
    expect(Math.round(encutFor(qa))).toBe(747);
    expect((qa / qp) ** 3).toBeGreaterThan(200);
  });
});
