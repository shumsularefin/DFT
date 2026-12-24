// Surfaces for the still picture of a stage (M18, D-182). The live view draws tens of thousands of triangles with smooth
// light; the still is text in the page, so it gets a few hundred. This module thins a surface without tearing or denting
// it (kept vertices stay on the surface and keep the light of the full surface) and turns it into layers the figure
// engine paints as they are: bands of flat colour, plus the ink rim. Pure.
import { shadeHex, type View } from '../figure/space';
import { cross, dot, normalize, type Vec3 } from './math';
import { resolveColor } from './palette3d';
import type { Layer, MeshLayer } from './types';

/** Light of the drawn figures in view axes (right, up, towards the reader), and the strength of shade and light. */
export const SHADE = { light: normalize([-0.35, 0.75, 0.6]), dark: 0.72, span: 0.42 };
/** Two faces that meet under this cosine make an edge, not a curve. */
export const CREASE = 0.82;
const BANDS = 14;

interface Surface {
  P: number[];
  N: number[];
  tri: number[];
  values?: number[];
}

export const trianglesOf = (l: MeshLayer): number[] =>
  l.indices ?? Array.from({ length: l.positions.length / 3 }, (_, i) => i);
export const triangleCount = (l: MeshLayer): number =>
  Math.floor((l.indices ? l.indices.length : l.positions.length / 3) / 3);

const at = (P: readonly number[], i: number): Vec3 => [P[3 * i]!, P[3 * i + 1]!, P[3 * i + 2]!];

function facet(P: readonly number[], a: number, b: number, c: number): Vec3 {
  const [p, q, r] = [at(P, a), at(P, b), at(P, c)];
  return cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]);
}

/** A `solid` mesh without its far faces: they are never drawn, so they do not count against the budget either. */
export function nearFaces(l: MeshLayer, view: View): MeshLayer {
  if (!l.solid || (l.opacity !== undefined && l.opacity < 1)) return l;
  const tri = trianglesOf(l);
  const indices: number[] = [];
  for (let t = 0; t + 2 < tri.length; t += 3) {
    const [a, b, c] = [tri[t]!, tri[t + 1]!, tri[t + 2]!];
    if (dot(facet(l.positions, a, b, c), view.E) > 0) indices.push(a, b, c);
  }
  return { ...l, indices };
}

/** One id per place in space, so a surface given as loose triangles still has shared corners. */
function weld(P: readonly number[]): Int32Array {
  let span = 1e-9;
  for (let k = 0; k < 3; k++) {
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = k; i < P.length; i += 3) {
      lo = Math.min(lo, P[i]!);
      hi = Math.max(hi, P[i]!);
    }
    span = Math.max(span, hi - lo);
  }
  const h = 1e5 / span;
  const seen = new Map<string, number>();
  return Int32Array.from({ length: P.length / 3 }, (_, i) => {
    const key = `${Math.round(P[3 * i]! * h)},${Math.round(P[3 * i + 1]! * h)},${Math.round(P[3 * i + 2]! * h)}`;
    const j = seen.get(key);
    if (j === undefined) seen.set(key, i);
    return j ?? i;
  });
}

/** Smooth normals of a surface, or null when it has edges (a polyhedron keeps its flat faces). A graph over a grid is
 * always smooth, however steep. */
export function smoothNormals(P: readonly number[], tri: readonly number[], graph: boolean): number[] | null {
  const w = weld(P);
  const N = new Float64Array(P.length);
  const faces: Vec3[] = [];
  for (let t = 0; t < tri.length; t += 3) {
    const f = facet(P, tri[t]!, tri[t + 1]!, tri[t + 2]!);
    faces.push(normalize(f));
    for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) N[3 * w[tri[t + k]!]! + j]! += f[j]!;
  }
  let hard = 0;
  let all = 0;
  const first = new Map<number, number>();
  const n = P.length / 3;
  faces.forEach((f, t) => {
    if (!f.some((x) => x !== 0)) return;
    for (let k = 0; k < 3; k++) {
      const a = w[tri[3 * t + k]!]!;
      const b = w[tri[3 * t + ((k + 1) % 3)]!]!;
      const key = Math.min(a, b) * n + Math.max(a, b);
      const o = first.get(key);
      if (o === undefined) first.set(key, t);
      else {
        all++;
        if (Math.abs(dot(f, faces[o]!)) < CREASE) hard++;
      }
    }
  });
  if (all === 0 || (!graph && hard / all > 0.04)) return null;
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(...normalize(at(N as unknown as number[], w[i]!)));
  return out;
}

/** Cells of a surface sampled on a regular grid (`surfaceLayer`, `sliceLayer`), or null. */
function gridOf(l: MeshLayer): [number, number] | null {
  const q = l.indices;
  if (!q || q.length < 6 || q[0] !== 0 || q[1] !== 1) return null;
  const nx = q[2]! - 2;
  const ny = l.positions.length / 3 / (nx + 1) - 1;
  if (nx < 1 || !Number.isInteger(ny) || q.length !== 6 * nx * ny || q[5] !== nx + 1) return null;
  return [nx, ny];
}

/** True for a surface sampled on a regular grid. */
export const isGraph = (l: MeshLayer): boolean => gridOf(l) !== null;

const steps = (n: number, every: number): number[] => {
  const m = Math.max(1, Math.round(n / every));
  return Array.from({ length: m + 1 }, (_, i) => Math.round((i * n) / m));
};

/** A grid surface with fewer rows and columns: the picture stays a clean grid with its true border. */
function thinGrid(s: Surface, [nx, ny]: [number, number], max: number): Surface {
  const every = Math.sqrt((2 * nx * ny) / max);
  if (every <= 1) return s;
  const xs = steps(nx, every);
  const ys = steps(ny, every);
  const keep = ys.flatMap((j) => xs.map((i) => j * (nx + 1) + i));
  const id = (i: number, j: number) => j * xs.length + i;
  const tri: number[] = [];
  for (let j = 0; j + 1 < ys.length; j++)
    for (let i = 0; i + 1 < xs.length; i++)
      tri.push(id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j), id(i + 1, j + 1), id(i, j + 1));
  return take(s, keep, tri);
}

const take = (s: Surface, keep: readonly number[], tri: number[]): Surface => ({
  P: keep.flatMap((i) => at(s.P, i)),
  N: s.N.length ? keep.flatMap((i) => at(s.N, i)) : [],
  tri,
  ...(s.values ? { values: keep.map((i) => s.values![i]!) } : {}),
});

/**
 * Fewer triangles for any surface: the vertices in one cell of a coarse grid become one of them, the one nearest to
 * their middle, so it still lies on the surface (a mean would sink into it and dent the outline).
 */
function thinCloud(s: Surface, max: number): Surface {
  const { P, tri } = s;
  if (tri.length / 3 <= max) return s;
  const lo = [0, 1, 2].map((k) => P.reduce((m, v, i) => (i % 3 === k ? Math.min(m, v) : m), Infinity));
  const hi = [0, 1, 2].map((k) => P.reduce((m, v, i) => (i % 3 === k ? Math.max(m, v) : m), -Infinity));
  const span = Math.max(...hi.map((h, k) => h - lo[k]!), 1e-9);
  let best = s;
  for (let n = Math.max(6, Math.round(Math.sqrt(max / 2) * 1.5)); n >= 4; n = Math.floor(n * 0.88)) {
    const h = span / n;
    const cells = new Map<number, number[]>();
    for (let i = 0; i < P.length / 3; i++) {
      let key = 0;
      for (let k = 2; k >= 0; k--) key = key * 4096 + Math.round((P[3 * i + k]! - lo[k]!) / h);
      const c = cells.get(key);
      if (c) c.push(i);
      else cells.set(key, [i]);
    }
    const map = new Int32Array(P.length / 3);
    const keep: number[] = [];
    for (const c of cells.values()) {
      const m = [0, 1, 2].map((k) => c.reduce((t, i) => t + P[3 * i + k]!, 0) / c.length);
      let near = c[0]!;
      let d0 = Infinity;
      for (const i of c) {
        const d = (P[3 * i]! - m[0]!) ** 2 + (P[3 * i + 1]! - m[1]!) ** 2 + (P[3 * i + 2]! - m[2]!) ** 2;
        if (d < d0) [d0, near] = [d, i];
      }
      for (const i of c) map[i] = keep.length;
      keep.push(near);
    }
    const out: number[] = [];
    const seen = new Set<string>();
    for (let t = 0; t < tri.length; t += 3) {
      const v = [map[tri[t]!]!, map[tri[t + 1]!]!, map[tri[t + 2]!]!];
      if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
      const key = [...v].sort((x, y) => x - y).join();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(...v);
    }
    best = take(s, keep, out);
    if (out.length / 3 <= max) break;
  }
  return best;
}

function rangeOf(l: MeshLayer): [number, number] | undefined {
  if (l.range || !l.values) return l.range;
  let a = Infinity;
  let b = -Infinity;
  for (const v of l.values) {
    a = Math.min(a, v);
    b = Math.max(b, v);
  }
  const m = Math.max(Math.abs(a), Math.abs(b)) || 1;
  return l.colormap === 'diverging' ? [-m, m] : [a, b];
}

/** The layers that paint one surface in the still, in at most about `max` triangles. */
export function posterSurface(l: MeshLayer, view: View, max: number): Layer[] {
  if (l.wireframe || triangleCount(l) <= 12) return [l];
  const grid = gridOf(l);
  const full: Surface = {
    P: l.positions,
    N: [],
    tri: trianglesOf(l),
    ...(l.values ? { values: l.values } : {}),
  };
  const mapped = !!(l.values && l.colormap);
  const N = mapped ? null : smoothNormals(full.P, full.tri, !!grid);
  if (N) full.N = N;
  const s = grid ? thinGrid(full, grid, max) : thinCloud(full, max);
  if (!N) {
    // a colour map or flat faces: the engine shades and outlines them itself
    const range = rangeOf(l);
    return [
      {
        ...l,
        positions: s.P,
        indices: s.tri,
        ...(s.values ? { values: s.values } : {}),
        ...(range ? { range } : {}),
        ...(s.tri.length > 1800 ? { outline: false } : {}),
      },
    ];
  }
  const base = resolveColor(l.color, 'light');
  const { R, U, E } = view;
  const bands = new Map<number, number[]>();
  const edges = new Map<number, [number, number, boolean, boolean | undefined]>();
  const w = weld(s.P);
  const n = s.P.length / 3;
  for (let t = 0; t < s.tri.length; t += 3) {
    const v = [s.tri[t]!, s.tri[t + 1]!, s.tri[t + 2]!];
    const m = normalize([0, 1, 2].map((k) => v.reduce((q, i) => q + s.N[3 * i + k]!, 0)) as Vec3);
    const e = dot(m, E);
    const sign = e < 0 ? -1 : 1;
    const lit = Math.max(
      0,
      sign * (dot(m, R) * SHADE.light[0] + dot(m, U) * SHADE.light[1] + e * SHADE.light[2]),
    );
    const band = l.flat ? 0 : Math.round(lit * BANDS);
    if (!bands.has(band)) bands.set(band, []);
    bands.get(band)!.push(...v);
    const front = dot(facet(s.P, v[0]!, v[1]!, v[2]!), E) > 0;
    for (let k = 0; k < 3; k++) {
      const a = w[v[k]!]!;
      const b = w[v[(k + 1) % 3]!]!;
      if (a === b) continue;
      const key = Math.min(a, b) * n + Math.max(a, b);
      const o = edges.get(key);
      if (o) o[3] = front;
      else edges.set(key, [a, b, front, undefined]);
    }
  }
  const out: Layer[] = [...bands].map(([band, indices]) => ({
    ...l,
    positions: s.P,
    indices,
    color: l.flat ? l.color : shadeHex(base, SHADE.dark + SHADE.span * (band / BANDS)),
    flat: true,
    outline: false,
    edges: false,
  }));
  if (l.outline !== false) {
    // the rim, a hair nearer to the reader than the surface it borders
    const lift = 3 / view.s;
    const up = (i: number): Vec3 => at(s.P, i).map((x, k) => x + E[k]! * lift) as Vec3;
    // thinning can fold a small face over: only edges seen side on belong to the outline
    const side = (i: number) => Math.abs(dot(at(s.N, i), E)) < 0.5;
    const closed = s !== full && !grid;
    let rim = [...edges.values()].filter(([a, b, f, g]) =>
      g === undefined && !closed ? true : f !== g && side(a) && side(b),
    );
    // a surface folded all over would turn black with outlines: it keeps its border only
    if (rim.length > s.tri.length / 9) rim = rim.filter((e) => e[3] === undefined && !closed);
    if (rim.length)
      out.push({
        kind: 'lines',
        group: l.group,
        segments: rim.map(([a, b]) => [up(a), up(b)]),
        color: l.opacity !== undefined && l.opacity < 1 ? 'muted' : 'ink',
        px: 1.2,
      });
  }
  return out;
}
