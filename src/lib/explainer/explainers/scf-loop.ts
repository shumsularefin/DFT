// E16: the self-consistent field loop (M17.6, D-177). A density goes in, the potential is built from it, the orbital
// is solved in that potential, a new density comes out, and the next input is a mix of the two. The loop turns until the
// change is below the threshold; the log table and the convergence plot show every turn. The model is two electrons in
// one orbital on a line (soft-Coulomb atom, Hartree-Fock for a closed shell), the same loop a Kohn-Sham code runs with a
// V_xc in place of exchange.
// @source S-011 and S-012 (the self-consistent cycle), S-143 (soft-Coulomb model atom), S-048 (closed-shell Hartree-Fock
// for two electrons), S-031 (hartree to eV)
import { runScf, type ScfResult } from '../../physics/scf1d';
import { grown, smooth } from '../../figure/board';
import { arrow2, dot2, line, rect, slab, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { fmt } from '../../viewer3d/kit';
import type { Color, Params } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const TOL = 1e-6;
const XR = 6; // drawn half-width, bohr

const cache = new Map<number, ScfResult>();
/** The loop for a mixing parameter, run once to the threshold and kept. */
export function loop(alpha: number): ScfResult {
  const hit = cache.get(alpha);
  if (hit) return hit;
  const r = runScf({ alpha, tol: TOL });
  cache.set(alpha, r);
  return r;
}

/** The iteration shown for the step parameter, clamped to the iterations the loop took. */
export function iterationOf(p: Params) {
  const r = loop(Number(p.alpha));
  const i = Math.min(r.iterations.length, Math.max(1, Math.round(Number(p.it))));
  return { r, it: r.iterations[i - 1]!, i };
}

/** A small number as a label: 1.4e-1 becomes 1.4 x 10^-1. */
export const sci = (v: number) => {
  const [m, e] = v.toExponential(1).split('e') as [string, string];
  return `${m}×10^${Number(e)}`;
};

// The four stations of the loop, clockwise from the top left: middle of each frame.
const FW = 212;
const FH = 142;
const AT: [number, number][] = [
  [122, 85],
  [478, 85],
  [478, 315],
  [122, 315],
];

/** Where the token is after a fraction u of one turn. */
function track(u: number): [number, number] {
  const k = Math.min(3.9999, Math.max(0, (u % 1) * 4));
  const i = Math.floor(k);
  const a = AT[i]!;
  const b = AT[(i + 1) % 4]!;
  return [a[0] + (b[0] - a[0]) * (k - i), a[1] + (b[1] - a[1]) * (k - i)];
}

/** Drawn height of the two densities, pixels per electron per bohr. */
const DENSITY_PX = 96;
const CHANGE_ROOM = 40; // pixels the change may take up or down

/** How much taller than the densities the change is drawn: the largest of 1, 2, 5, 10, 20, ... that fits its place. */
export function magnification(it: { densityIn: ArrayLike<number>; densityOut: ArrayLike<number> }): number {
  let top = 0;
  for (let j = 0; j < it.densityIn.length; j++)
    top = Math.max(top, Math.abs(it.densityOut[j]! - it.densityIn[j]!));
  const most = CHANGE_ROOM / (top * DENSITY_PX);
  const e = 10 ** Math.floor(Math.log10(most));
  return Math.max(1, Math.round((most >= 5 * e ? 5 : most >= 2 * e ? 2 : 1) * e));
}

/** 20 as it is, 200000 as 2 x 10^5. */
const times = (v: number) => {
  const e = Math.floor(Math.log10(v) + 1e-9);
  return e < 3 ? String(v) : `${Math.round(v / 10 ** e)}×10^${e}`;
};

function draw(p: Params) {
  const { r, it, i } = iterationOf(p);
  const stage = Math.round(Number(p.stage));
  const st = smooth(p, 'stage');
  // the first turn is walked step by step, later turns run round without a stop
  const turn = st >= 3 ? smooth(p, 'it') % 1 : 0;
  const u = st < 1 ? st / 4 : st < 2 ? 0.25 + (st - 1) / 2 : st < 3 ? 0.75 + (st - 2) / 4 : turn;
  const show = [1, grown(st, 0), grown((st - 1) * 2, 0), grown((st - 1) * 2, 1)];
  const now =
    turn > 0 ? Math.floor(u * 4 + 0.5) % 4 : [0, 1, st < 1.75 ? 2 : 3, 0][Math.min(3, Math.ceil(st))]!;
  const names = ['Density in, $n_{in}$', 'Potential, $V_eff$', 'Orbital, $phi$', 'Density out, $n_{out}$'];
  const groups = ['n-in', 'v-eff', 'orbital', 'n-out'];
  const tones: Color[] = ['teal', 'rust', 'orange', 'teal'];
  const out: Prim[] = [];
  const body = (k: number, f: (j: number) => number, base: number, h: number) => {
    const pts: [number, number][] = [];
    for (let j = 0; j < r.x.length; j += 2)
      if (Math.abs(r.x[j]!) <= XR)
        pts.push([AT[k]![0] - 5 + (r.x[j]! / XR) * 88, AT[k]![1] + base - h * f(j)]);
    return { pts, base: AT[k]![1] + base };
  };

  // the road the loop runs on, with one arrow per step
  const road = (a: number, b: number, g: string) => {
    const [x0, y0] = AT[a]!;
    const [x1, y1] = AT[b]!;
    const across = y0 === y1;
    const s = across ? Math.sign(x1 - x0) : Math.sign(y1 - y0);
    const live = show[a]! > 0.5 && (b === 0 ? stage >= 3 || st > 2 : show[b]! > 0.02);
    const c: Color = b === 0 ? 'crimson' : 'ink';
    out.push(
      ...(across
        ? arrow2(x0 + (s * FW) / 2 + 6 * s, y0, x1 - (s * FW) / 2 - 6 * s, y1, c, 4, {
            g,
            op: live ? 1 : 0.18,
          })
        : arrow2(x0, y0 + (s * FH) / 2 + 6 * s, x1, y1 - (s * FH) / 2 - 6 * s, c, 4, {
            g,
            op: live ? 1 : 0.18,
          })),
    );
  };
  road(0, 1, 'flow');
  road(1, 2, 'flow');
  road(2, 3, 'flow');
  road(3, 0, 'mix');
  out.push(
    text('build', 300, 74, 14, { anchor: 'middle' }),
    text('solve', 492, 204, 14),
    text('square', 300, 338, 14, { anchor: 'middle' }),
    text(`mix, $alpha$ = ${fmt(Number(p.alpha), 1)}`, 108, 204, 14, {
      anchor: 'end',
      fill: 'crimson',
      g: 'mix',
    }),
  );

  AT.forEach(([x, y], k) => {
    const on = k === now;
    const x0 = x - FW / 2;
    const y0 = y - FH / 2;
    out.push(rect(x0, y0, FW, FH, { fill: 'paper', g: groups[k]! }));
    if (on) out.push(rect(x0, y0, FW, FH, { fill: tones[k]!, op: 0.13, g: groups[k]! }));
    out.push(
      rect(x0, y0, FW, FH, {
        stroke: on ? tones[k]! : 'muted',
        w: on ? 3 : 1,
        op: show[k]! > 0.02 || on ? 1 : 0.5,
        g: groups[k]!,
      }),
      text(names[k]!, x0 + 9, y0 + 19, 14, {
        fill: show[k]! > 0.02 ? tones[k]! : 'muted',
        g: groups[k]!,
      }),
    );
  });
  const din = body(0, (j) => it.densityIn[j]!, 58, DENSITY_PX);
  out.push(...slab(din.pts, din.base, 'teal', 'n-in'));
  if (show[1]! > 0.01) {
    const v = body(1, (j) => it.potential[j]! + 1.6, 58, 60);
    out.push(...slab(v.pts, v.base, 'rust', 'v-eff', { op: show[1]! }));
  }
  if (show[2]! > 0.01) {
    const f = body(2, (j) => Math.sqrt(it.densityOut[j]! / 2), 58, 110);
    out.push(...slab(f.pts, f.base, 'orange', 'orbital', { op: show[2]! }));
  }
  if (show[3]! > 0.01) {
    const o = body(3, (j) => it.densityOut[j]!, 58, DENSITY_PX);
    out.push(...slab(o.pts, o.base, 'teal', 'n-out', { op: show[3]! }));
  }

  // the comparison in the middle: the change, drawn taller by a stated factor so its shape can be seen
  if (show[3]! > 0.01) {
    const op = show[3]!;
    const mag = magnification(it);
    const done = it.residual < TOL;
    const mid = 202;
    const pts: number[] = [];
    for (let j = 0; j < r.x.length; j += 2)
      if (Math.abs(r.x[j]!) <= XR)
        pts.push(300 + (r.x[j]! / XR) * 74, mid - (it.densityOut[j]! - it.densityIn[j]!) * mag * DENSITY_PX);
    out.push(
      text('change $n_{out}$ − $n_{in}$', 300, 152, 14, {
        anchor: 'middle',
        fill: 'blue',
        op,
        g: 'change',
      }),
      {
        k: 'path',
        p: [226, mid, ...pts, 374, mid],
        closed: true,
        fill: 'blue',
        op: 0.75 * op,
        g: 'change',
      },
      line(226, mid, 374, mid, 'ink', 1.2, { op, g: 'change' }),
      text(mag > 1 ? `${times(mag)} times taller` : 'same scale', 300, 256, 12, {
        anchor: 'middle',
        fill: 'muted',
        op,
        g: 'change',
      }),
      text(sci(it.residual), 300, 276, 16, {
        anchor: 'middle',
        weight: 600,
        fill: done ? 'green' : 'blue',
        op,
        g: 'change',
      }),
    );
    if (done)
      out.push(
        text('converged', 300, 296, 14, { anchor: 'middle', weight: 600, fill: 'green', op, g: 'change' }),
      );
  }
  const [tx, ty] = track(u);
  if (st > 0.001 && (turn > 0 || st < 3)) out.push(dot2(tx, ty, 8, 'amber'));
  out.push(text(`turn ${i}`, 300, 26, 17, { anchor: 'middle', weight: 600 }));

  return {
    prims: out,
    describe:
      `Iteration ${i} of ${r.iterations.length} with mixing ${fmt(Number(p.alpha), 1)}. Four stations in a ring, read clockwise. ` +
      `Top left, the density that goes in` +
      (stage >= 1 ? '; top right, the potential built from it' : '') +
      (stage >= 2
        ? '; bottom right, the orbital solved in that potential; bottom left, its density. In the middle, their difference, drawn ' +
          `${magnification(it)} times taller than the densities`
        : '') +
      (stage >= 3 ? '; and an arrow that mixes the two densities and goes round again' : '') +
      `. The change between in and out is ${it.residual.toExponential(1)}; the loop stops below ${TOL.toExponential(0)}.`,
    readouts: [
      { label: 'iteration', value: `${i} of ${r.iterations.length}` },
      { label: 'energy', value: `${fmt(it.totalEnergy, 5)} hartree` },
      { label: 'change in $n$', value: sci(it.residual) },
    ],
  };
}

export const explainer: ExplainerDef = {
  id: 'scf-loop',
  title: 'The self-consistent field loop',
  summary: 'Density in, potential out, new density, mix, and round again until the density stops changing.',
  badge: 'toy-model',
  banner:
    'A model: two electrons in one orbital on a line, with exact exchange in place of an approximate V_xc. Atomic units.',
  sources: ['S-011', 'S-012', 'S-143', 'S-048', 'S-031'],
  params: [
    { kind: 'step', id: 'it', label: 'Iteration', min: 1, max: 30, value: 1, physics: true },
    {
      kind: 'step',
      id: 'stage',
      label: 'Step within the iteration',
      min: 0,
      max: 3,
      value: 0,
      physics: true,
    },
    {
      kind: 'select',
      id: 'alpha',
      label: 'Mixing alpha',
      options: [
        { value: '1', label: '1.0 (take the new density)' },
        { value: '0.5', label: '0.5' },
        { value: '0.3', label: '0.3' },
      ],
      value: '0.3',
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=nin}{n_{\text{in}}} \to \htmlData{term=veff}{V_{\text{eff}}[n]} \to \htmlData{term=phi}{\varphi} \to \htmlData{term=nout}{n_{\text{out}}}, \qquad \htmlData{term=mix}{n_{\text{next}} = (1-\alpha)\,n_{\text{in}} + \alpha\,n_{\text{out}}}`,
  terms: [
    {
      id: 'nin',
      color: 'teal',
      label: 'n in',
      meaning: 'The density this turn starts from.',
      groups: ['n-in'],
    },
    {
      id: 'veff',
      color: 'rust',
      label: 'V_eff',
      meaning: 'The potential built from that density: the nucleus plus the repulsion of the electrons.',
      groups: ['v-eff'],
    },
    {
      id: 'phi',
      color: 'orange',
      label: 'phi',
      meaning: 'The lowest orbital in that potential. Both electrons sit in it.',
      groups: ['orbital'],
    },
    {
      id: 'nout',
      color: 'teal',
      label: 'n out',
      meaning: 'The density of the orbital solved in that potential.',
      groups: ['n-out'],
    },
    {
      id: 'mix',
      color: 'crimson',
      label: 'mixing',
      meaning: 'The next input is part old, part new. A small alpha is safer and slower.',
      groups: ['mix', 'now'],
    },
  ],
  views: [],
  lead: 'ring',
  art: [{ id: 'ring', title: 'The loop', build: draw }],
  plots: [
    {
      id: 'conv',
      title: 'Convergence',
      build(p) {
        const { r, i, it } = iterationOf(p);
        const slow = loop(0.3);
        const curveOf = (q: ScfResult) =>
          q.iterations.map((v) => [v.iteration, Math.log10(v.residual)] as [number, number]);
        return {
          xLabel: 'turn',
          yLabel: 'log_10 change',
          xRange: [0, 31],
          yRange: [-7, 0],
          series: [
            ...(r === slow
              ? []
              : [
                  {
                    id: 'slow',
                    label: '$alpha$ = 0.3',
                    points: curveOf(slow),
                    color: 'muted' as const,
                    dashed: true,
                  },
                ]),
            {
              id: 'residual',
              label: `$alpha$ = ${fmt(Number(p.alpha), 1)}`,
              points: curveOf(r),
              color: 'blue',
            },
          ],
          markers: [
            { id: 'tol', h: Math.log10(TOL), label: 'stop below', color: 'green' },
            { id: 'now', x: i, y: Math.log10(it.residual), color: 'crimson' },
          ],
          describe:
            `The change in the density at each iteration, on a log scale, for mixing ${fmt(Number(p.alpha), 1)}: it falls ` +
            `steadily and crosses the threshold at iteration ${r.iterations.length}.`,
        };
      },
    },
  ],
  tables: [
    {
      id: 'log',
      title: 'Iteration log',
      build(p) {
        const { r, i } = iterationOf(p);
        const from = Math.max(1, i - 4);
        return {
          columns: ['turn', '$E$ (Ha)', '$Delta E$ (Ha)', 'change'],
          hot: i - from,
          rows: r.iterations.slice(from - 1, i).map((q, j, all) => {
            const prev = r.iterations[from - 2 + j];
            return {
              cells: [
                String(q.iteration),
                fmt(q.totalEnergy, 5),
                prev ? sci(q.totalEnergy - prev.totalEnergy) : '',
                sci(q.residual),
              ],
              group: j === all.length - 1 ? 'row-now' : 'rows',
            };
          }),
          caption: `The last ${i - from + 1} iterations up to ${i}, like the lines of an OSZICAR file.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'in',
      narration:
        'Start from a guess for the density: here, the electrons placed in the bare atom as if they did not repel.',
      to: { it: 1, stage: 0, alpha: '0.3' },
      ms: 0,
      hold: 3400,
      terms: ['nin'],
    },
    {
      id: 'veff',
      narration:
        'Build the potential from that density: the pull of the nucleus, softened by the repulsion of the electrons.',
      to: { stage: 1 },
      ms: 1500,
      hold: 3000,
      terms: ['veff'],
    },
    {
      id: 'out',
      narration:
        'Solve for the orbital in that potential and square it: a new density, a little wider than the guess.',
      to: { stage: 2 },
      ms: 2600,
      hold: 3200,
      terms: ['phi', 'nout'],
    },
    {
      id: 'mix',
      narration:
        'The two densities differ, so go round again. The next input is 70 percent old and 30 percent new.',
      to: { stage: 3 },
      ms: 1500,
      hold: 3000,
      terms: ['mix'],
    },
    {
      id: 'turn',
      narration:
        'Each turn the change shrinks. After 30 turns it is below one in a million and the density is self-consistent.',
      to: { it: 30 },
      ms: 13000,
      hold: 3000,
      terms: ['nin', 'veff', 'phi', 'nout', 'mix'],
    },
    {
      id: 'alpha',
      narration:
        'Start again from the same guess, but take all of the new density each time: alpha is now 1.',
      to: { alpha: '1', it: 1 },
      ms: 0,
      ease: 'cut',
      hold: 2600,
      terms: ['mix'],
    },
    {
      id: 'seven',
      narration:
        'This easy case converges in 7 turns. In harder systems such bold steps can make the density swing back and forth instead.',
      to: { it: 7 },
      ms: 6000,
      ease: 'linear',
      hold: 3600,
      terms: ['nin', 'veff', 'phi', 'nout', 'mix'],
    },
  ],
};
