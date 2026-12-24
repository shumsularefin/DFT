// Every registered explainer obeys the rules of docs/milestones/M17-animated-explainers.md section 1 (M17.1, D-177).
import { describe, expect, it } from 'vitest';
import sources from '../../data/sources.json';
import { Board, MAIN, withSmooth } from '../figure/board';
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
      it('every drawing and table describes itself through the story, without broken numbers', () => {
        const board = new Board(def);
        for (let t = 0; t <= board.c.total; t += board.c.total / 12) {
          const p = withSmooth(def, board.c, sample(def, board.c, t));
          for (const s of [
            ...(def.art ?? []).map((a) => a.build(p, MAIN).describe),
            ...(def.tables ?? []).map((x) => x.build(p).caption),
          ]) {
            expect(s.trim().length, s).toBeGreaterThan(10);
            expect(s).not.toMatch(/NaN|undefined|Infinity/);
          }
        }
      });
      it('writes the unit as Å, not as A', () => {
        for (const x of [
          def.summary,
          def.banner ?? '',
          ...def.beats.map((b) => b.narration),
          ...def.terms.map((t) => t.meaning),
        ])
          expect(x).not.toMatch(/\d\s?A\b|\bper A\b/);
      });
      it('tags terms in the equation', () => {
        expect(termsInTex(def.equation).length).toBe(def.terms.length);
      });
    });
  }
});
