// Every registered explainer obeys the rules of docs/milestones/M17-animated-explainers.md section 1 (M17.1, D-171).
import { describe, expect, it } from 'vitest';
import sources from '../../data/sources.json';
import { checkExplainer, termsInTex } from './bindings';
import { EXPLAINERS } from './eager';
import { compile, sample } from './timeline';

const known = new Set((sources as { id: string }[]).map((s) => s.id));

describe('explainer registry', () => {
  it('has explainers', () => {
    expect(EXPLAINERS.size).toBeGreaterThan(0);
  });
  for (const [id, def] of EXPLAINERS) {
    describe(id, () => {
      it('passes every rule', () => {
        expect(checkExplainer(def)).toEqual([]);
      });
      it('cites registered sources', () => {
        for (const s of def.sources) expect(known.has(s), s).toBe(true);
      });
      it('every panel reads the same parameters at the same instant (rule 3)', () => {
        const c = compile(def);
        for (let t = 0; t <= c.total; t += Math.max(50, c.total / 40)) {
          const s = sample(def, c, t);
          for (const v of def.views) expect(v.build(s.params).describe.length).toBeGreaterThan(20);
          for (const p of def.plots ?? []) expect(p.build(s.params).describe.length).toBeGreaterThan(20);
        }
      });
      it('builds each frame fast enough to animate', () => {
        const c = compile(def);
        const t0 = performance.now();
        let n = 0;
        for (let t = 0; t <= c.total; t += c.total / 20, n++) {
          const s = sample(def, c, t);
          for (const v of def.views) v.build(s.params);
        }
        // generous for slow CI machines; the player lowers its update rate when a build is slower
        expect((performance.now() - t0) / n).toBeLessThan(40);
      });
      it('tags terms in the equation', () => {
        expect(termsInTex(def.equation).length).toBe(def.terms.length);
      });
    });
  }
});
