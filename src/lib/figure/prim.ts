// The drawn figure (M18, D-182): every panel is a list of flat shapes in panel pixels. Two small renderers draw the same
// list, one as an SVG string (the server's still, and the page without JavaScript) and one on a 2D canvas (the live
// animation). The still and the first live frame are therefore the same picture in the same place, by construction.
import { isTone, resolveColor, textColor, type Theme } from '../viewer3d/palette3d';
import type { Color } from '../viewer3d/types';
import { mathRuns } from './mathtext';

export interface Style {
  fill?: Color;
  stroke?: Color;
  /** Line width in panel pixels. */
  w?: number;
  dash?: number[];
  /** Opacity, 0 to 1. */
  op?: number;
  /** Group: what an equation term lights and what the pointer reads. */
  g?: string;
}
export interface PathPrim extends Style {
  k: 'path';
  /** Flat x, y list. */
  p: number[];
  closed?: boolean;
}
export interface CirclePrim extends Style {
  k: 'circle';
  x: number;
  y: number;
  r: number;
  /** Shade as a ball (rim and highlight). */
  ball?: boolean;
}
export interface TextPrim extends Style {
  k: 'text';
  x: number;
  y: number;
  s: string;
  size: number;
  anchor?: 'start' | 'middle' | 'end';
  weight?: 400 | 600;
  /** Paper-coloured outline, so a label stays readable over a shape. */
  halo?: boolean;
}
export type Prim = PathPrim | CirclePrim | TextPrim;

export interface Panel {
  W: number;
  H: number;
  prims: Prim[];
}

export const SANS = "-apple-system, BlinkMacSystemFont, 'IBM Plex Sans', system-ui, sans-serif";
export const MATH = "'STIX Two Text', 'Latin Modern Roman', Cambria, 'Times New Roman', serif";
const SUB = 0.68;
/** Small grey text uses --text-muted (tokens.css), which passes contrast; grey lines use --border-strong. */
export const MUTED_TEXT: Record<Theme, string> = { light: '#5e5d59', dark: '#a8a69b' };

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n1 = (x: number) => (Math.round(x * 10) / 10).toString();

/** A tone becomes a class, so the still follows the page theme; a literal colour is written as it is. */
function paint(c: Color | undefined, attr: 'fill' | 'stroke', cls: string[]): string {
  if (!c) return attr === 'fill' ? ' fill="none"' : '';
  if (isTone(c)) {
    cls.push(`f${attr[0]}-${c}`);
    return '';
  }
  return ` ${attr}="${resolveColor(c, 'light')}"`;
}

function openTag(tag: string, s: Style, extra: string, extraCls: string[] = []): string {
  const cls = [...extraCls];
  let a = paint(s.fill, 'fill', cls) + paint(s.stroke, 'stroke', cls);
  if (s.stroke && s.w !== undefined && s.w !== 1) a += ` stroke-width="${n1(s.w)}"`;
  if (s.dash) a += ` stroke-dasharray="${s.dash.join(' ')}"`;
  if (s.op !== undefined && s.op < 0.995) a += ` opacity="${Math.round(s.op * 100) / 100}"`;
  return `<${tag}${cls.length ? ` class="${cls.join(' ')}"` : ''}${extra}${a}`;
}

function svgOf(p: Prim): string {
  if (p.k === 'path') {
    let d = '';
    for (let i = 0; i < p.p.length; i += 2) d += `${i ? 'L' : 'M'}${n1(p.p[i]!)} ${n1(p.p[i + 1]!)}`;
    return `${openTag('path', p, ` d="${d}${p.closed ? 'Z' : ''}"`)}/>`;
  }
  if (p.k === 'circle') {
    const c = (x: number, y: number, r: number, s: Style) =>
      `${openTag('circle', s, ` cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}"`)}/>`;
    if (!p.ball || p.r < 4) return c(p.x, p.y, p.r, p);
    const op = p.op ?? 1;
    return (
      c(p.x, p.y, p.r, p) +
      c(p.x - p.r * 0.16, p.y - p.r * 0.18, p.r * 0.72, { fill: '#ffffff', op: 0.16 * op }) +
      c(p.x - p.r * 0.32, p.y - p.r * 0.36, p.r * 0.26, { fill: '#ffffff', op: 0.5 * op })
    );
  }
  const anchor = p.anchor && p.anchor !== 'start' ? ` text-anchor="${p.anchor}"` : '';
  let shift = 0;
  const spans = mathRuns(p.s)
    .map((r) => {
      const want = r.lvl ? (r.lvl > 0 ? -0.38 : 0.24) * p.size : 0;
      const dy = want - shift;
      shift = want;
      const cls = [r.it ? 'fg-m' : '', r.bold ? 'fg-b' : ''].filter(Boolean).join(' ');
      return `<tspan${cls ? ` class="${cls}"` : ''}${Math.abs(dy) > 0.05 ? ` dy="${n1(dy)}"` : ''}${
        r.lvl || r.it ? ` font-size="${n1(p.size * (r.lvl ? SUB : 1.12))}"` : ''
      }>${esc(r.t)}</tspan>`;
    })
    .join('');
  const cls = ['fg-t', ...(p.halo ? ['fg-halo'] : [])];
  return `${openTag(
    'text',
    { fill: p.fill ?? 'ink', op: p.op },
    ` x="${n1(p.x)}" y="${n1(p.y)}" font-size="${n1(p.size)}"${anchor}${p.weight === 600 ? ' font-weight="600"' : ''}`,
    cls,
  )}>${spans}</text>`;
}

/** The panel as an SVG string. Decorative to assistive technology: the description beside it carries the content. */
export function toSvg(panel: Panel, cls = 'fg-svg'): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${panel.W} ${panel.H}" class="${cls}" aria-hidden="true" focusable="false">` +
    panel.prims.map(svgOf).join('') +
    '</svg>'
  );
}

type Ctx = CanvasRenderingContext2D;

function drawText(ctx: Ctx, p: TextPrim, theme: Theme): void {
  const runs = mathRuns(p.s);
  const font = (r: (typeof runs)[number]) =>
    `${r.it ? 'italic ' : ''}${r.bold ? '700' : (p.weight ?? 400)} ${r.lvl ? p.size * SUB : r.it ? p.size * 1.12 : p.size}px ${r.it || r.bold ? MATH : SANS}`;
  let total = 0;
  const widths = runs.map((r) => {
    ctx.font = font(r);
    const w = ctx.measureText(r.t).width;
    total += w;
    return w;
  });
  const x0 = p.x - (p.anchor === 'middle' ? total / 2 : p.anchor === 'end' ? total : 0);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (const pass of p.halo ? [0, 1] : [1]) {
    let x = x0;
    runs.forEach((r, i) => {
      ctx.font = font(r);
      const y = p.y + (r.lvl ? (r.lvl > 0 ? -0.38 : 0.24) * p.size : 0);
      if (pass === 0) {
        ctx.strokeStyle = resolveColor('paper', theme);
        ctx.lineWidth = 3.5;
        ctx.lineJoin = 'round';
        ctx.strokeText(r.t, x, y);
      } else {
        ctx.fillStyle = p.fill === 'muted' ? MUTED_TEXT[theme] : textColor(p.fill ?? 'ink', theme);
        ctx.fillText(r.t, x, y);
      }
      x += widths[i]!;
    });
  }
}

/**
 * Draw the panel on a canvas already scaled to panel pixels. `lit` (null: nothing singled out) keeps those groups at full
 * strength and fades every other shape that belongs to a group.
 */
export function paintPanel(
  ctx: Ctx,
  panel: Panel,
  theme: Theme,
  lit: ReadonlySet<string> | null = null,
): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const p of panel.prims) {
    const dim = lit && p.g !== undefined && !lit.has(p.g) ? 0.16 : 1;
    const op = (p.op ?? 1) * dim;
    if (op <= 0.004) continue;
    ctx.globalAlpha = op;
    if (p.k === 'text') {
      drawText(ctx, p, theme);
      continue;
    }
    ctx.beginPath();
    if (p.k === 'circle') ctx.arc(p.x, p.y, Math.max(0, p.r), 0, Math.PI * 2);
    else {
      for (let i = 0; i < p.p.length; i += 2)
        if (i) ctx.lineTo(p.p[i]!, p.p[i + 1]!);
        else ctx.moveTo(p.p[i]!, p.p[i + 1]!);
      if (p.closed) ctx.closePath();
    }
    if (p.fill) {
      ctx.fillStyle = resolveColor(p.fill, theme);
      ctx.fill();
    }
    if (p.stroke) {
      ctx.strokeStyle = resolveColor(p.stroke, theme);
      ctx.lineWidth = p.w ?? 1;
      ctx.setLineDash(p.dash ?? []);
      ctx.stroke();
      if (p.dash) ctx.setLineDash([]);
    }
    if (p.k === 'circle' && p.ball && p.r >= 4) {
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.16 * op;
      ctx.beginPath();
      ctx.arc(p.x - p.r * 0.16, p.y - p.r * 0.18, p.r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.5 * op;
      ctx.beginPath();
      ctx.arc(p.x - p.r * 0.32, p.y - p.r * 0.36, p.r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** The group under a point: the topmost shape that belongs to one. */
export function pickGroup(panel: Panel, x: number, y: number): string | null {
  for (let i = panel.prims.length - 1; i >= 0; i--) {
    const p = panel.prims[i]!;
    if (!p.g || (p.op ?? 1) < 0.05) continue;
    if (p.k === 'circle') {
      if (Math.hypot(x - p.x, y - p.y) <= Math.max(p.r, 5)) return p.g;
    } else if (p.k === 'path') {
      const P = p.p;
      if (p.fill) {
        let inside = false;
        for (let a = 0, b = P.length - 2; a < P.length; b = a, a += 2)
          if (
            P[a + 1]! > y !== P[b + 1]! > y &&
            x < ((P[b]! - P[a]!) * (y - P[a + 1]!)) / (P[b + 1]! - P[a + 1]!) + P[a]!
          )
            inside = !inside;
        if (inside) return p.g;
      }
      if (p.stroke)
        for (let a = 0; a + 3 < P.length; a += 2)
          if (segDist(x, y, P[a]!, P[a + 1]!, P[a + 2]!, P[a + 3]!) <= 5) return p.g;
    }
  }
  return null;
}
