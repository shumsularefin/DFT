// Plots, tables and matrices as panel shapes (M18, D-182). Expected places follow from the layout, not from the output.
import { describe, expect, it } from 'vitest';
import type { PlotData, TableData } from '../explainer/types';
import { textWidth } from './mathtext';
import { arrow2, drawMatrix, drawPlot, drawTable, rect } from './plot2d';
import type { CirclePrim, PathPrim, Prim, TextPrim } from './prim';

const SIZE = { W: 300, H: 200 };
const plot = (o: Partial<PlotData> = {}): PlotData => ({
  xLabel: 'r (Å)',
  yLabel: 'E (eV)',
  xRange: [0, 10],
  yRange: [0, 4],
  series: [],
  describe: 'a plot for the tests',
  ...o,
});
const texts = (p: Prim[]) => p.filter((q): q is TextPrim => q.k === 'text');
const circles = (p: Prim[], g: string) => p.filter((q): q is CirclePrim => q.k === 'circle' && q.g === g);
const paths = (p: Prim[], g: string) => p.filter((q): q is PathPrim => q.k === 'path' && q.g === g);
/** Where a data point lands: the place of a marker put there. */
const at = (d: PlotData, x: number, y: number, size = SIZE): [number, number] => {
  const [c] = circles(drawPlot({ ...d, markers: [{ id: 'probe', x, y, color: 'rust' }] }, size), 'probe');
  return [c!.x, c!.y];
};
const boxOf = (p: PathPrim) => {
  const xs = p.p.filter((_, i) => i % 2 === 0);
  const ys = p.p.filter((_, i) => i % 2 === 1);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};

function expectInside(prims: Prim[], size: { W: number; H: number }, slack = 0.5) {
  for (const p of prims) {
    let b: { x0: number; x1: number; y0: number; y1: number };
    if (p.k === 'path') b = boxOf(p);
    else if (p.k === 'circle') b = { x0: p.x - p.r, x1: p.x + p.r, y0: p.y - p.r, y1: p.y + p.r };
    else {
      const w = textWidth(p.s, p.size);
      const x0 = p.x - (p.anchor === 'middle' ? w / 2 : p.anchor === 'end' ? w : 0);
      b = { x0, x1: x0 + w, y0: p.y - 0.8 * p.size, y1: p.y + 0.25 * p.size };
    }
    const name = p.k === 'text' ? `text "${p.s}"` : `${p.k} ${p.g ?? ''}`;
    expect(b.x0, `${name} left`).toBeGreaterThanOrEqual(-slack);
    expect(b.y0, `${name} top`).toBeGreaterThanOrEqual(-slack);
    expect(b.x1, `${name} right`).toBeLessThanOrEqual(size.W + slack);
    expect(b.y1, `${name} bottom`).toBeLessThanOrEqual(size.H + slack);
  }
}

describe('drawPlot', () => {
  it('maps the corners of the data to the corners of the axes, evenly between', () => {
    const d = plot();
    const [x0, y0] = at(d, 0, 0);
    const [x1, y1] = at(d, 10, 4);
    expect(x1).toBeGreaterThan(x0);
    expect(y1).toBeLessThan(y0); // up is up
    expect(at(d, 10, 0)).toEqual([x1, y0]);
    expect(at(d, 0, 4)).toEqual([x0, y1]);
    const [xm, ym] = at(d, 2.5, 3);
    expect(xm).toBeCloseTo(x0 + (x1 - x0) / 4, 9);
    expect(ym).toBeCloseTo(y0 + (3 / 4) * (y1 - y0), 9);
    // both axes start in the lower left corner of the data
    const axes = drawPlot(d, SIZE).filter(
      (p): p is PathPrim =>
        p.k === 'path' && p.stroke === 'ink' && Math.hypot(p.p[0]! - x0, p.p[1]! - y0) < 1e-9,
    );
    expect(axes.some((p) => p.p[2] === x0 && p.p[3]! < y1)).toBe(true);
    expect(axes.some((p) => p.p[3] === y0 && p.p[2]! >= x1 - 5)).toBe(true);
  });

  it('puts every tick under its value', () => {
    const d = plot();
    const t = texts(drawPlot(d, SIZE)).filter((q) => q.anchor === 'middle' && /^\d+$/.test(q.s));
    expect(t.map((q) => q.s)).toEqual(['0', '2', '4', '6', '8', '10']);
    for (const q of t) expect(q.x).toBeCloseTo(at(d, Number(q.s), 0)[0], 9);
  });

  it('puts the x axis at zero when the data has both signs, and writes a true minus', () => {
    const d = plot({ yRange: [-2, 2] });
    const zero = at(d, 0, 0)[1];
    const out = drawPlot(d, SIZE);
    const level = out.filter((p): p is PathPrim => p.k === 'path' && p.stroke === 'ink' && p.p[1] === p.p[3]);
    expect(level.some((p) => Math.abs(p.p[1]! - zero) < 1e-9 && p.p[2]! - p.p[0]! > 200)).toBe(true);
    expect(texts(out).map((q) => q.s)).toContain('−2');
    expect(texts(out).map((q) => q.s)).not.toContain('-2');
  });

  it('keeps a circle round with `equal`, in any panel', () => {
    const points = Array.from({ length: 41 }, (_, i): [number, number] => [
      3 * Math.cos((2 * Math.PI * i) / 40),
      3 * Math.sin((2 * Math.PI * i) / 40),
    ]);
    const series = [{ id: 'c', label: '', points, color: 'teal' as const }];
    for (const size of [SIZE, { W: 440, H: 210 }, { W: 200, H: 400 }]) {
      const d = plot({ xRange: [-4, 4], yRange: [-4, 4], equal: true, series });
      const b = boxOf(paths(drawPlot(d, size), 'c')[0]!);
      expect(b.x1 - b.x0).toBeCloseTo(b.y1 - b.y0, 6);
      expect(b.x1 - b.x0).toBeGreaterThan(80);
    }
    // without it the same data is stretched to the panel
    const b = boxOf(paths(drawPlot(plot({ xRange: [-4, 4], yRange: [-4, 4], series }), SIZE), 'c')[0]!);
    expect(b.x1 - b.x0).toBeGreaterThan(1.2 * (b.y1 - b.y0));
  });

  it('names places on the x axis with `xTicks`', () => {
    const d = plot({
      xTicks: [
        [0, 'Gamma'],
        [4, 'X'],
        [10, 'M'],
      ],
    });
    const t = texts(drawPlot(d, SIZE)).filter((q) => q.anchor === 'middle');
    expect(t.map((q) => q.s)).toEqual(['Gamma', 'X', 'M']);
    expect(t[1]!.x).toBeCloseTo(at(d, 4, 0)[0], 9);
    expect(texts(drawPlot(plot({ xTicks: [] }), SIZE)).filter((q) => q.anchor === 'middle')).toEqual([]);
  });

  it('draws bars from zero to their value, centred on their place', () => {
    const d = plot({
      yRange: [-2, 4],
      xRange: [0, 4],
      bars: [
        { id: 'up', x: 1, y: 3, color: 'rust' },
        { id: 'down', x: 3, y: -1, color: 'blue', label: 'c_2' },
        { id: 'none', x: 2, y: 0, color: 'blue' },
      ],
    });
    const out = drawPlot(d, SIZE);
    const up = boxOf(paths(out, 'up')[0]!);
    const down = boxOf(paths(out, 'down')[0]!);
    const [ux, uy] = at(d, 1, 3);
    const zero = at(d, 1, 0)[1];
    expect((up.x0 + up.x1) / 2).toBeCloseTo(ux, 9);
    expect(up.y0).toBeCloseTo(uy, 9);
    expect(up.y1).toBeCloseTo(zero, 9);
    expect(down.y0).toBeCloseTo(zero, 9);
    expect(down.y1).toBeCloseTo(at(d, 3, -1)[1], 9);
    expect((up.y1 - up.y0) / (down.y1 - down.y0)).toBeCloseTo(3, 6);
    expect(paths(out, 'none')).toEqual([]);
    expect(texts(out).find((q) => q.g === 'down')!.s).toBe('c_2');
  });

  it('draws markers as a dot, a vertical and a level line', () => {
    const d = plot();
    const out = drawPlot(
      {
        ...d,
        markers: [
          { id: 'v', x: 5, color: 'teal', label: 'r' },
          { id: 'h', h: 1, color: 'rust', label: 'E_F' },
          { id: 'p', x: 2, y: 3, color: 'blue' },
        ],
      },
      SIZE,
    );
    const [vx] = at(d, 5, 0);
    const v = paths(out, 'v')[0]!;
    expect([v.p[0], v.p[2]]).toEqual([vx, vx]);
    expect(Math.abs(v.p[1]! - v.p[3]!)).toBeCloseTo(at(d, 0, 0)[1] - at(d, 0, 4)[1], 9);
    const h = paths(out, 'h')[0]!;
    expect(h.p[1]).toBeCloseTo(at(d, 0, 1)[1], 9);
    expect(h.p[3]).toBe(h.p[1]);
    expect(circles(out, 'p')).toHaveLength(1);
    expect(
      texts(out)
        .filter((q) => q.g === 'v' || q.g === 'h')
        .map((q) => q.s),
    ).toEqual(['r', 'E_F']);
  });

  it('cuts a curve that leaves the range at the edge of the plot', () => {
    const d = plot({
      series: [
        {
          id: 's',
          label: '',
          color: 'teal',
          points: [
            [0, -50],
            [5, 2],
            [10, 900],
          ],
        },
      ],
    });
    const b = boxOf(paths(drawPlot(d, SIZE), 's')[0]!);
    expect(b.y0).toBeCloseTo(at(d, 0, 4)[1], 9);
    expect(b.y1).toBeCloseTo(at(d, 0, 0)[1], 9);
  });

  it('shades the area down to zero', () => {
    const d = plot({
      series: [
        {
          id: 's',
          label: '',
          color: 'teal',
          fill: true,
          points: [
            [2, 1],
            [6, 3],
          ],
        },
      ],
    });
    const [area, curve] = paths(drawPlot(d, SIZE), 's');
    expect(area!.closed).toBe(true);
    expect(area!.p.slice(0, 2)).toEqual(at(d, 2, 0));
    expect(area!.p.slice(-2)).toEqual(at(d, 6, 0));
    expect(area!.p.slice(2, -2)).toEqual(curve!.p);
  });

  it('keeps everything inside the panel, with legend, bars at the ends and labels at the edge', () => {
    const line = (id: string, label: string) => ({
      id,
      label,
      color: 'teal' as const,
      points: [
        [0, 0],
        [10, 9],
      ] as [number, number][],
    });
    for (const size of [SIZE, { W: 440, H: 210 }, { W: 600, H: 400 }])
      expectInside(
        drawPlot(
          plot({
            series: [
              line('a', 'exact exchange'),
              line('b', 'one Gaussian'),
              line('c', 'sum of all'),
              line('d', 'psi_1'),
            ],
            bars: [0, 5, 10].map((x) => ({ id: 'bar', x, y: 5, color: 'rust' as const, label: '5' })),
            markers: [
              { id: 'm', x: 10, y: 4, label: 'the last point', color: 'blue' },
              { id: 'm', x: 0, y: 0, label: 'first', color: 'blue' },
              { id: 'm', h: 0, label: 'zero', color: 'blue' },
              { id: 'm', h: 4, label: 'top', color: 'blue' },
            ],
          }),
          size,
        ),
        size,
      );
  });
});

describe('drawTable', () => {
  const table = (rows: number, o: Partial<TableData> = {}): TableData => ({
    columns: ['i', 'j', 'delta'],
    rows: Array.from({ length: rows }, (_, i) => ({ cells: [`${i}`, `${i + 1}`, `v${i}`], group: `g${i}` })),
    caption: 'a table for the tests',
    ...o,
  });
  const cell = (p: Prim[], s: string) => texts(p).find((q) => q.s === s)!;

  it('sets the entries in rows and columns', () => {
    const out = drawTable(table(3), SIZE);
    expect(cell(out, 'v0').x).toBe(cell(out, 'delta').x);
    expect(cell(out, 'v2').x).toBe(cell(out, 'v0').x);
    expect(cell(out, 'v1').y - cell(out, 'v0').y).toBeCloseTo(cell(out, 'v2').y - cell(out, 'v1').y, 9);
    expect(cell(out, 'v0').y).toBeGreaterThan(cell(out, 'delta').y);
    expect(cell(out, 'v1').g).toBe('g1');
  });

  it('lays the band under the hot row and only there', () => {
    const out = drawTable(table(4, { hot: 2 }), SIZE);
    const bands = out.filter((p): p is PathPrim => p.k === 'path' && !!p.fill);
    expect(bands).toHaveLength(1);
    const b = boxOf(bands[0]!);
    const inBand = texts(out).filter((q) => q.y - q.size * 0.35 > b.y0 && q.y - q.size * 0.35 < b.y1);
    expect(inBand.map((q) => q.s)).toEqual(['2', '3', 'v2']);
    for (const q of inBand) {
      expect(q.x).toBeGreaterThan(b.x0);
      expect(q.x).toBeLessThan(b.x1);
    }
    // the band lies under the text
    expect(out.indexOf(bands[0]!)).toBeLessThan(out.indexOf(inBand[0]!));
  });

  it('ignores a hot row that is not there', () => {
    for (const hot of [-1, 4, 99])
      expect(drawTable(table(4, { hot }), SIZE).filter((p) => p.k === 'path' && p.fill)).toEqual([]);
  });

  it('tints single cells around their own text', () => {
    const out = drawTable(table(4, { cells: [[1, 2]] }), SIZE);
    const [b] = out.filter((p): p is PathPrim => p.k === 'path' && !!p.fill).map(boxOf);
    const inside = texts(out).filter((q) => q.x > b!.x0 && q.x < b!.x1 && q.y > b!.y0 && q.y < b!.y1);
    expect(inside.map((q) => q.s)).toEqual(['v1']);
  });

  it('stays inside the panel from one row to eighteen', () => {
    for (const n of [1, 5, 9, 18]) expectInside(drawTable(table(n, { hot: 0 }), SIZE), SIZE);
  });
});

describe('drawMatrix', () => {
  const cells = [
    ['a', 'b', ''],
    ['d', 'e', 'f'],
  ];
  it('sets every entry in the middle of its cell, about the given middle', () => {
    const t = texts(drawMatrix({ x: 100, y: 50, cell: [30, 20], cells }));
    // columns at 70, 100, 130; rows at 40 and 60 (the baseline is a little lower)
    expect(t.map((q) => [q.s, q.x])).toEqual([
      ['a', 70],
      ['b', 100],
      ['d', 70],
      ['e', 100],
      ['f', 130],
    ]);
    for (const q of t) {
      const mid = 'ab'.includes(q.s) ? 40 : 60;
      expect(q.y).toBeGreaterThan(mid);
      expect(q.y).toBeLessThan(mid + q.size / 2);
    }
  });
  it('tints the cell it is asked to tint, with the group of its entry', () => {
    const out = drawMatrix({
      x: 100,
      y: 50,
      cell: [30, 20],
      cells,
      tint: (r, c) => (r === 1 && c === 2 ? { fill: 'orange' } : undefined),
      ink: (r, c) => (r === c ? { fill: 'crimson', g: 'diagonal' } : { g: `row-${r}` }),
    });
    const tint = out.filter((p): p is PathPrim => p.k === 'path' && p.fill === 'orange');
    expect(tint).toHaveLength(1);
    expect(boxOf(tint[0]!)).toEqual({ x0: 115, x1: 145, y0: 50, y1: 70 });
    expect(tint[0]!.g).toBe('row-1');
    expect(
      texts(out)
        .filter((q) => q.g === 'diagonal')
        .map((q) => [q.s, q.fill]),
    ).toEqual([
      ['a', 'crimson'],
      ['e', 'crimson'],
    ]);
  });
  it('puts brackets around the cells unless told not to', () => {
    const [l, r] = drawMatrix({ x: 100, y: 50, cell: [30, 20], cells: [['1']] })
      .filter((p): p is PathPrim => p.k === 'path')
      .map(boxOf);
    expect(l!.x0).toBeLessThan(85);
    expect(r!.x1).toBeGreaterThan(115);
    expect(l!.y0).toBeLessThan(40);
    expect(l!.y1).toBeGreaterThan(60);
    expect(drawMatrix({ x: 0, y: 0, cell: [9, 9], cells: [['1']], brackets: false })).toHaveLength(1);
  });
});

describe('arrow2 and rect', () => {
  it('an arrow ends with the tip of its head at the target', () => {
    const [shaft, head] = arrow2(10, 10, 10, 60, 'teal', 2, { g: 'a', dash: [3, 3] }) as PathPrim[];
    expect(shaft!.p.slice(0, 2)).toEqual([10, 10]);
    expect(head!.p.slice(2, 4)).toEqual([10, 60]);
    expect(head!.fill).toBe('teal');
    // the head is symmetric about the shaft, and only the shaft is dashed
    expect(head!.p[0]! + head!.p[4]!).toBeCloseTo(20, 9);
    expect(shaft!.dash).toEqual([3, 3]);
    expect(head!.dash).toBeUndefined();
  });
  it('an arrow without length is not drawn', () => {
    expect(arrow2(5, 5, 5, 5)).toEqual([]);
  });
  it('a rectangle has its four corners', () => {
    expect((rect(1, 2, 10, 20, {}) as PathPrim).p).toEqual([1, 2, 11, 2, 11, 22, 1, 22]);
  });
});
