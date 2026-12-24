// E12 numbers: the counts are exact powers, the memory is 8 bytes a number, and the narration says what they say.
import { describe, expect, it } from 'vitest';
import { Board } from '../../figure/board';
import { mathPlain } from '../../figure/mathtext';
import { formatBig } from '../../physics/combinatorics';
import { countFor, explainer, gridNumbers, lineNumbers, memory } from './exponential-wall';

describe('exponential-wall numbers', () => {
  it('a line, a grid and a cube of 6 points per axis hold 6, 36 and 216 numbers', () => {
    expect([1, 2, 3].map((n) => lineNumbers(n, 6))).toEqual([6n, 36n, 216n]);
  });
  it('N electrons in 3D need M^(3N) numbers; each one more multiplies by M^3', () => {
    expect(gridNumbers(1, 10)).toBe(1000n);
    expect(gridNumbers(10, 10)).toBe(10n ** 30n);
    expect(gridNumbers(4, 7) / gridNumbers(3, 7)).toBe(343n);
  });
  it('one more electron in space makes the last cube one cell of the next (M^3 cells)', () => {
    expect(countFor(true, 2, 10)).toBe(1000n * countFor(true, 1, 10));
    expect(countFor(false, 3, 6)).toBe(216n);
    expect(countFor(true, 1, 6)).toBe(216n);
  });
  it('caption, axes, table and bars name the same electron at every instant', () => {
    const board = new Board(explainer);
    const seen = new Set<number>();
    for (let t = 0; t <= board.c.total; t += 90) {
      const f = board.render(t);
      // powers are written with a true multiplication sign, never the letter x
      expect(JSON.stringify([f.panels, f.readouts, f.describe]), `${t} ms`).not.toMatch(/\d x \d/);
      const space = f.sample.params.space === true;
      const words = f.panels.map((p) => p.prims.flatMap((q) => (q.k === 'text' ? [mathPlain(q.s)] : [])));
      const [main, , counter] = words as [string[], string[], string[]];
      const caption = main.find((s) => /numbers$/.test(s) && !/one cell/.test(s))!;
      const N = space ? Number(/^(\d+) electron/.exec(caption)![1]) : (caption.match(/×/g) ?? []).length + 1;
      seen.add(space ? N : -N);
      // the axes: x, y, z of this electron, or one axis for each electron so far
      const axes = main.filter((s) => /^[xyz]\d/.test(s));
      if (space) for (const a of axes) expect(a.slice(1), `${t} ms`).toBe(String(N));
      else expect(axes.length, `${t} ms`).toBeLessThanOrEqual(N);
      // the last row of the table (its first cell) and the number of bars
      expect(counter[counter.length - 3], `${t} ms`).toBe(String(N));
      const bars = f.panels[1]!.prims.flatMap((q) => (q.k === 'path' && q.g === 'tower' ? [q.p[0]] : []));
      expect([N - 1, N], `${t} ms`).toContain(new Set(bars).size); // N, or N - 1 on the frame it starts to grow
      expect(new Set(bars).size, `${t} ms`).toBeLessThanOrEqual(N);
      expect(f.readouts[0]!.value).toBe(String(N));
    }
    expect(seen.size).toBe(3 + 10);
    expect(JSON.stringify(board.render(board.c.total).panels[2])).toContain('8.0 × 10');
  });
  it('memory is 8 bytes per number', () => {
    expect(memory(10, 10)).toBe(8n * 10n ** 30n);
  });
  it('narration numbers match', () => {
    const text = explainer.beats.map((b) => b.narration).join(' ');
    for (const n of [6, 36, 216]) expect(text).toContain(`${n} numbers`);
    expect(formatBig(gridNumbers(10, 10))).toBe('1.000 x 10^30');
    expect(text).toContain('10³⁰ numbers: 8 × 10³⁰ bytes');
  });
});
