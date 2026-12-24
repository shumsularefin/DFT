// 3D scenes drawn as flat, outlined shapes (M18, D-182): the layers of the scene contract are projected orthographically,
// sorted far to near and turned into panel shapes. This is the look of a printed textbook figure: solid faces with ink
// creases and rims, bold arrows, balls with a highlight, labels set as mathematics. Pure, so the server draws the still
// and the browser draws the animation with the same code.
import { cross, dot, normalize, type Vec3 } from '../viewer3d/math';
import { colormap, hexToRgb01, resolveColor } from '../viewer3d/palette3d';
import type { CameraSpec, Color, Layer, MeshLayer, SceneFrame } from '../viewer3d/types';
import { cameraForSpec } from '../viewer3d/viewSpec';
import { textWidth } from './mathtext';
import type { Prim } from './prim';

/** How a scene sits in a panel: view axes, the point it turns about, a shift on the page, and pixels per scene unit. */
export interface View {
  R: Vec3;
  U: Vec3;
  /** Towards the viewer. */
  E: Vec3;
  /** The middle of the scene; a turn keeps it in place. */
  c: Vec3;
  /** Shift that centres the picture (with its labels) in the panel, in scene units. */
  ox: number;
  oy: number;
  s: number;
}

export interface Turn {
  /** Turn about the up axis and tilt, radians. */
  yaw: number;
  pitch: number;
}

function about(v: Vec3, k: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const kv = cross(k, v);
  const d = dot(k, v) * (1 - c);
  return [v[0] * c + kv[0] * s + k[0] * d, v[1] * c + kv[1] * s + k[1] * d, v[2] * c + kv[2] * s + k[2] * d];
}

/** Right, up and towards-the-viewer axes of a camera request, turned by the reader or by the slow sway. */
export function axesFor(
  spec: CameraSpec | undefined,
  frame: Pick<SceneFrame, 'lattice'>,
  turn: Turn = { yaw: 0, pitch: 0 },
): { R: Vec3; U: Vec3; E: Vec3; zoom: number } {
  const c = cameraForSpec(spec, frame);
  const up = normalize(c.up);
  let E = about(normalize(c.eye), up, turn.yaw);
  let R = cross(up, E);
  if (Math.hypot(...R) < 1e-6) R = cross([0, 1, 0], E);
  R = normalize(R);
  if (turn.pitch) {
    // keep the horizon: never tilt past the poles
    const now = Math.asin(Math.max(-1, Math.min(1, dot(E, up))));
    const lim = 1.5;
    const p = Math.max(-lim, Math.min(lim, now + turn.pitch)) - now;
    E = normalize(about(E, R, -p));
  }
  return { R, U: normalize(cross(E, R)), E, zoom: c.zoom };
}

/** The points of a layer that decide how much room it needs. */
function* extent(l: Layer): Generator<[Vec3, number]> {
  switch (l.kind) {
    case 'atoms':
      for (let i = 0; i < l.positions.length; i++)
        yield [l.positions[i]!, typeof l.radius === 'number' ? l.radius : (l.radius[i] ?? 0)];
      break;
    case 'points':
      for (const p of l.positions) yield [p, l.size];
      break;
    case 'lines':
      for (const [a, b] of l.segments) {
        yield [a, 0];
        yield [b, 0];
      }
      break;
    case 'curve':
      for (const p of l.points) yield [p, 0];
      break;
    case 'arrows':
      for (let i = 0; i < l.from.length; i++) {
        const a = l.from[i]!;
        const v = l.vectors[i]!;
        yield [a, 0];
        yield [[a[0] + v[0], a[1] + v[1], a[2] + v[2]], 0];
      }
      break;
    case 'mesh': {
      const n = l.positions.length / 3;
      const step = Math.max(1, Math.floor(n / 400));
      for (let i = 0; i < n; i += step)
        yield [[l.positions[3 * i]!, l.positions[3 * i + 1]!, l.positions[3 * i + 2]!], 0];
      break;
    }
  }
}

export interface FitItem {
  frame: SceneFrame;
  groups?: readonly string[] | null;
}

const LABEL = 14;

/**
 * Frame every given picture at once, so a shape that grows during the story never leaves the panel and the view does not
 * jump between beats. `turns` are the extra directions to keep in view (the ends of the slow sway).
 */
export function fitView(
  items: readonly FitItem[],
  spec: CameraSpec | undefined,
  size: { W: number; H: number },
  turns: readonly Turn[] = [{ yaw: 0, pitch: 0 }],
  pad = 24,
): View {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  const lo: Vec3 = [Infinity, Infinity, Infinity];
  const hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  const texts: [number, number, number][] = [];
  const first = items[0]!.frame;
  // the middle of everything shown: the point the view turns about, so the turned views are measured about it as well
  for (const it of items)
    for (const l of it.frame.layers) {
      if (l.kind === 'labels' || (it.groups && !it.groups.includes(l.group))) continue;
      for (const [p] of extent(l))
        for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k]!, p[k]!);
          hi[k] = Math.max(hi[k]!, p[k]!);
        }
    }
  const c = lo.map((v, k) => (Number.isFinite(v) ? (v + hi[k]!) / 2 : 0)) as Vec3;
  const along = (p: Vec3, a: Vec3) => dot(p, a) - dot(c, a);
  for (const t of turns) {
    const { R, U } = axesFor(spec, first, t);
    for (const it of items)
      for (const l of it.frame.layers) {
        if (it.groups && !it.groups.includes(l.group)) continue;
        if (l.kind === 'labels') {
          for (const q of l.items)
            texts.push([along(q.at, R), along(q.at, U), textWidth(q.text, q.size ?? LABEL) / 2 + 3]);
          continue;
        }
        for (const [p, r] of extent(l)) {
          const x = along(p, R);
          const y = along(p, U);
          if (x - r < x0) x0 = x - r;
          if (x + r > x1) x1 = x + r;
          if (y - r < y0) y0 = y - r;
          if (y + r > y1) y1 = y + r;
        }
      }
  }
  if (!(x1 >= x0)) [x0, x1, y0, y1] = [-1, 1, -1, 1];
  const { R, U, E, zoom } = axesFor(spec, first);
  const { W, H } = size;
  let s = Math.min((W - 2 * pad) / Math.max(x1 - x0, 1e-6), (H - 2 * pad) / Math.max(y1 - y0, 1e-6));
  let cx = (x0 + x1) / 2;
  let cy = (y0 + y1) / 2;
  // labels have a size in pixels, not in scene units: shrink until they fit as well
  for (let i = 0; i < 6 && texts.length; i++) {
    let l = Math.min(W, W / 2 + (x0 - cx) * s - pad + 6);
    let r = Math.max(0, W / 2 + (x1 - cx) * s + pad - 6);
    let t = H / 2 - (y1 - cy) * s - pad + 6;
    let b = H / 2 - (y0 - cy) * s + pad - 6;
    for (const [x, y, w] of texts) {
      const px = W / 2 + (x - cx) * s;
      const py = H / 2 - (y - cy) * s;
      l = Math.min(l, px - w);
      r = Math.max(r, px + w);
      t = Math.min(t, py - 12);
      b = Math.max(b, py + 12);
    }
    cx += ((l + r) / 2 - W / 2) / s;
    cy -= ((t + b) / 2 - H / 2) / s;
    const k = Math.min(1, (W - 12) / (r - l), (H - 12) / (b - t));
    if (k > 0.995) break;
    s *= k;
  }
  return { R, U, E, c, ox: cx, oy: cy, s: s * Math.max(1, zoom) };
}

/** Part of the way from one view to another (a camera move between beats). */
export function mixView(a: View, b: View, k: number): View {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const m = (x: Vec3, y: Vec3) => x.map((v, i) => v + (y[i]! - v) * k) as Vec3;
  const E = normalize(m(a.E, b.E));
  let R = m(a.R, b.R);
  const e = dot(R, E);
  R = normalize(R.map((v, i) => v - e * E[i]!) as Vec3);
  return {
    R,
    U: normalize(cross(E, R)),
    E,
    c: m(a.c, b.c),
    ox: a.ox + (b.ox - a.ox) * k,
    oy: a.oy + (b.oy - a.oy) * k,
    s: a.s * (b.s / a.s) ** k,
  };
}

/** The view turned by the reader or by the sway, about the middle of the scene. */
export function turnView(v: View, t: Turn, up: Vec3 = [0, 0, 1]): View {
  if (!t.yaw && !t.pitch) return v;
  let E = about(v.E, up, t.yaw);
  let R = about(v.R, up, t.yaw);
  let U = about(v.U, up, t.yaw);
  if (t.pitch) {
    const now = Math.asin(Math.max(-1, Math.min(1, dot(E, up))));
    const p = Math.max(-1.55, Math.min(1.55, now + t.pitch)) - now;
    E = normalize(about(E, R, -p));
    U = normalize(cross(E, R));
    R = normalize(R);
  }
  return { ...v, R, U, E };
}

const LIGHT: Vec3 = normalize([-0.35, 0.75, 0.6]);

export function shadeHex(hex: string, k: number): `#${string}` {
  const f = (x: number) =>
    Math.round(Math.max(0, Math.min(1, k <= 1 ? x * k : x + (1 - x) * (k - 1))) * 255)
      .toString(16)
      .padStart(2, '0');
  const [r, g, b] = hexToRgb01(hex);
  return `#${f(r)}${f(g)}${f(b)}`;
}

const rgbHex = (r: number, g: number, b: number): `#${string}` =>
  `#${[r, g, b]
    .map((x) =>
      Math.round(Math.max(0, Math.min(1, x)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/**
 * Fewer triangles for the same surface: vertices that share a cell of a coarse grid are merged, so a big surface stays
 * closed. (Dropping every n-th triangle instead tears holes into it, which is what the old stills did.)
 */
export function coarsen(l: MeshLayer, maxTri: number): MeshLayer {
  const P = l.positions;
  const tri = l.indices ?? Array.from({ length: P.length / 3 }, (_, i) => i);
  if (tri.length / 3 <= maxTri) return l;
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3]!, P[i]!);
    hi[i % 3] = Math.max(hi[i % 3]!, P[i]!);
  }
  const size = [0, 1, 2].map((k) => Math.max(hi[k]! - lo[k]!, 1e-9));
  const span = Math.max(...size);
  let best: MeshLayer = l;
  for (let n = Math.max(6, Math.round(Math.sqrt(maxTri / 2) * 1.8)); n >= 1; n = Math.floor(n * 0.85)) {
    // a cell is never wider than the shape itself, or a thin ribbon would merge into a line and vanish
    const h = size.map((w) => Math.min(w, span / n));
    const cell = new Map<number, number>();
    const sum: number[] = [];
    const cnt: number[] = [];
    const val: number[] = [];
    const map = new Int32Array(P.length / 3);
    for (let i = 0; i < map.length; i++) {
      const key =
        Math.round((P[3 * i]! - lo[0]!) / h[0]!) +
        4096 * Math.round((P[3 * i + 1]! - lo[1]!) / h[1]!) +
        16777216 * Math.round((P[3 * i + 2]! - lo[2]!) / h[2]!);
      let c = cell.get(key);
      if (c === undefined) {
        c = cnt.length;
        cell.set(key, c);
        cnt.push(0);
        val.push(0);
        sum.push(0, 0, 0);
      }
      map[i] = c;
      cnt[c]!++;
      if (l.values) val[c]! += l.values[i]!;
      for (let k = 0; k < 3; k++) sum[3 * c + k]! += P[3 * i + k]!;
    }
    const indices: number[] = [];
    const seen = new Set<string>();
    for (let t = 0; t < tri.length; t += 3) {
      const a = map[tri[t]!]!;
      const b = map[tri[t + 1]!]!;
      const c = map[tri[t + 2]!]!;
      if (a === b || b === c || a === c) continue;
      const key = [a, b, c].sort((x, y) => x - y).join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      indices.push(a, b, c);
    }
    if (!indices.length) break;
    let range = l.range;
    if (l.values && !range) {
      let a = Infinity;
      let b = -Infinity;
      for (const v of l.values) {
        a = Math.min(a, v);
        b = Math.max(b, v);
      }
      const m = Math.max(Math.abs(a), Math.abs(b)) || 1;
      range = l.colormap === 'diverging' ? [-m, m] : [a, b];
    }
    best = {
      ...l,
      positions: sum.map((v, i) => v / cnt[Math.floor(i / 3)]!),
      indices,
      ...(l.values ? { values: val.map((v, i) => v / cnt[i]!) } : {}),
      ...(range ? { range } : {}),
    };
    if (indices.length / 3 <= maxTri) break;
  }
  return best;
}

export interface DrawOptions {
  W: number;
  H: number;
  view: View;
  groups?: readonly string[] | null;
  /** Triangle budget of the whole picture (a still is text in the page, so it has one). */
  maxTriangles?: number;
  labelSize?: number;
  /** Keep at most this many labels (default 24). */
  maxLabels?: number;
}

interface Item {
  d: number;
  p: Prim[];
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Draw a scene as panel shapes, far to near. */
export function drawScene(frame: SceneFrame, o: DrawOptions): Prim[] {
  const { W, H, view } = o;
  const { R, U, E, c: mid, ox, oy, s } = view;
  const cx = dot(mid, R) + ox;
  const cy = dot(mid, U) + oy;
  const shown = frame.layers.filter((l) => !o.groups || o.groups.includes(l.group));
  const X = (p: Vec3) => W / 2 + (dot(p, R) - cx) * s;
  const Y = (p: Vec3) => H / 2 - (dot(p, U) - cy) * s;
  const Z = (p: Vec3) => dot(p, E);
  const items: Item[] = [];
  const solid = shown.some((l) => l.kind === 'mesh' || l.kind === 'atoms');
  const triOf = (l: MeshLayer) => (l.indices ? l.indices.length : l.positions.length) / 3;
  // the triangle budget is shared fairly: a mesh smaller than an equal part keeps every triangle, the big ones split the rest
  let cap = Infinity;
  const sizes = shown.flatMap((l) => (l.kind === 'mesh' ? [triOf(l)] : [])).sort((a, b) => a - b);
  if (o.maxTriangles && sizes.reduce((a, b) => a + b, 0) > o.maxTriangles) {
    let left = o.maxTriangles;
    let i = 0;
    while (i < sizes.length && sizes[i]! <= left / (sizes.length - i)) left -= sizes[i++]!;
    cap = Math.max(24, Math.floor(left / (sizes.length - i)));
  }
  let zLo = Infinity;
  let zHi = -Infinity;
  for (const l of shown)
    if (l.kind === 'points' || l.kind === 'atoms')
      for (const p of l.positions) {
        const z = Z(p);
        zLo = Math.min(zLo, z);
        zHi = Math.max(zHi, z);
      }
  const near = (z: number) => (zHi - zLo > 1e-6 ? (z - zLo) / (zHi - zLo) : 1);

  for (const l of shown) {
    const g = l.group;
    switch (l.kind) {
      case 'atoms':
        l.positions.forEach((p, i) => {
          const r = (typeof l.radius === 'number' ? l.radius : (l.radius[i] ?? 0.3)) * s;
          if (r < 0.15) return;
          const c = Array.isArray(l.color) ? (l.color[i] ?? l.color[0]!) : l.color;
          const x = X(p);
          const y = Y(p);
          const prims: Prim[] = [];
          if (l.highlight?.includes(i))
            prims.push({ k: 'circle', x, y, r: r + 4, stroke: 'ink', w: 1.5, dash: [3, 3], g });
          prims.push({
            k: 'circle',
            x,
            y,
            r: Math.max(r, 0.8),
            fill: c,
            ...(r > 3 ? { stroke: 'ink' as const, w: clamp(r * 0.08, 0.6, 1.4), ball: true } : {}),
            ...(l.opacity !== undefined && l.opacity < 1 ? { op: l.opacity } : {}),
            g,
          });
          items.push({ d: Z(p), p: prims });
        });
        break;
      case 'points':
        l.positions.forEach((p, i) => {
          const c = Array.isArray(l.color) ? (l.color[i] ?? l.color[0]!) : l.color;
          const z = Z(p);
          items.push({
            d: z,
            p: [
              {
                k: 'circle',
                x: X(p),
                y: Y(p),
                r: Math.max(l.size * s, 0.9),
                fill: c,
                op: 0.5 + 0.5 * near(z),
                g,
              },
            ],
          });
        });
        break;
      case 'lines': {
        const w = l.px ?? (l.tube ? clamp(l.tube * s * 2, 1.4, 9) : l.color === 'muted' ? 1 : 1.4);
        for (const [a, b] of l.segments) {
          const xa = X(a);
          const ya = Y(a);
          const xb = X(b);
          const yb = Y(b);
          const len = Math.hypot(xb - xa, yb - ya);
          // a long line can pass behind one shape and in front of another: cut it so each piece sorts on its own
          const n = solid && !l.dashed ? clamp(Math.ceil(len / 28), 1, 12) : 1;
          for (let i = 0; i < n; i++) {
            const t0 = i / n;
            const t1 = (i + 1) / n;
            const za = Z(a);
            const zb = Z(b);
            items.push({
              d: za + (zb - za) * ((t0 + t1) / 2),
              p: [
                {
                  k: 'path',
                  p: [xa + (xb - xa) * t0, ya + (yb - ya) * t0, xa + (xb - xa) * t1, ya + (yb - ya) * t1],
                  stroke: l.color,
                  w,
                  ...(l.dashed ? { dash: [4, 4] } : {}),
                  g,
                },
              ],
            });
          }
        }
        break;
      }
      case 'curve': {
        const pts = l.closed ? [...l.points, l.points[0]!] : l.points;
        if (pts.length < 2) break;
        const w = l.px ?? (l.tube ? clamp(l.tube * s * 2, 1.8, 5) : 2);
        const chunk = solid ? Math.max(2, Math.ceil(pts.length / 36)) : pts.length;
        for (let i = 0; i < pts.length - 1; i += chunk) {
          const part = pts.slice(i, i + chunk + 1);
          const flat: number[] = [];
          let z = 0;
          for (const p of part) {
            flat.push(X(p), Y(p));
            z += Z(p);
          }
          items.push({ d: z / part.length, p: [{ k: 'path', p: flat, stroke: l.color, w, g }] });
        }
        break;
      }
      case 'arrows':
        l.from.forEach((a, i) => {
          const v = l.vectors[i]!;
          const b: Vec3 = [a[0] + v[0], a[1] + v[1], a[2] + v[2]];
          const c = Array.isArray(l.color) ? (l.color[i] ?? l.color[0]!) : l.color;
          const open = (Array.isArray(l.head) ? l.head[i] : l.head) === 'open';
          const xa = X(a);
          const ya = Y(a);
          const xb = X(b);
          const yb = Y(b);
          const len = Math.hypot(xb - xa, yb - ya);
          const full = Math.hypot(...v) * s;
          if (full < 1.2) return;
          const w = l.px ?? clamp(full * (l.thickness ?? 0.04), 1.3, 3.4);
          const hl = Math.min(4.2 * w + 3, Math.max(full * 0.45, 3));
          const hw = hl * 0.42;
          const d = (Z(a) + Z(b)) / 2 + 1e-4;
          if (len < 2) {
            // seen end on: a ring with a dot (towards the reader) or a cross-hair ring (away)
            items.push({
              d,
              p: [{ k: 'circle', x: xb, y: yb, r: 3 + w, fill: 'paper', stroke: c, w: 1.4, g }],
            });
            return;
          }
          const ux = (xb - xa) / len;
          const uy = (yb - ya) / len;
          const h = Math.min(hl, len * 0.8);
          const bx = xb - ux * h;
          const by = yb - uy * h;
          const head = [bx - uy * hw, by + ux * hw, xb, yb, bx + uy * hw, by - ux * hw];
          items.push({
            d,
            p: [
              { k: 'path', p: [xa, ya, bx + ux, by + uy], stroke: c, w, g },
              open
                ? { k: 'path', p: head, stroke: c, w: 1.6, fill: 'paper', closed: true, g }
                : { k: 'path', p: head, fill: c, closed: true, g },
            ],
          });
        });
        break;
      case 'mesh':
        meshItems(coarsen(l, cap));
        break;
      case 'labels':
        if (!l.inScene) break;
        for (const it of l.items) {
          const size = it.size ?? LABEL;
          items.push({
            d: Z(it.at) + 1e-4,
            p: [
              {
                k: 'text',
                x: X(it.at),
                y: Y(it.at) + size * 0.34,
                s: it.text,
                size,
                anchor: 'middle',
                fill: it.color ?? 'ink',
                g,
                ...(it.op !== undefined ? { op: it.op } : {}),
              },
            ],
          });
        }
        break;
    }
  }

  function meshItems(l: MeshLayer): void {
    const g = l.group;
    const P = l.positions;
    const nv = P.length / 3;
    const tri = l.indices;
    const nt = (tri ? tri.length : nv) / 3;
    const sx = new Float64Array(nv);
    const sy = new Float64Array(nv);
    const sz = new Float64Array(nv);
    for (let i = 0; i < nv; i++) {
      const p: Vec3 = [P[3 * i]!, P[3 * i + 1]!, P[3 * i + 2]!];
      sx[i] = X(p);
      sy[i] = Y(p);
      sz[i] = Z(p);
    }
    const base = resolveColor(l.color, 'light');
    const cmap = l.values && l.colormap ? colormap(l.values, l.colormap, l.range) : undefined;
    const op = l.opacity !== undefined && l.opacity < 1 ? l.opacity : undefined;
    const outline = l.outline ?? (!cmap && !l.wireframe && nt <= 1600);
    // weld equal corners so a surface given as loose triangles still has shared edges
    let weld: Int32Array | undefined;
    if (outline) {
      weld = new Int32Array(nv);
      const seen = new Map<string, number>();
      for (let i = 0; i < nv; i++) {
        const key = `${Math.round(P[3 * i]! * 1e4)},${Math.round(P[3 * i + 1]! * 1e4)},${Math.round(P[3 * i + 2]! * 1e4)}`;
        const j = seen.get(key);
        if (j === undefined) seen.set(key, i);
        weld[i] = j ?? i;
      }
    }
    const edges = new Map<
      number,
      { a: number; b: number; n: Vec3; f: boolean; d: number; n2?: Vec3; f2?: boolean }
    >();
    for (let t = 0; t < nt; t++) {
      const ia = tri ? tri[3 * t]! : 3 * t;
      const ib = tri ? tri[3 * t + 1]! : 3 * t + 1;
      const ic = tri ? tri[3 * t + 2]! : 3 * t + 2;
      const e1: Vec3 = [
        P[3 * ib]! - P[3 * ia]!,
        P[3 * ib + 1]! - P[3 * ia + 1]!,
        P[3 * ib + 2]! - P[3 * ia + 2]!,
      ];
      const e2: Vec3 = [
        P[3 * ic]! - P[3 * ia]!,
        P[3 * ic + 1]! - P[3 * ia + 1]!,
        P[3 * ic + 2]! - P[3 * ia + 2]!,
      ];
      const nrm = normalize(cross(e1, e2));
      const facing = dot(nrm, E);
      if (l.solid && op === undefined && facing <= 0) continue;
      const sign = facing < 0 ? -1 : 1;
      const k = l.flat
        ? 1
        : 0.72 +
          0.42 * Math.max(0, sign * (dot(nrm, R) * LIGHT[0] + dot(nrm, U) * LIGHT[1] + facing * LIGHT[2]));
      const col: Color = cmap
        ? shadeHex(
            rgbHex(
              (cmap[3 * ia]! + cmap[3 * ib]! + cmap[3 * ic]!) / 3,
              (cmap[3 * ia + 1]! + cmap[3 * ib + 1]! + cmap[3 * ic + 1]!) / 3,
              (cmap[3 * ia + 2]! + cmap[3 * ib + 2]! + cmap[3 * ic + 2]!) / 3,
            ),
            0.9 + (k - 0.72) * 0.3,
          )
        : shadeHex(base, k);
      const d = (sz[ia]! + sz[ib]! + sz[ic]!) / 3;
      items.push({
        d,
        p: [
          l.wireframe
            ? {
                k: 'path',
                p: [sx[ia]!, sy[ia]!, sx[ib]!, sy[ib]!, sx[ic]!, sy[ic]!],
                closed: true,
                stroke: col,
                w: 0.7,
                g,
              }
            : {
                k: 'path',
                p: [sx[ia]!, sy[ia]!, sx[ib]!, sy[ib]!, sx[ic]!, sy[ic]!],
                closed: true,
                fill: col,
                // a hairline of the same colour hides the seam between neighbours; a see-through face must not double up
                ...(op === undefined ? { stroke: col, w: 1.3 } : { op }),
                g,
              },
        ],
      });
      if (weld)
        for (const [i, j] of [
          [ia, ib],
          [ib, ic],
          [ic, ia],
        ] as const) {
          const a = weld[i]!;
          const b = weld[j]!;
          if (a === b) continue;
          const key = Math.min(a, b) * nv + Math.max(a, b);
          const e = edges.get(key);
          if (!e) edges.set(key, { a, b, n: nrm, f: facing > 0, d });
          else {
            e.n2 = nrm;
            e.f2 = facing > 0;
            e.d = Math.max(e.d, d);
          }
        }
    }
    for (const e of edges.values()) {
      const crease = e.n2 && Math.abs(dot(e.n, e.n2)) < 0.82;
      const rim = !e.n2 || (nt > 12 && e.f !== e.f2 && dot(e.n, e.n2) > 0);
      if (!crease && !rim && !(l.edges && nt < 200 && e.n2 && Math.abs(dot(e.n, e.n2)) < 0.999)) continue;
      items.push({
        d: Math.max(e.d, (sz[e.a]! + sz[e.b]!) / 2) + 1e-5,
        p: [
          {
            k: 'path',
            p: [sx[e.a]!, sy[e.a]!, sx[e.b]!, sy[e.b]!],
            stroke: 'ink',
            w: 1.1,
            op: op === undefined ? 0.85 : 0.5,
            g,
          },
        ],
      });
    }
  }

  items.sort((a, b) => a.d - b.d);
  const out: Prim[] = items.flatMap((i) => i.p);
  out.push(...labelPrims(shown, X, Y, W, H, o.labelSize ?? LABEL, o.maxLabels ?? 24));
  return out;
}

/** Labels, on top of everything, inside the panel, and moved apart when two would cover each other. */
function labelPrims(
  layers: readonly Layer[],
  X: (p: Vec3) => number,
  Y: (p: Vec3) => number,
  W: number,
  H: number,
  size0: number,
  max: number,
): Prim[] {
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  const out: Prim[] = [];
  for (const l of layers) {
    if (l.kind !== 'labels' || l.inScene) continue;
    for (const it of l.items) {
      if (out.length >= max) return out;
      const size = it.size ?? size0;
      const w = textWidth(it.text, size) + 4;
      const h = size * 1.15;
      const ax = it.anchor === 'start' ? w / 2 : it.anchor === 'end' ? -w / 2 : 0;
      const x = clamp(X(it.at) + ax, w / 2 + 2, W - w / 2 - 2);
      let y = clamp(Y(it.at), h / 2 + 2, H - h / 2 - 2);
      const y0 = y;
      const hit = (yy: number) =>
        placed.some((q) => Math.abs(q.x - x) < (q.w + w) / 2 && Math.abs(q.y - yy) < (q.h + h) / 2 - 1);
      for (let n = 1; n <= 8 && hit(y); n++) {
        const yy = y0 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * (h * 0.55);
        y = clamp(yy, h / 2 + 2, H - h / 2 - 2);
      }
      placed.push({ x, y, w, h });
      out.push({
        k: 'text',
        x,
        y: y + size * 0.34,
        s: it.text,
        size,
        anchor: 'middle',
        halo: true,
        fill: it.color ?? 'ink',
        g: l.group,
      });
    }
  }
  return out;
}
