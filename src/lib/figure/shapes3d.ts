// Ready-made solids for drawn figures (M18, D-182): boxes with one tone per pair of faces, curtains that give a curve a
// body, sheets and rounded frames. They return plain scene layers, so every check of the scene contract still applies.
import type { Color, LabelsLayer, Layer, LinesLayer, MeshLayer, Vec3 } from '../viewer3d/types';

const add = (...v: readonly Vec3[]): Vec3 =>
  v.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0] as Vec3);
const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];

export const quad = (
  a: Vec3,
  b: Vec3,
  c: Vec3,
  d: Vec3,
  color: Color,
  group: string,
  o: Partial<MeshLayer> = {},
): MeshLayer => ({
  kind: 'mesh',
  positions: [...a, ...b, ...c, ...d],
  indices: [0, 1, 2, 0, 2, 3],
  color,
  group,
  flat: true,
  ...o,
});

/** A solid cell with edge vectors L from `origin`: faces normal to a, b and c carry the three tones. */
export function solidCell(
  L: readonly Vec3[],
  origin: Vec3,
  tones: readonly [Color, Color, Color],
  group: string,
  o: { name?: string; opacity?: number } = {},
): Layer[] {
  return [0, 1, 2].map((i): MeshLayer => {
    const u = L[(i + 1) % 3]!;
    const v = L[(i + 2) % 3]!;
    const w = L[i]!;
    const p: number[] = [];
    // the far face (s = 1) winds u to v when a, b, c are right-handed; the near one winds the other way
    const right =
      u[0] * (v[1] * w[2] - v[2] * w[1]) +
        u[1] * (v[2] * w[0] - v[0] * w[2]) +
        u[2] * (v[0] * w[1] - v[1] * w[0]) >
      0;
    for (const s of [0, 1]) {
      const q = add(origin, mul(L[i]!, s));
      const [f, h] = (s === 1) === right ? [u, v] : [v, u];
      p.push(...q, ...add(q, f), ...add(q, f, h), ...add(q, h));
    }
    return {
      kind: 'mesh',
      positions: p,
      indices: [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7],
      color: tones[i]!,
      group,
      flat: true,
      solid: true,
      ...(o.name && i === 0 ? { name: o.name } : {}),
      ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
    };
  });
}

/** The surface between a curve and its base line: it turns a thin curve in space into a shape. */
export function curtain(
  top: readonly Vec3[],
  base: (p: Vec3) => Vec3,
  color: Color,
  group: string,
  o: { opacity?: number; max?: number } = {},
): MeshLayer {
  const step = Math.max(1, Math.ceil(top.length / (o.max ?? 80)));
  const pts = top.filter((_, i) => i % step === 0 || i === top.length - 1);
  const positions: number[] = [];
  const indices: number[] = [];
  pts.forEach((p, i) => {
    positions.push(...p, ...base(p));
    if (i) {
      const a = 2 * i;
      indices.push(a - 2, a - 1, a + 1, a - 2, a + 1, a);
    }
  });
  return {
    kind: 'mesh',
    positions,
    indices,
    color,
    group,
    flat: true,
    outline: false,
    opacity: o.opacity ?? 0.22,
  };
}

/** The outline of a quad. */
export const frame4 = (
  a: Vec3,
  b: Vec3,
  c: Vec3,
  d: Vec3,
  color: Color,
  group: string,
  px = 1.2,
): LinesLayer => ({
  kind: 'lines',
  segments: [
    [a, b],
    [b, c],
    [c, d],
    [d, a],
  ],
  color,
  group,
  px,
});

/** Numbers standing in the scene, hidden by what is in front of them. */
export const numbers = (items: LabelsLayer['items'], group: string): LabelsLayer => ({
  kind: 'labels',
  items,
  group,
  inScene: true,
});
