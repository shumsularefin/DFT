// E15: the Kohn-Sham idea (M17.6, D-177). Two electrons that repel each other (drawn as a spring between them) are
// replaced by electrons that ignore each other but move in one shared landscape, V_eff. The landscape is stacked term by
// term: the pull of the nucleus, the Hartree repulsion of the whole density, and exchange, which for two electrons in
// one orbital is exactly minus half the Hartree term. The bars compare the terms at the centre. How the balls move is
// illustrative; the landscapes, the density and the bars are computed. Real Kohn-Sham DFT uses an
// approximate V_xc (exchange and correlation) in the last slot.
// @source S-012 (Kohn-Sham: non-interacting electrons in V_eff = V_ext + V_H + V_xc), S-048 (closed-shell exchange for
// two electrons cancels half of V_H), S-143 (soft-Coulomb model atom)
import { seconds, smooth } from '../../figure/board';
import { arrow2, line, rect, slab, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { fmt } from '../../viewer3d/kit';
import type { Params } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';
import { loop } from './scf-loop';

const XR = 5; // drawn half-width, bohr
const DX = 23; // pixels per bohr
const DV = 60; // pixels per hartree
const FLOOR = 242; // where the ground of the landscapes ends
const BOTTOM = -2.35; // hartree at that line
const BALL = 11;
const ON_AMBER = '#1f1e1b'; // amber is light on both pages, so words on it stay dark

/** The converged terms on the grid: V_ext, V_H, V_x = -V_H / 2 and their sum, plus the density. */
export function terms() {
  return (kept ??= compute());
}
let kept: ReturnType<typeof compute> | undefined;
function compute() {
  const r = loop(1);
  const last = r.iterations.at(-1)!;
  const vh = last.hartree;
  const vx = vh.map((v) => -0.5 * v);
  const veff = r.vext.map((v, i) => v + vh[i]! + vx[i]!);
  return { x: r.x, vext: r.vext, vh, vx, veff, n: r.density, potential: last.potential };
}

const centre = (f: ArrayLike<number>, x: ArrayLike<number>) => {
  let best = 0;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]!) < Math.abs(x[best]!)) best = i;
  return f[best]!;
};

/** Value of a grid function at x, straight between grid points. */
function at(f: ArrayLike<number>, x: ArrayLike<number>, q: number): number {
  const h = x[1]! - x[0]!;
  const k = Math.min(x.length - 2, Math.max(0, Math.floor((q - x[0]!) / h)));
  const u = (q - x[k]!) / h;
  return f[k]! * (1 - u) + f[k + 1]! * u;
}

function draw(p: Params) {
  const t = terms();
  const b = smooth(p, 'build');
  const wH = Math.min(1, Math.max(0, b - 1));
  const wX = Math.min(1, Math.max(0, b - 2));
  const on = Math.min(1, b * 1.4);
  const fill = Number(p.fill);
  const s = seconds(p);
  const total = t.vext.map((v, i) => v + wH * t.vh[i]! + wX * t.vx[i]!);
  const before = t.vext.map((v, i) => v + wH * t.vh[i]!);
  const Y = (v: number) => FLOOR - (v - BOTTOM) * DV;
  const top = (f: ArrayLike<number>, x0: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i < t.x.length; i++)
      if (Math.abs(t.x[i]!) <= XR + 1e-9) pts.push([x0 + t.x[i]! * DX, Y(f[i]!)]);
    return pts;
  };
  const out: Prim[] = [];
  const frame = (x: number, y: number, w: number, h: number, name: string, op = 1) =>
    out.push(
      rect(x, y, w, h, { stroke: 'muted', w: 1, op }),
      text(name, x + 10, y + 20, 15, { op, weight: 600 }),
    );
  const ball = (x: number, y: number, op: number, g: string) =>
    out.push({ k: 'circle', x, y, r: BALL, fill: 'teal', stroke: 'ink', w: 1.1, ball: true, op, g });

  // left: the real pair. Each electron rolls in the well of the nucleus and pushes the other one ahead of it.
  const L = 146;
  frame(14, 12, 270, 242, 'Real electrons');
  out.push(...slab(top(t.vext, L), FLOOR, 'amber', 'v-ext'));
  const sway = 0.65 * Math.sin(1.5 * s);
  const [xa, xb] = [-1.75 + sway, 1.75 + sway];
  const spot = (x0: number, f: ArrayLike<number>, q: number): [number, number] => [
    x0 + q * DX,
    Y(at(f, t.x, q)) - BALL - 3,
  ];
  const [pa, pb] = [spot(L, t.vext, xa), spot(L, t.vext, xb)];
  const zig: number[] = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    const inner = i > 0 && i < 12;
    zig.push(
      pa[0] + BALL + u * (pb[0] - pa[0] - 2 * BALL),
      pa[1] + u * (pb[1] - pa[1]) + (inner ? (i % 2 ? 6 : -6) : 0),
    );
  }
  out.push(
    { k: 'path', p: zig, stroke: 'blue', w: 3, g: 'pair' },
    ...arrow2(pa[0] - BALL, pa[1], pa[0] - BALL - 30, pa[1] - 8, 'blue', 3.6, { g: 'pair' }),
    ...arrow2(pb[0] + BALL, pb[1], pb[0] + BALL + 30, pb[1] - 8, 'blue', 3.6, { g: 'pair' }),
  );
  ball(...pa, 1, 'pair');
  ball(...pb, 1, 'pair');
  out.push(
    text('they push each other', L, 46, 13, { anchor: 'middle', fill: 'blue', g: 'pair' }),
    text('(motion illustrative)', L, 62, 12, { anchor: 'middle', fill: 'muted' }),
    text('$V_ext$', L, FLOOR - 6, 15, { anchor: 'middle', fill: ON_AMBER, g: 'v-ext' }),
  );

  // right: independent electrons in the shared landscape, one layer per term
  const R = 442;
  frame(310, 12, 276, 242, 'Kohn-Sham electrons', 0.35 + 0.65 * on);
  if (on > 0.01) {
    const all = top(total, R);
    out.push(...slab(all, FLOOR, wH > 0 ? 'blue' : 'amber', wH > 0 ? 'v-h' : 'v-ext', { op: on }));
    const e = top(t.vext, R);
    if (wH > 0)
      out.push({
        k: 'path',
        p: [e[0]![0], FLOOR, ...e.flat(), e[e.length - 1]![0], FLOOR],
        closed: true,
        fill: 'amber',
        stroke: 'ink',
        w: 1.2,
        g: 'v-ext',
      });
    if (wX > 0) {
      const was = top(before, R);
      out.push(
        {
          k: 'path',
          p: [...was.flat(), ...[...all].reverse().flat()],
          closed: true,
          fill: 'green',
          op: 0.45,
          g: 'v-x',
        },
        { k: 'path', p: was.flat(), stroke: 'green', w: 2, dash: [5, 4], g: 'v-x' },
      );
    }
    out.push({ k: 'path', p: all.flat(), stroke: 'rust', w: 4, op: on, g: 'v-eff' });
    const q1 = 1.5 * Math.sin(1.25 * s);
    const q2 = 1.5 * Math.sin(0.85 * s + 2.2);
    ball(...spot(R, total, q1), on, 'free');
    ball(...spot(R, total, q2), on, 'free');
    out.push(
      text('they do not feel each other', R, 46, 13, { anchor: 'middle', fill: 'rust', op: on, g: 'free' }),
      text('(motion illustrative)', R, 62, 12, { anchor: 'middle', fill: 'muted', op: on }),
      text('$V_ext$', R, FLOOR - 6, 15, { anchor: 'middle', fill: ON_AMBER, op: on, g: 'v-ext' }),
      text('$V_eff$', R - 86, Y(at(total, t.x, -3.7)) - 14, 15, {
        anchor: 'middle',
        fill: 'rust',
        halo: true,
        op: on,
        g: 'v-eff',
      }),
    );
    if (wH > 0.5) out.push(text('$V_H$', R, 192, 15, { anchor: 'middle', fill: 'paper', op: wH, g: 'v-h' }));
    if (wX > 0.5)
      out.push(
        text('$V_x$', R + 90, Y(at(before, t.x, 3.9)) - 14, 15, {
          anchor: 'middle',
          fill: 'green',
          op: wX,
          g: 'v-x',
        }),
      );
  }

  // below: the one thing the two pictures share
  frame(160, 272, 280, 118, 'One density $n(x)$');
  const link = 0.25 + 0.75 * fill;
  out.push(
    ...arrow2(86, 260, 152, 322, 'teal', 4, { g: 'density', op: link, dash: [7, 6] }),
    ...arrow2(514, 260, 448, 322, 'teal', 4, { g: 'density', op: link }),
  );
  const pts: [number, number][] = [];
  for (let i = 0; i < t.x.length; i++)
    if (Math.abs(t.x[i]!) <= XR + 1e-9) pts.push([295 + t.x[i]! * DX, 382 - 88 * t.n[i]!]);
  out.push(...slab(pts, 382, 'teal', 'density', { op: fill }));
  if (fill < 1) out.push(text('?', 300, 354, 44, { anchor: 'middle', fill: 'muted', op: 1 - fill }));
  out.push(
    text('same density', 78, 340, 13, { anchor: 'middle', op: fill }),
    text('if $V_{xc}$ is exact', 78, 357, 13, { anchor: 'middle', op: fill }),
    text('fill the lowest', 522, 340, 13, { anchor: 'middle', op: fill }),
    text('orbital twice', 522, 357, 13, { anchor: 'middle', op: fill }),
    line(160, 390, 440, 390, 'muted', 1),
  );

  const shown = b >= 1;
  return {
    prims: out,
    describe:
      'Left, two real electrons in the well of a nucleus, joined by a spring that stands for their repulsion: each one feels where the other is. ' +
      (b <= 0
        ? 'The right side is still empty.'
        : `Right, two Kohn-Sham electrons that pass through each other. Each moves on its own in one shared landscape, built from the nucleus` +
          (b >= 3 ? ', the Hartree repulsion and exchange' : b > 1 ? ' and the Hartree repulsion' : '') +
          `. At the centre the landscape is ${fmt(centre(total, t.x), 3)} hartree deep.`) +
      (fill > 0
        ? ' Below, the density of two electrons in the lowest orbital of that landscape.'
        : ' Below, the density is still to be found.') +
      ' The motion of the balls is illustrative.',
    readouts: [
      { label: 'V_ext at 0', value: `${fmt(centre(t.vext, t.x), 3)} Ha` },
      { label: 'V_H at 0', value: shown ? `${fmt(wH * centre(t.vh, t.x), 3)} Ha` : 'not yet' },
      { label: 'V_eff at 0', value: shown ? `${fmt(centre(total, t.x), 3)} Ha` : 'not yet' },
    ],
  };
}

export const explainer: ExplainerDef = {
  id: 'kohn-sham-idea',
  title: 'The Kohn-Sham idea',
  summary:
    'Replace electrons that push each other around by electrons that move on their own in one shared landscape, built term by term.',
  badge: 'toy-model',
  banner:
    'A model: two electrons on a line around a soft nucleus. Exchange here is exact for two electrons; real DFT uses an approximate V_xc. Atomic units.',
  sources: ['S-012', 'S-048', 'S-143'],
  params: [
    {
      kind: 'slider',
      id: 'build',
      label: 'Terms in the landscape',
      min: 0,
      max: 3,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'fill',
      label: 'Fill with the electrons',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=veff}{V_{\text{eff}}} = \htmlData{term=vext}{V_{\text{ext}}} + \htmlData{term=vh}{V_{\text{H}}} + \htmlData{term=vxc}{V_{\text{xc}}}`,
  terms: [
    {
      id: 'veff',
      color: 'rust',
      label: 'V_eff',
      meaning: 'The one landscape every electron moves in.',
      groups: ['v-eff', 'eff-bar', 'free', 'density'],
    },
    {
      id: 'vext',
      color: 'amber',
      label: 'V_ext',
      meaning: 'The pull of the nucleus.',
      groups: ['v-ext', 'ext-bar'],
    },
    {
      id: 'vh',
      color: 'blue',
      label: 'V_H',
      meaning: 'The repulsion from the whole cloud of electrons, as if it were a smooth charge.',
      groups: ['v-h', 'h-bar', 'pair'],
    },
    {
      id: 'vxc',
      color: 'green',
      label: 'V_xc',
      meaning:
        'The correction for how electrons avoid each other. Here it is exact exchange, minus half of V_H.',
      groups: ['v-x', 'x-bar'],
    },
  ],
  views: [],
  lead: 'swap',
  art: [{ id: 'swap', title: 'From a repelling pair to one landscape', build: draw }],
  plots: [
    {
      id: 'bars',
      title: 'Terms at the centre',
      build(p) {
        const t = terms();
        const b = smooth(p, 'build');
        const wH = Math.min(1, Math.max(0, b - 1));
        const wX = Math.min(1, Math.max(0, b - 2));
        const e = centre(t.vext, t.x);
        const h = wH * centre(t.vh, t.x);
        const x = wX * centre(t.vx, t.x);
        return {
          xLabel: '',
          yLabel: '$V$ at $x$ = 0 (Ha)',
          xTicks: [],
          xRange: [0, 5],
          yRange: [-2.2, 1.9],
          series: [],
          bars: [
            { id: 'ext-bar', x: 1, y: e, color: 'amber', label: 'V_ext' },
            { id: 'h-bar', x: 2, y: h, color: 'blue', label: 'V_H' },
            { id: 'x-bar', x: 3, y: x, color: 'green', label: 'V_x' },
            { id: 'eff-bar', x: 4, y: b > 0 ? e + h + x : 0, color: 'rust', label: 'V_eff' },
          ],
          describe:
            `At the centre: V_ext ${fmt(e, 3)}, V_H ${fmt(h, 3)}, V_x ${fmt(x, 3)} hartree, ` +
            (b > 0 ? `adding up to V_eff ${fmt(e + h + x, 3)}.` : 'before any landscape is built.'),
        };
      },
    },
  ],
  beats: [
    {
      id: 'pair',
      narration:
        'Two electrons in an atom repel each other, drawn here as a spring: each one feels exactly where the other is. That coupling is what makes the many-electron problem hard.',
      to: { build: 0, fill: 0 },
      ms: 0,
      hold: 5000,
      terms: ['vext', 'vh'],
    },
    {
      id: 'cut',
      narration:
        'Kohn and Sham cut the spring. Each electron now moves on its own, in a landscape that starts as the pull of the nucleus.',
      to: { build: 1 },
      ms: 2000,
      hold: 4200,
      terms: ['veff', 'vext'],
    },
    {
      id: 'hartree',
      narration:
        'Add the Hartree term: the push from the whole electron cloud. It lifts the centre of the well from -2.000 to -0.381 hartree.',
      to: { build: 2 },
      ms: 2800,
      hold: 3200,
      terms: ['vh', 'veff'],
    },
    {
      id: 'xc',
      narration:
        'Add exchange and correlation. For this pair, exchange is exactly minus half the Hartree term, so the landscape sinks again and settles at -1.190 hartree.',
      to: { build: 3 },
      ms: 2800,
      hold: 3200,
      terms: ['vxc', 'veff'],
    },
    {
      id: 'fill',
      narration:
        'Put both electrons in the lowest orbital of this one landscape. In this model that density is the answer; with the exact V_xc it would be the exact density of the real pair.',
      to: { fill: 1 },
      ms: 1800,
      hold: 4800,
      terms: ['veff'],
    },
  ],
};
