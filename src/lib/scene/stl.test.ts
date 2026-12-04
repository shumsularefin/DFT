import { describe, expect, it } from 'vitest';

import { meshVolume, readBinaryStl, stlBytes, writeBinaryStl } from './stl';

// a unit cube, two triangles per face, wound counter-clockwise seen from outside
const quad = (a: number[], b: number[], c: number[], d: number[]) => [...a, ...b, ...c, ...a, ...c, ...d];
const C = (x: number, y: number, z: number) => [x, y, z];
const cube = [
  ...quad(C(0, 0, 0), C(0, 1, 0), C(1, 1, 0), C(1, 0, 0)), // z = 0, normal -z
  ...quad(C(0, 0, 1), C(1, 0, 1), C(1, 1, 1), C(0, 1, 1)), // z = 1, +z
  ...quad(C(0, 0, 0), C(1, 0, 0), C(1, 0, 1), C(0, 0, 1)), // y = 0, -y
  ...quad(C(0, 1, 0), C(0, 1, 1), C(1, 1, 1), C(1, 1, 0)), // y = 1, +y
  ...quad(C(0, 0, 0), C(0, 0, 1), C(0, 1, 1), C(0, 1, 0)), // x = 0, -x
  ...quad(C(1, 0, 0), C(1, 1, 0), C(1, 1, 1), C(1, 0, 1)), // x = 1, +x
];

describe('binary STL (S-193)', () => {
  it('one triangle: 84 + 50 bytes, the count, the right-hand normal and the scaled vertices', () => {
    const buf = writeBinaryStl([0, 0, 0, 1, 0, 0, 0, 1, 0], 10, 'test');
    expect(buf.byteLength).toBe(134);
    expect(stlBytes(1)).toBe(134);
    const s = readBinaryStl(buf);
    expect(s.n).toBe(1);
    expect([...s.normals]).toEqual([0, 0, 1]);
    expect([...s.positions]).toEqual([0, 0, 0, 10, 0, 0, 0, 10, 0]);
    expect(new DataView(buf).getUint16(132, true)).toBe(0);
    expect(String.fromCharCode(...new Uint8Array(buf, 0, 4))).toBe('test');
  });

  it('a header never starts with "solid", so the file is not read as ASCII STL', () => {
    const buf = writeBinaryStl([], 1, 'solid model');
    expect(buf.byteLength).toBe(84);
    expect(String.fromCharCode(...new Uint8Array(buf, 0, 5))).not.toBe('solid');
  });

  it('a unit cube wound outward encloses volume 1, scaled by 10 gives 1000, and its normals point out', () => {
    expect(cube.length).toBe(12 * 9);
    expect(meshVolume(cube)).toBeCloseTo(1, 12);
    const s = readBinaryStl(writeBinaryStl(cube, 10));
    expect(s.n).toBe(12);
    expect(meshVolume(s.positions)).toBeCloseTo(1000, 6);
    // each normal points from the cube centre (5, 5, 5) towards its triangle
    for (let t = 0; t < 12; t++) {
      const cx = (s.positions[9 * t]! + s.positions[9 * t + 3]! + s.positions[9 * t + 6]!) / 3 - 5;
      const cy = (s.positions[9 * t + 1]! + s.positions[9 * t + 4]! + s.positions[9 * t + 7]!) / 3 - 5;
      const cz = (s.positions[9 * t + 2]! + s.positions[9 * t + 5]! + s.positions[9 * t + 8]!) / 3 - 5;
      expect(
        s.normals[3 * t]! * cx + s.normals[3 * t + 1]! * cy + s.normals[3 * t + 2]! * cz,
      ).toBeGreaterThan(0);
    }
    // wound the other way, the volume is negative
    const inward = cube.flatMap((_, k) =>
      k % 9 === 0 ? [...cube.slice(k, k + 3), ...cube.slice(k + 6, k + 9), ...cube.slice(k + 3, k + 6)] : [],
    );
    expect(meshVolume(inward)).toBeCloseTo(-1, 12);
  });

  it('a degenerate triangle gets a zero normal, and a wrong length is refused', () => {
    const s = readBinaryStl(writeBinaryStl([0, 0, 0, 1, 1, 1, 2, 2, 2]));
    expect([...s.normals]).toEqual([0, 0, 0]);
    expect(() => readBinaryStl(new ArrayBuffer(100))).toThrow(RangeError);
  });
});
