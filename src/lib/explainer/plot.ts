// 2D panels of an explainer (M17.1, D-171): a radial function with its moving marker, a convergence curve, a coefficient
// list as bars. Pure: data in, an SVG string out, so the server draws the poster and the browser redraws each frame with
// the same function. Theme tones become classes (the page's CSS picks light or dark); literal and atom colours stay fixed.
import { resolveColor } from '../viewer3d/palette3d';
import type { Color } from '../viewer3d/types';
import type { PlotData } from './types';

/** Sample f on [x0, x1] at n points. Non-finite values are dropped (a pole never draws a vertical line). */
export function sampleFn(f: (x: number) => number, x0: number, x1: number, n = 200): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n - 1);
    const y = f(x);
    if (Number.isFinite(y)) out.push([x, y]);
  }
  return out;
}

/** Round tick values covering [lo, hi]: steps of 1, 2 or 5 times a power of ten, about `count` of them. */
export function niceTicks(lo: number, hi: number, count = 5): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / Math.max(1, count);
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  const step = (m >= 7 ? 10 : m >= 3 ? 5 : m >= 1.5 ? 2 : 1) * p;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step)
    out.push(Math.abs(v) < step * 1e-9 ? 0 : +v.toPrecision(12));
  return out;
}

/** The y range of some points with a margin, always including 0 (so the axis is in view). */
export function yRangeOf(sets: readonly [number, number][][], margin = 0.08): [number, number] {
  let lo = 0;
  let hi = 0;
  for (const s of sets)
    for (const [, y] of s) {
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
  const pad = (hi - lo || 1) * margin;
  return [lo - (lo < 0 ? pad : 0), hi + pad];
}

const TONE = /^(ink|muted|accent|pos|neg)$/;

function paint(c: Color, attr: 'stroke' | 'fill'): string {
  if (TONE.test(c)) return `class="xp-${attr}-${c}"`;
  return `${attr}="${resolveColor(c, 'light')}"`;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = (x: number) => (Math.round(x * 10) / 10).toString();
const tick = (v: number) =>
  Math.abs(v) >= 1e4 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(0) : String(v);

export interface PlotSize {
  width: number;
  height: number;
}

/**
 * Draw a plot as an SVG string. Every series, marker and bar carries `data-group` with its id, so a lit term (or a
 * hover) can emphasise it with CSS. The SVG is decorative to assistive technology: `describe` carries the content.
 */
export function plotSvg(
  d: PlotData,
  size: PlotSize = { width: 320, height: 200 },
  lit: readonly string[] = [],
): string {
  const { width: W, height: H } = size;
  const L = 44;
  const R = 10;
  const T = 10;
  const B = 34;
  const [x0, x1] = d.xRange;
  const [y0, y1] = d.yRange;
  const sx = (x: number) => L + ((x - x0) / (x1 - x0 || 1)) * (W - L - R);
  const sy = (y: number) => H - B - ((y - y0) / (y1 - y0 || 1)) * (H - T - B);
  const clampY = (y: number) => Math.min(H - B, Math.max(T, sy(y)));
  const isLit = (id: string) => lit.includes(id);
  const cls = (id: string) =>
    `xp-item${isLit(id) ? ' is-lit' : ''}${lit.length && !isLit(id) ? ' is-dim' : ''}`;
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="xp-plot" aria-hidden="true" focusable="false">`,
  );
  // axes and ticks
  for (const v of niceTicks(x0, x1, 5)) {
    const x = r1(sx(v));
    parts.push(`<line x1="${x}" y1="${H - B}" x2="${x}" y2="${H - B + 4}" class="xp-axis"/>`);
    parts.push(
      `<text x="${x}" y="${H - B + 15}" class="xp-tick" text-anchor="middle">${esc(tick(v))}</text>`,
    );
  }
  for (const v of niceTicks(y0, y1, 4)) {
    const y = r1(sy(v));
    parts.push(`<line x1="${L - 4}" y1="${y}" x2="${L}" y2="${y}" class="xp-axis"/>`);
    parts.push(
      `<text x="${L - 6}" y="${y}" class="xp-tick" text-anchor="end" dominant-baseline="middle">${esc(tick(v))}</text>`,
    );
  }
  parts.push(`<line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" class="xp-axis"/>`);
  parts.push(`<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" class="xp-axis"/>`);
  if (y0 < 0 && y1 > 0)
    parts.push(`<line x1="${L}" y1="${r1(sy(0))}" x2="${W - R}" y2="${r1(sy(0))}" class="xp-zero"/>`);
  parts.push(
    `<text x="${(L + W - R) / 2}" y="${H - 4}" class="xp-label" text-anchor="middle">${esc(d.xLabel)}</text>`,
  );
  parts.push(
    `<text x="11" y="${(T + H - B) / 2}" class="xp-label" text-anchor="middle" transform="rotate(-90 11 ${(T + H - B) / 2})">${esc(d.yLabel)}</text>`,
  );
  // bars
  const bw = d.bars?.length ? Math.max(2, Math.min(14, ((W - L - R) / (d.bars.length + 1)) * 0.6)) : 0;
  for (const b of d.bars ?? []) {
    const ya = clampY(0);
    const yb = clampY(b.y);
    parts.push(
      `<rect data-group="${esc(b.id)}" class="${cls(b.id)}" x="${r1(sx(b.x) - bw / 2)}" y="${r1(Math.min(ya, yb))}" width="${r1(bw)}" height="${r1(Math.abs(ya - yb))}" ${paint(b.color, 'fill')}/>`,
    );
  }
  // series
  for (const s of d.series) {
    if (s.points.length < 2) continue;
    const pts = s.points.map(([x, y]) => `${r1(sx(x))},${r1(clampY(y))}`);
    if (s.fill) {
      const base = r1(clampY(0));
      const first = s.points[0]!;
      const last = s.points[s.points.length - 1]!;
      parts.push(
        `<path data-group="${esc(s.id)}" class="${cls(s.id)} xp-area" d="M${r1(sx(first[0]))},${base}L${pts.join('L')}L${r1(sx(last[0]))},${base}Z" ${paint(s.color, 'fill')}/>`,
      );
    }
    parts.push(
      `<path data-group="${esc(s.id)}" class="${cls(s.id)} xp-line" d="M${pts.join('L')}" fill="none" ${paint(s.color, 'stroke')}${s.dashed ? ' stroke-dasharray="5 4"' : ''}/>`,
    );
  }
  // markers
  for (const m of d.markers ?? []) {
    const g: string[] = [];
    if (m.x !== undefined && m.y === undefined) {
      const x = r1(sx(m.x));
      g.push(
        `<line x1="${x}" y1="${T}" x2="${x}" y2="${H - B}" stroke-dasharray="4 3" ${paint(m.color, 'stroke')}/>`,
      );
    }
    if (m.h !== undefined) {
      const y = r1(clampY(m.h));
      g.push(
        `<line x1="${L}" y1="${y}" x2="${W - R}" y2="${y}" stroke-dasharray="4 3" ${paint(m.color, 'stroke')}/>`,
      );
    }
    if (m.x !== undefined && m.y !== undefined)
      g.push(
        `<circle cx="${r1(sx(m.x))}" cy="${r1(clampY(m.y))}" r="4.5" ${paint(m.color, 'fill')} class="xp-dot"/>`,
      );
    if (m.label) {
      const lx = m.x !== undefined ? sx(m.x) + 5 : W - R - 4;
      const ly = m.h !== undefined ? clampY(m.h) - 4 : T + 10;
      const anchor = m.x !== undefined && sx(m.x) > W - 60 ? 'end' : m.x === undefined ? 'end' : 'start';
      const ax = anchor === 'end' && m.x !== undefined ? sx(m.x) - 5 : lx;
      g.push(
        `<text x="${r1(ax)}" y="${r1(ly)}" class="xp-tick" text-anchor="${anchor}">${esc(m.label)}</text>`,
      );
    }
    parts.push(`<g data-group="${esc(m.id)}" class="${cls(m.id)}">${g.join('')}</g>`);
  }
  parts.push('</svg>');
  return parts.join('');
}
