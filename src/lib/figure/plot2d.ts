// Plots and tables as drawn figures (M18, D-182): thin ink axes with arrow tips, quantity names set as mathematics at the
// ends of the axes, direct legends, solid dots with an ink rim for the moving values. Pure: data in, shapes out.
import { niceTicks } from '../explainer/plot';
import type { PlotData, TableData } from '../explainer/types';
import type { Color } from '../viewer3d/types';
import { textWidth } from './mathtext';
import type { Prim, TextPrim } from './prim';

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export const text = (
  s: string,
  x: number,
  y: number,
  size = 12,
  o: Partial<Omit<TextPrim, 'k' | 's' | 'x' | 'y' | 'size'>> = {},
): TextPrim => ({ k: 'text', s, x, y, size, ...o });

export const line = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stroke: Color = 'ink',
  w = 1.2,
  o: { dash?: number[]; op?: number; g?: string } = {},
): Prim => ({ k: 'path', p: [x1, y1, x2, y2], stroke, w, ...o });

export const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  o: { fill?: Color; stroke?: Color; w?: number; op?: number; g?: string },
): Prim => ({ k: 'path', p: [x, y, x + w, y, x + w, y + h, x, y + h], closed: true, ...o });

export const dot2 = (
  x: number,
  y: number,
  r: number,
  fill: Color,
  o: { g?: string; op?: number } = {},
): Prim => ({
  k: 'circle',
  x,
  y,
  r,
  fill,
  stroke: 'ink',
  w: 1,
  ...o,
});

/** A straight arrow with a solid head. */
export function arrow2(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stroke: Color = 'ink',
  w = 1.4,
  o: { g?: string; op?: number; dash?: number[] } = {},
): Prim[] {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 1.5) return [];
  const h = Math.min(4 * w + 3, len * 0.6);
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const bx = x2 - ux * h;
  const by = y2 - uy * h;
  const hw = h * 0.4;
  const { dash, ...rest } = o;
  return [
    { k: 'path', p: [x1, y1, bx, by], stroke, w, ...o, ...(dash ? { dash } : {}) },
    {
      k: 'path',
      p: [bx - uy * hw, by + ux * hw, x2, y2, bx + uy * hw, by - ux * hw],
      closed: true,
      fill: stroke,
      ...rest,
    },
  ];
}

/**
 * A solid slab whose front face is the area between a curve and its base: the face, the lighter top strip that runs back
 * from its upper edge, and the right end. `pts` are panel pixels, left to right.
 */
export function slab(
  pts: readonly [number, number][],
  base: number,
  tone: Color,
  g: string,
  o: { op?: number; back?: [number, number] } = {},
): Prim[] {
  const op = o.op ?? 1;
  if (op < 0.01 || pts.length < 2) return [];
  const [bx, by] = o.back ?? [11, -8];
  const front = pts.flat();
  const rear = pts.map(([x, y]): [number, number] => [x + bx, y + by]);
  const strip = [...front, ...[...rear].reverse().flat()];
  const [x0] = pts[0]!;
  const [x1, y1] = pts[pts.length - 1]!;
  const end = [x1, y1, x1 + bx, y1 + by, x1 + bx, base + by, x1, base];
  return [
    { k: 'path', p: strip, closed: true, fill: tone, op, g },
    { k: 'path', p: strip, closed: true, fill: 'paper', op: 0.42 * op, g },
    { k: 'path', p: rear.flat(), stroke: 'ink', w: 0.8, op: 0.7 * op, g },
    { k: 'path', p: end, closed: true, fill: tone, op, g },
    { k: 'path', p: end, closed: true, fill: 'paper', stroke: 'ink', w: 0.8, op: 0.25 * op, g },
    { k: 'path', p: [x0, base, ...front, x1, base], closed: true, fill: tone, stroke: 'ink', w: 1.3, op, g },
  ];
}

const tickText = (v: number) =>
  Math.abs(v) >= 1e4 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(0) : String(v).replace('-', '−');

export function drawPlot(d: PlotData, size: { W: number; H: number }): Prim[] {
  const { W, H } = size;
  const F = 11.5;
  const out: Prim[] = [];
  const named = d.series.filter((s) => s.label);
  // the legend: one row over the plot, two when they do not fit beside the quantity name
  const rows: { s: (typeof named)[number]; w: number }[][] = [[]];
  const yw = textWidth(d.yLabel, F + 1) + 26;
  if (named.length > 1) {
    let room = W - yw - 12;
    let used = 0;
    for (const s of named) {
      const w = 20 + textWidth(s.label, F) + 12;
      if (used + w > room && rows[rows.length - 1]!.length) {
        rows.push([]);
        used = 0;
        room = W - 24;
      }
      rows[rows.length - 1]!.push({ s, w });
      used += w;
    }
  }
  const lines = named.length > 1 ? rows.length : 1;
  const T = 12 + 15 * lines + 6;
  const yt = niceTicks(d.yRange[0], d.yRange[1], 4);
  const L = 14 + Math.max(14, ...yt.map((v) => tickText(v).length * F * 0.54 + 5));
  const R = 16;
  const B = 36;
  let [x0, x1] = d.xRange;
  let [y0, y1] = d.yRange;
  if (d.equal) {
    // widen the shorter side, so one unit is as long up as across
    const u = Math.max((x1 - x0) / (W - L - R), (y1 - y0) / (H - T - B));
    const ex = (u * (W - L - R) - (x1 - x0)) / 2;
    const ey = (u * (H - T - B) - (y1 - y0)) / 2;
    [x0, x1, y0, y1] = [x0 - ex, x1 + ex, y0 - ey, y1 + ey];
  }
  const sx = (x: number) => L + ((x - x0) / (x1 - x0 || 1)) * (W - L - R);
  const sy = (y: number) => H - B - ((y - y0) / (y1 - y0 || 1)) * (H - T - B);
  const cy = (y: number) => clamp(sy(y), T, H - B);
  const cx = (x: number) => clamp(sx(x), L, W - R);
  const base = y0 < 0 && y1 > 0 ? sy(0) : H - B;

  rows.forEach((row, i) => {
    let x = W - 12 - row.reduce((t, r) => t + r.w, 0) + 12;
    const y = 15 + 15 * i;
    for (const { s, w } of row) {
      out.push(
        line(x, y - 4, x + 14, y - 4, s.color, 2.6, { g: s.id, ...(s.dashed ? { dash: [4, 3] } : {}) }),
      );
      out.push(text(s.label, x + 19, y, F, { g: s.id }));
      x += w;
    }
  });
  const xt: [number, string][] = d.xTicks ?? niceTicks(x0, x1, W > 380 ? 7 : 5).map((v) => [v, tickText(v)]);
  for (const [v, name] of xt) {
    out.push(line(sx(v), base, sx(v), base + 3.5, 'ink', 1));
    out.push(text(name, sx(v), H - B + 14, F - 0.5, { anchor: 'middle', fill: 'muted' }));
  }
  for (const v of yt) {
    if (sy(v) < T - 1) continue;
    out.push(line(L - 3.5, sy(v), L, sy(v), 'ink', 1));
    out.push(text(tickText(v), L - 6, sy(v) + 4, F - 0.5, { anchor: 'end', fill: 'muted' }));
  }
  const bars = d.bars ?? [];
  const bw = bars.length ? clamp(((W - L - R) / (bars.length + 1)) * 0.62, 2, 26) : 0;
  for (const b of bars) {
    const ya = cy(0);
    const yb = cy(b.y);
    if (Math.abs(ya - yb) < 0.3) continue;
    out.push(
      rect(sx(b.x) - bw / 2, Math.min(ya, yb), bw, Math.abs(ya - yb), {
        fill: b.color,
        ...(bw > 5 ? { stroke: 'ink' as const, w: 0.9 } : {}),
        g: b.id,
      }),
    );
    if (b.label && bw > 14)
      out.push(text(b.label, sx(b.x), Math.min(ya, yb) - 5, F, { anchor: 'middle', g: b.id }));
  }
  for (const s of d.series) {
    if (s.points.length < 2) continue;
    const p: number[] = [];
    for (const [x, y] of s.points) p.push(cx(x), cy(y));
    if (s.fill)
      out.push({
        k: 'path',
        p: [p[0]!, cy(0), ...p, p[p.length - 2]!, cy(0)],
        closed: true,
        fill: s.color,
        op: 0.2,
        g: s.id,
      });
    out.push({
      k: 'path',
      p,
      stroke: s.color,
      w: s.dashed ? 1.7 : 2.3,
      g: s.id,
      ...(s.dashed ? { dash: [5, 4] } : {}),
    });
  }
  // axes over the shading, under the moving marks
  out.push(...arrow2(L, H - B, L, T - 9, 'ink', 1.1));
  out.push(...arrow2(L, base, W - 6, base, 'ink', 1.1));
  out.push(text(d.yLabel, 10, 16, F + 1));
  out.push(text(d.xLabel, W - 10, H - 7, F + 1, { anchor: 'end' }));
  const placed: { x0: number; x1: number; y: number }[] = [];
  for (const m of d.markers ?? []) {
    if (m.x !== undefined && m.y === undefined)
      out.push(line(cx(m.x), T, cx(m.x), H - B, m.color, 1.5, { dash: [4, 3], g: m.id }));
    if (m.h !== undefined)
      out.push(line(L, cy(m.h), W - R, cy(m.h), m.color, 1.5, { dash: [4, 3], g: m.id }));
    if (m.x !== undefined && m.y !== undefined) out.push(dot2(cx(m.x), cy(m.y), 4.8, m.color, { g: m.id }));
    if (!m.label) continue;
    const w = textWidth(m.label, F);
    let x = m.x !== undefined ? cx(m.x) + 7 : W - R - 2;
    let anchor: 'start' | 'end' = m.x !== undefined ? 'start' : 'end';
    if (m.x !== undefined && x + w > W - 4) {
      x = cx(m.x) - 7;
      anchor = 'end';
    }
    let y = m.h !== undefined ? cy(m.h) - 5 : m.y !== undefined ? cy(m.y) - 7 : T + 9;
    // a label keeps clear of the ones already set: it steps down or up, whichever is free first
    const a0 = anchor === 'end' ? x - w : x;
    const hits = (q: number) => placed.some((b) => a0 < b.x1 && a0 + w > b.x0 && Math.abs(b.y - q) < F);
    const lo = T + 2;
    const hi = H - B - 3;
    const want = clamp(y, lo, hi);
    y = want;
    for (let k = 1; hits(y) && k < 12; k++) {
      const q = want + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (F + 1);
      if (q >= lo && q <= hi) y = q;
    }
    placed.push({ x0: a0, x1: a0 + w, y });
    out.push(text(m.label, x, y, F, { anchor, halo: true, fill: m.color, g: m.id }));
  }
  return out;
}

/** A table set like one in a textbook: rules above and below the head, the row being read on a tinted band. */
export function drawTable(d: TableData, size: { W: number; H: number }): Prim[] {
  const { W, H } = size;
  const out: Prim[] = [];
  const n = d.rows.length + 1;
  const top = 12;
  const rh = clamp((H - top - 10) / n, 9, 24);
  const F = clamp(rh * 0.6, 7.5, 13);
  const need = d.columns.map((c, j) =>
    Math.max(textWidth(c, F), ...d.rows.map((r) => textWidth(r.cells[j] ?? '', F)), 10),
  );
  const sum = need.reduce((a, b) => a + b, 0);
  const gap = clamp((W - 32 - sum) / d.columns.length, 4, 34);
  const full = sum + gap * d.columns.length;
  const x0 = Math.max(10, (W - full) / 2);
  const x1 = Math.min(W - 10, x0 + full);
  const mid: number[] = [];
  let x = x0;
  for (const w of need) {
    mid.push(x + (w + gap) / 2);
    x += w + gap;
  }
  const yOf = (i: number) => top + rh * i;
  if (d.hot !== undefined && d.hot >= 0 && d.hot < d.rows.length)
    out.push(rect(x0, yOf(d.hot + 1), x1 - x0, rh, { fill: 'orange', op: 0.3 }));
  for (const [r, c] of d.cells ?? [])
    if (mid[c] !== undefined)
      out.push(
        rect(mid[c]! - (need[c]! + gap) / 2 + 1, yOf(r + 1) + 1, need[c]! + gap - 2, rh - 2, {
          fill: 'orange',
          op: 0.45,
        }),
      );
  out.push(line(x0, yOf(0), x1, yOf(0), 'ink', 1.4), line(x0, yOf(1), x1, yOf(1), 'ink', 0.8));
  d.columns.forEach((c, j) =>
    out.push(text(c, mid[j]!, yOf(0) + rh * 0.68, F, { anchor: 'middle', weight: 600 })),
  );
  d.rows.forEach((r, i) =>
    r.cells.forEach((c, j) =>
      out.push(
        text(c, mid[j]!, yOf(i + 1) + rh * 0.68, F, { anchor: 'middle', ...(r.group ? { g: r.group } : {}) }),
      ),
    ),
  );
  out.push(line(x0, yOf(n), x1, yOf(n), 'ink', 1.4));
  return out;
}

export interface MatrixOptions {
  /** Middle of the matrix. */
  x: number;
  y: number;
  cell: [number, number];
  cells: string[][];
  size?: number;
  /** Tint of a cell, or nothing. */
  tint?: (r: number, c: number) => { fill: Color; op?: number } | undefined;
  /** Colour and group of an entry. */
  ink?: (r: number, c: number) => { fill?: Color; g?: string; op?: number } | undefined;
  brackets?: boolean;
}

/** A matrix in square brackets with tinted cells. */
export function drawMatrix(o: MatrixOptions): Prim[] {
  const out: Prim[] = [];
  const rows = o.cells.length;
  const cols = Math.max(...o.cells.map((r) => r.length));
  const [cw, ch] = o.cell;
  const x0 = o.x - (cols * cw) / 2;
  const y0 = o.y - (rows * ch) / 2;
  const F = o.size ?? Math.min(14, ch * 0.6);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < o.cells[r]!.length; c++) {
      const t = o.tint?.(r, c);
      const i = o.ink?.(r, c);
      if (t)
        out.push(
          rect(x0 + c * cw, y0 + r * ch, cw, ch, {
            fill: t.fill,
            op: t.op ?? 0.4,
            ...(i?.g ? { g: i.g } : {}),
          }),
        );
      const s = o.cells[r]![c]!;
      if (s)
        out.push(
          text(s, x0 + (c + 0.5) * cw, y0 + (r + 0.5) * ch + F * 0.35, F, {
            anchor: 'middle',
            ...(i?.fill ? { fill: i.fill } : {}),
            ...(i?.g ? { g: i.g } : {}),
            ...(i?.op !== undefined ? { op: i.op } : {}),
          }),
        );
    }
  if (o.brackets !== false) {
    const xa = x0 - 5;
    const xb = x0 + cols * cw + 5;
    const ya = y0 - 3;
    const yb = y0 + rows * ch + 3;
    out.push(
      { k: 'path', p: [xa + 5, ya, xa, ya, xa, yb, xa + 5, yb], stroke: 'ink', w: 1.4 },
      { k: 'path', p: [xb - 5, ya, xb, ya, xb, yb, xb - 5, yb], stroke: 'ink', w: 1.4 },
    );
  }
  return out;
}
