// Ready-made solids (M18, D-182), checked against plain geometry.
import { describe, expect, it } from 'vitest';
import { cross, dot, normalize, sub, type Vec3 } from '../viewer3d/math';
import type { MeshLayer } from '../viewer3d/types';
import { curtain, frame4, numbers, quad, solidCell } from './shapes3d';

const corner = (l: MeshLayer, i: number): Vec3 => [
  l.positions[3 * i]!,
  l.positions[3 * i + 1]!,
  l.positions[3 * i + 2]!,
];
const triangles = (l: MeshLayer): [Vec3, Vec3, Vec3][] =>
  Array.from({ length: l.indices!.length / 3 }, (_, t) => [
    corner(l, l.indices![3 * t]!),
    corner(l, l.indices![3 * t + 1]!),
    corner(l, l.indices![3 * t + 2]!),
  ]);
const area = (l: MeshLayer) =>
  triangles(l).reduce((s, [a, b, c]) => s + Math.hypot(...cross(sub(b, a), sub(c, a))) / 2, 0);
/** Volume enclosed by outward-facing triangles (divergence theorem). */
const volume = (ls: MeshLayer[]) =>
  ls.flatMap(triangles).reduce((s, [a, b, c]) => s + dot(a, cross(b, c)) / 6, 0);

const right: Vec3[] = [
  [2, 0, 0],
  [0.5, 3, 0],
  [0.2, 0.4, 4],
];

describe('solidCell', () => {
  const cell = (L: Vec3[], o: Vec3 = [1, -2, 3]) =>
    solidCell(L, o, ['rust', 'amber', 'blue'], 'cell') as MeshLayer[];

  it('encloses the volume of the cell with every face turned outwards, for either handedness', () => {
    // |a . (b x c)| = 2 * 3 * 4 for a triangular matrix
    expect(volume(cell(right))).toBeCloseTo(24, 9);
    expect(volume(cell([right[1]!, right[0]!, right[2]!]))).toBeCloseTo(24, 9);
  });

  it('has the eight corners of the cell', () => {
    const pts = new Set(
      cell(right, [0, 0, 0]).flatMap((l) =>
        Array.from({ length: 8 }, (_, i) =>
          corner(l, i)
            .map((x) => x.toFixed(6))
            .join(),
        ),
      ),
    );
    expect(pts.size).toBe(8);
    expect(pts).toContain(['2.700000', '3.400000', '4.000000'].join());
  });

  it('gives each pair of faces the tone of its cell vector', () => {
    const cube = cell([
      [2, 0, 0],
      [0, 2, 0],
      [0, 0, 2],
    ]);
    expect(cube.map((l) => l.color)).toEqual(['rust', 'amber', 'blue']);
    cube.forEach((l, i) => {
      expect(area(l)).toBeCloseTo(8, 9); // two faces of 2 x 2
      for (const [a, b, c] of triangles(l))
        expect(Math.abs(normalize(cross(sub(b, a), sub(c, a)))[i]!)).toBeCloseTo(1, 9);
    });
  });

  it('passes the name once and the opacity to all faces', () => {
    const ls = solidCell(right, [0, 0, 0], ['rust', 'amber', 'blue'], 'g', {
      name: 'Cell',
      opacity: 0.4,
    }) as MeshLayer[];
    expect(ls.map((l) => l.name)).toEqual(['Cell', undefined, undefined]);
    expect(ls.map((l) => l.opacity)).toEqual([0.4, 0.4, 0.4]);
  });
});

describe('curtain', () => {
  const top = Array.from({ length: 201 }, (_, i): Vec3 => [i / 100, 0, 3]);
  const drop = (p: Vec3): Vec3 => [p[0], p[1], 0];

  it('covers the area between the curve and its base', () => {
    expect(area(curtain(top, drop, 'teal', 'c'))).toBeCloseTo(6, 9);
    // under a slope: a triangle of base 2 and height 2
    const slope = Array.from({ length: 41 }, (_, i): Vec3 => [i / 20, 0, i / 20]);
    expect(area(curtain(slope, drop, 'teal', 'c'))).toBeCloseTo(2, 9);
  });

  it('thins a dense curve but keeps both ends', () => {
    const c = curtain(top, drop, 'teal', 'c', { max: 50 });
    const n = c.positions.length / 3;
    expect(n / 2).toBeLessThanOrEqual(52);
    expect(corner(c, 0)).toEqual([0, 0, 3]);
    expect(corner(c, n - 2)).toEqual([2, 0, 3]);
    expect(Math.max(...c.indices!)).toBe(n - 1);
  });
});

describe('quad, frame4 and numbers', () => {
  const q: [Vec3, Vec3, Vec3, Vec3] = [
    [0, 0, 0],
    [3, 0, 0],
    [3, 2, 0],
    [0, 2, 0],
  ];
  it('fills and outlines the same four corners', () => {
    expect(area(quad(...q, 'amber', 'g'))).toBe(6);
    const f = frame4(...q, 'ink', 'g', 2);
    expect(f.segments.reduce((s, [a, b]) => s + Math.hypot(...sub(b, a)), 0)).toBe(10);
    expect(f.segments[3]![1]).toEqual(q[0]);
    expect(f.px).toBe(2);
  });
  it('lets options override the defaults', () => {
    expect(quad(...q, 'amber', 'g', { opacity: 0.5, flat: false })).toMatchObject({
      opacity: 0.5,
      flat: false,
    });
  });
  it('sets numbers into the scene, not on top of it', () => {
    expect(numbers([{ text: '1', at: [0, 0, 0] }], 'n')).toMatchObject({
      kind: 'labels',
      group: 'n',
      inScene: true,
    });
  });
});
