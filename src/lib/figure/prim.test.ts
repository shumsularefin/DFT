// The two renderers of a drawn figure (M18, D-182): the SVG still and the canvas frame must be the same picture.
import { describe, expect, it } from 'vitest';
import { ATOM_PALETTE } from '../three/palette';
import { resolveColor, textColor } from '../viewer3d/palette3d';
import { MUTED_TEXT, paintPanel, pickGroup, toSvg, type Panel, type Prim } from './prim';

const panel = (...prims: Prim[]): Panel => ({ W: 300, H: 200, prims });

describe('toSvg', () => {
  it('has the size of the panel and stays silent to assistive technology', () => {
    const s = toSvg(panel());
    expect(s).toContain('viewBox="0 0 300 200"');
    expect(s).toContain('aria-hidden="true"');
  });

  it('writes tones as classes and literal colours as they are', () => {
    const s = toSvg(
      panel(
        { k: 'path', p: [0, 0, 10, 0, 10, 10], closed: true, fill: 'rust', stroke: 'ink', w: 2 },
        { k: 'circle', x: 5, y: 6, r: 7, fill: '#12ab34', stroke: 'c1' },
      ),
    );
    expect(s).toContain('<path class="ff-rust fs-ink" d="M0 0L10 0L10 10Z" stroke-width="2"/>');
    expect(s).toContain(`<circle cx="5" cy="6" r="7" fill="#12ab34" stroke="${ATOM_PALETTE[1]}"/>`);
  });

  it('draws an open line without a fill, with its dash and opacity', () => {
    expect(toSvg(panel({ k: 'path', p: [1, 2, 3, 4], stroke: 'teal', dash: [4, 3], op: 0.5 }))).toContain(
      '<path class="fs-teal" d="M1 2L3 4" fill="none" stroke-dasharray="4 3" opacity="0.5"/>',
    );
  });

  it('escapes text', () => {
    const s = toSvg(panel({ k: 'text', x: 1, y: 2, s: '<b>"x" & y</b><script>', size: 12 }));
    const inside = s.replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/<\/?(text|tspan)[^<>]*>/g, '');
    expect(inside).not.toMatch(/[<>"]/);
    expect(inside).toBe('&lt;b&gt;&quot;x&quot; &amp; y&lt;/b&gt;&lt;script&gt;');
  });

  it('raises and lowers scripts and comes back to the line', () => {
    const s = toSvg(panel({ k: 'text', x: 0, y: 50, s: 'k_x^2 = 1', size: 10 }));
    // 2.4 px down, then 6.2 px up to 3.8 px above the line, then 3.8 px down again: the shifts add up to zero
    const dy = [...s.matchAll(/ dy="([^"]+)"/g)].map((m) => Number(m[1]));
    expect(dy).toEqual([2.4, -6.2, 3.8]);
  });
});

/** A canvas context that notes what is drawn, with the state it is drawn in. */
interface Mark {
  what: 'fill' | 'stroke' | 'text';
  shape: string;
  color: string;
  alpha: number;
  w?: number;
  dash?: string;
}
const r1 = (x: number) => String(Math.round(x * 10) / 10);

function fakeContext() {
  const marks: Mark[] = [];
  let path = '';
  let dash: number[] = [];
  const ctx = {
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    lineCap: '',
    lineJoin: '',
    textAlign: '',
    textBaseline: '',
    beginPath: () => void (path = ''),
    moveTo: (x: number, y: number) => void (path += `M${r1(x)} ${r1(y)}`),
    lineTo: (x: number, y: number) => void (path += `L${r1(x)} ${r1(y)}`),
    closePath: () => void (path += 'Z'),
    arc: (x: number, y: number, r: number) => void (path += `O${r1(x)} ${r1(y)} ${r1(r)}`),
    setLineDash: (d: number[]) => void (dash = d),
    fill: () => marks.push({ what: 'fill', shape: path, color: ctx.fillStyle, alpha: ctx.globalAlpha }),
    stroke: () =>
      marks.push({
        what: 'stroke',
        shape: path,
        color: ctx.strokeStyle,
        alpha: ctx.globalAlpha,
        w: ctx.lineWidth,
        dash: dash.join(' '),
      }),
    // every letter is half as wide as the font is high
    measureText: (s: string) => ({ width: s.length * 0.5 * parseFloat(/([\d.]+)px/.exec(ctx.font)![1]!) }),
    strokeText: () => undefined,
    fillText: (s: string, x: number, y: number) =>
      marks.push({
        what: 'text',
        shape: `${s}@${r1(x)} ${r1(y)}`,
        color: ctx.fillStyle,
        alpha: ctx.globalAlpha,
      }),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, marks };
}

/** The same notes read back from the SVG (light theme). */
function marksOfSvg(svg: string): Mark[] {
  const out: Mark[] = [];
  const attr = (tag: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1];
  const color = (tag: string, kind: 'fill' | 'stroke', isText = false) => {
    const tone = new RegExp(`\\bf${kind[0]}-(\\w+)`).exec(attr(tag, 'class') ?? '')?.[1];
    if (tone)
      return isText
        ? tone === 'muted'
          ? MUTED_TEXT.light
          : textColor(tone as 'ink', 'light')
        : resolveColor(tone as 'ink', 'light');
    const v = attr(tag, kind);
    return v && v !== 'none' ? v : undefined;
  };
  for (const m of svg.matchAll(/<(path|circle)[^>]*>|<text([^>]*)>(.*?)<\/text>/g)) {
    const tag = m[0];
    const alpha = Number(attr(tag.split('>')[0]! + '>', 'opacity') ?? 1);
    if (m[1]) {
      const shape =
        m[1] === 'path' ? attr(tag, 'd')! : `O${attr(tag, 'cx')} ${attr(tag, 'cy')} ${attr(tag, 'r')}`;
      const fill = color(tag, 'fill');
      const stroke = color(tag, 'stroke');
      if (fill) out.push({ what: 'fill', shape, color: fill, alpha });
      if (stroke)
        out.push({
          what: 'stroke',
          shape,
          color: stroke,
          alpha,
          w: Number(attr(tag, 'stroke-width') ?? 1),
          dash: attr(tag, 'stroke-dasharray') ?? '',
        });
      continue;
    }
    const head = tag.split('>')[0]! + '>';
    const size = Number(attr(head, 'font-size'));
    const spans = [...m[3]!.matchAll(/<tspan([^>]*)>([^<]*)<\/tspan>/g)].map(([, a, s]) => ({
      s: s!,
      dy: Number(attr(a!, 'dy') ?? 0),
      w: s!.length * 0.5 * Number(attr(a!, 'font-size') ?? size),
    }));
    const total = spans.reduce((t, s) => t + s.w, 0);
    const anchor = attr(head, 'text-anchor');
    let x = Number(attr(head, 'x')) - (anchor === 'middle' ? total / 2 : anchor === 'end' ? total : 0);
    let y = Number(attr(head, 'y'));
    for (const s of spans) {
      y += s.dy;
      out.push({ what: 'text', shape: `${s.s}@${r1(x)} ${r1(y)}`, color: color(head, 'fill', true)!, alpha });
      x += s.w;
    }
  }
  return out;
}

const SAMPLE = panel(
  { k: 'path', p: [10, 10, 60.25, 10, 60, 40.5], closed: true, fill: 'rust', stroke: 'ink', w: 1.5, g: 'a' },
  { k: 'path', p: [0, 100, 50, 120, 90, 80], stroke: 'crimson', w: 2, dash: [4, 3], g: 'b' },
  { k: 'path', p: [5, 5, 20, 5, 20, 20], closed: true, fill: 'amber', op: 0.25 },
  { k: 'circle', x: 150, y: 90, r: 20, fill: 'c1', stroke: 'ink', w: 1.4, ball: true, g: 'a' },
  { k: 'circle', x: 30, y: 60, r: 3, fill: '#336699', ball: true, op: 0.5 },
  { k: 'circle', x: 200, y: 50, r: 6, stroke: 'teal' },
  { k: 'text', x: 100, y: 150, s: 'plain', size: 12 },
  {
    k: 'text',
    x: 150,
    y: 170,
    s: '$H$ = 2 eV',
    size: 10,
    anchor: 'middle',
    fill: 'amber',
    halo: true,
    g: 'b',
  },
  { k: 'text', x: 280, y: 30, s: 'k_x^2 = 1', size: 10, anchor: 'end', fill: 'muted' },
);

describe('paintPanel', () => {
  it('draws the shapes of the still, in the same order, places and colours', () => {
    const { ctx, marks } = fakeContext();
    paintPanel(ctx, SAMPLE, 'light');
    const still = marksOfSvg(toSvg(SAMPLE));
    // paths 2 + 1 + 1, circles 4 (rim and two highlights) + 1 + 1, runs of text 1 + 2 + 4
    expect(still.length).toBe(17);
    const round = (m: Mark) => ({ ...m, alpha: Number(m.alpha.toFixed(2)) });
    // an italic size of 11.2 px is exact in both; places agree to a tenth of a pixel
    expect(marks.map((m) => `${m.what} ${m.shape.replace(/@.*/, '')}`)).toEqual(
      still.map((m) => `${m.what} ${m.shape.replace(/@.*/, '')}`),
    );
    marks.map(round).forEach((m, i) => {
      const s = round(still[i]!);
      expect({ ...m, shape: '' }).toEqual({ ...s, shape: '' });
      if (m.what !== 'text') return;
      const at = (q: Mark) => q.shape.split('@')[1]!.split(' ').map(Number);
      const [x, y] = at(m);
      const [sx, sy] = at(s);
      expect(Math.hypot(x! - sx!, y! - sy!), m.shape).toBeLessThan(0.3);
    });
    expect(ctx.globalAlpha).toBe(1);
  });

  it('follows the theme', () => {
    const { ctx, marks } = fakeContext();
    paintPanel(ctx, panel({ k: 'path', p: [0, 0, 1, 1], stroke: 'ink' }), 'dark');
    expect(marks[0]!.color).toBe('#ecebe6');
  });

  it('fades the groups that are not lit and leaves shapes without a group', () => {
    const { ctx, marks } = fakeContext();
    paintPanel(
      ctx,
      panel(
        { k: 'circle', x: 0, y: 0, r: 2, fill: 'ink', g: 'a' },
        { k: 'circle', x: 0, y: 0, r: 2, fill: 'ink', g: 'b' },
        { k: 'circle', x: 0, y: 0, r: 2, fill: 'ink' },
      ),
      'light',
      new Set(['a']),
    );
    expect(marks[0]!.alpha).toBe(1);
    expect(marks[1]!.alpha).toBeLessThan(0.3);
    expect(marks[2]!.alpha).toBe(1);
  });

  it('skips what cannot be seen', () => {
    const { ctx, marks } = fakeContext();
    paintPanel(ctx, panel({ k: 'circle', x: 0, y: 0, r: 2, fill: 'ink', op: 0 }), 'light');
    expect(marks).toEqual([]);
  });
});

describe('pickGroup', () => {
  const square = (x: number, g: string, op?: number): Prim => ({
    k: 'path',
    p: [x, 20, x + 40, 20, x + 40, 60, x, 60],
    closed: true,
    fill: 'rust',
    g,
    ...(op === undefined ? {} : { op }),
  });
  it('gives the top shape where two overlap', () => {
    const p = panel(square(20, 'under'), square(40, 'over'));
    expect(pickGroup(p, 50, 40)).toBe('over');
    expect(pickGroup(p, 30, 40)).toBe('under');
  });
  it('misses outside', () => {
    const p = panel(square(20, 'a'));
    expect(pickGroup(p, 10, 40)).toBeNull();
    expect(pickGroup(p, 40, 70)).toBeNull();
    expect(pickGroup(panel(), 1, 1)).toBeNull();
  });
  it('does not count the notch of a bent shape as inside', () => {
    // an L: the upper right quarter of its box is empty
    const l: Prim = {
      k: 'path',
      p: [0, 0, 20, 0, 20, 40, 60, 40, 60, 60, 0, 60],
      closed: true,
      fill: 'ink',
      g: 'l',
    };
    expect(pickGroup(panel(l), 45, 15)).toBeNull();
    expect(pickGroup(panel(l), 10, 15)).toBe('l');
    expect(pickGroup(panel(l), 45, 50)).toBe('l');
  });
  it('finds a line within reach of the pointer, and a circle by its radius', () => {
    const p = panel(
      { k: 'path', p: [0, 100, 100, 100], stroke: 'ink', g: 'line' },
      { k: 'circle', x: 200, y: 100, r: 20, fill: 'ink', g: 'ball' },
    );
    expect(pickGroup(p, 50, 104)).toBe('line');
    expect(pickGroup(p, 50, 107)).toBeNull();
    expect(pickGroup(p, 214, 114)).toBe('ball');
    expect(pickGroup(p, 216, 116)).toBeNull();
  });
  it('looks through shapes that are faded out or have no group', () => {
    const p = panel(square(20, 'a'), square(20, 'ghost', 0.01), { ...square(20, 'x'), g: undefined });
    expect(pickGroup(p, 40, 40)).toBe('a');
  });
});
