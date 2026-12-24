// E22 numbers: b_i . a_j = 2 pi delta_ij, the zone has the textbook shape (square, hexagon) and area (2 pi)^2 / A_cell,
// and every point inside is nearer Gamma than any G.
import { describe, expect, it } from 'vitest';
import { area, explainer, gList, probe, reciprocal2d, zone } from './brillouin-build';

const cellArea = (a: number, g: number) => a * a * Math.sin((g * Math.PI) / 180);

describe('brillouin-build numbers', () => {
  it('reciprocal vectors satisfy b_i . a_j = 2 pi delta_ij', () => {
    const g = (70 * Math.PI) / 180;
    const a1 = [4, 0];
    const a2 = [4 * Math.cos(g), 4 * Math.sin(g)];
    const b = reciprocal2d(4, 70);
    const d = (u: number[], v: number[]) => u[0]! * v[0]! + u[1]! * v[1]!;
    expect(d(b[0], a1)).toBeCloseTo(2 * Math.PI, 12);
    expect(d(b[0], a2)).toBeCloseTo(0, 12);
    expect(d(b[1], a2)).toBeCloseTo(2 * Math.PI, 12);
    expect(d(b[1], a1)).toBeCloseTo(0, 12);
  });
  it('square cell: four lines make a square of area (2 pi / a)^2; more lines change nothing', () => {
    const b = reciprocal2d(4, 90);
    const z4 = zone(b, 4, 5);
    expect(z4).toHaveLength(4);
    expect(area(z4)).toBeCloseTo((2 * Math.PI) ** 2 / 16, 10);
    expect(area(zone(b, 8, 5))).toBeCloseTo(area(z4), 10);
  });
  it('hexagonal and oblique cells: area is (2 pi)^2 / A_cell, hexagon has six sides', () => {
    const z6 = zone(reciprocal2d(4, 60), 6, 5);
    expect(z6).toHaveLength(6);
    expect(area(z6)).toBeCloseTo((2 * Math.PI) ** 2 / cellArea(4, 60), 10);
    expect(area(zone(reciprocal2d(5, 75), 8, 5))).toBeCloseTo((2 * Math.PI) ** 2 / cellArea(5, 75), 10);
  });
  it('every zone vertex is no nearer to any G than to Gamma', () => {
    const b = reciprocal2d(4, 72);
    for (const v of zone(b, 8, 5))
      for (const q of gList(b))
        expect(Math.hypot(v[0], v[1])).toBeLessThanOrEqual(Math.hypot(v[0] - q.g[0], v[1] - q.g[1]) + 1e-9);
  });
  it('narration numbers match', () => {
    const text = explainer.beats.map((b) => b.narration).join(' ');
    expect(text).toContain(area(zone(reciprocal2d(4, 90), 4, 5)).toFixed(3));
    expect(text).toContain(area(zone(reciprocal2d(4, 60), 6, 5)).toFixed(3));
  });
  it('the wandering k never comes nearer to another G than to Gamma', () => {
    for (const [g, n] of [
      [90, 4],
      [60, 6],
      [75, 6],
    ] as const) {
      const b = reciprocal2d(4, g);
      for (let t = 0; t < 40; t += 0.37) {
        const { k } = probe(b, n, t);
        for (const q of gList(b))
          expect(Math.hypot(...k)).toBeLessThan(Math.hypot(k[0] - q.g[0], k[1] - q.g[1]) + 1e-9);
      }
    }
  });
});
