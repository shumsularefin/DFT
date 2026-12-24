// Moving from one picture to another of the same make (M18): when two frames have the same parts in the same order, every
// point goes straight from its old place to its new one. Pure.
import type { Layer, Vec3 } from './types';

/** Above this many mesh corners a step would take longer than a frame: such pictures cross-fade instead. */
const MAX_VERTICES = 9000;

/** True when two layer lists differ only in their numbers: same kinds and groups in the same order, same label counts. */
export function sameShape(a: readonly Layer[], b: readonly Layer[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((l, i) => {
    const m = b[i]!;
    if (l.kind !== m.kind || l.group !== m.group) return false;
    if (l.kind === 'labels' && m.kind === 'labels') return l.items.length === m.items.length;
    return true;
  });
}

function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!equal(a[i], b[i])) return false;
    return true;
  }
  const ka = Object.keys(a) as (keyof typeof a)[];
  return ka.length === Object.keys(b).length && ka.every((k) => equal(a[k], b[k]));
}

/** True when nothing in a layer changed, so what was built from it can stay. */
export const sameLayer = (a: Layer, b: Layer): boolean => equal(a, b);

/** Everything about a layer that cannot glide: colours, dashes, counts, which corners make a face, the words. */
function fixed(l: Layer): unknown {
  switch (l.kind) {
    case 'atoms':
      return [l.positions.length, l.color, l.highlight, typeof l.radius, l.opacity];
    case 'points':
      return [l.positions.length, l.color];
    case 'lines':
      return [l.segments.length, l.color, l.dashed, !!l.tube];
    case 'curve':
      return [l.points.length, l.color, l.closed, !!l.tube];
    case 'arrows':
      return [l.from.length, l.color, l.head];
    case 'mesh':
      return [l.positions.length, l.color, l.colormap, l.opacity, l.edges, l.flat, l.indices];
    case 'labels':
      return l.items.map((it) => [it.text, it.color, it.size]);
  }
}

/** True when the points of `a` can glide to those of `b`. */
export function canMix(a: readonly Layer[], b: readonly Layer[]): boolean {
  if (!sameShape(a, b)) return false;
  const corners = b.reduce((n, l) => n + (l.kind === 'mesh' ? l.positions.length / 3 : 0), 0);
  return corners <= MAX_VERTICES && a.every((l, i) => equal(fixed(l), fixed(b[i]!)));
}

/** The picture `k` of the way (0 to 1) from `a` to `b`; the two must pass `canMix`. */
export function mixLayers(a: readonly Layer[], b: readonly Layer[], k: number): Layer[] {
  const n = (x: number, y: number) => (x === y ? y : x + (y - x) * k);
  const v = (p: Vec3, q: Vec3): Vec3 => [n(p[0], q[0]), n(p[1], q[1]), n(p[2], q[2])];
  const vs = (p: readonly Vec3[], q: readonly Vec3[]) => q.map((x, i) => v(p[i]!, x));
  return b.map((m, i): Layer => {
    const l = a[i]!;
    if (l.kind === 'atoms' && m.kind === 'atoms') {
      const r = (x: number | number[], j: number) => (typeof x === 'number' ? x : (x[j] ?? 0));
      return {
        ...m,
        positions: vs(l.positions, m.positions),
        radius:
          typeof m.radius === 'number'
            ? n(r(l.radius, 0), m.radius)
            : m.radius.map((x, j) => n(r(l.radius, j), x)),
      };
    }
    if (l.kind === 'points' && m.kind === 'points')
      return { ...m, positions: vs(l.positions, m.positions), size: n(l.size, m.size) };
    if (l.kind === 'lines' && m.kind === 'lines')
      return {
        ...m,
        segments: m.segments.map(([p, q], j): [Vec3, Vec3] => [
          v(l.segments[j]![0], p),
          v(l.segments[j]![1], q),
        ]),
      };
    if (l.kind === 'curve' && m.kind === 'curve') return { ...m, points: vs(l.points, m.points) };
    if (l.kind === 'arrows' && m.kind === 'arrows')
      return { ...m, from: vs(l.from, m.from), vectors: vs(l.vectors, m.vectors) };
    if (l.kind === 'mesh' && m.kind === 'mesh')
      return {
        ...m,
        positions: m.positions.map((x, j) => n(l.positions[j]!, x)),
        ...(m.values && l.values ? { values: m.values.map((x, j) => n(l.values![j]!, x)) } : {}),
      };
    if (l.kind === 'labels' && m.kind === 'labels')
      return { ...m, items: m.items.map((it, j) => ({ ...it, at: v(l.items[j]!.at, it.at) })) };
    return m;
  });
}
