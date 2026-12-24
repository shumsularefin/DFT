// E17: the Hamiltonian as a grid of numbers (M17.6, D-177). In a plane-wave basis the Hamiltonian is a square table with
// one row and one column per plane wave G inside the cutoff. The kinetic energy (hbar^2/2m)|k+G|^2 sits on the
// diagonal; the potential couples G to G' through its Fourier component V(G - G'), off the diagonal. Diagonalising the
// table gives the energy levels. The crystal is a 1D toy (a Kronig-Penney row of barriers); raising ENCUT adds rows.
// @source S-049 (Martin: the plane-wave Hamiltonian H_GG' = (hbar^2/2m)|k+G|^2 delta_GG' + V(G - G')), S-050 (Kittel:
// Kronig-Penney model), S-031 (hbar^2 / 2m in eV Angstrom^2)
import { HBAR2_OVER_2M_EV_A2 } from '../../physics/constants';
import { basisIndices, fourier, jacobiEigenvalues, type Potential1D } from '../../physics/kp1d';
import { grown, seconds, smooth } from '../../figure/board';
import { line, rect, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { fmt } from '../../viewer3d/kit';
import type { Params } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const A = 3; // period, Angstrom
export const POT: Potential1D = { kind: 'kronig-penney', v0: 12, width: 1 };
const LEVELS = 3;
const POT_WIDTH = 1; // the barrier width of POT, Angstrom
const G1 = (2 * Math.PI) / A;

export interface Hamiltonian {
  js: number[];
  n: number;
  /** Row-major n x n, eV. */
  H: Float64Array;
  /** Kinetic part only (diagonal). */
  T: number[];
}

/** The plane-wave Hamiltonian at k = 0 for a cutoff, with the potential at full strength, a part of it, or none. */
export function hamiltonian(encut: number, withV: boolean | number = true): Hamiltonian {
  const strength = Number(withV);
  const js = basisIndices(A, 0, encut);
  const n = js.length;
  const g1 = (2 * Math.PI) / A;
  const H = new Float64Array(n * n);
  const T = js.map((j) => HBAR2_OVER_2M_EV_A2 * (j * g1) ** 2);
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      H[r * n + c] = (r === c ? T[r]! : 0) + strength * fourier(POT, A, js[r]! - js[c]!);
  return { js, n, H, T };
}

export const levels = (h: Hamiltonian): number[] => jacobiEigenvalues(h.H, h.n);

/** The table is a square of this side and corner, in panel pixels. */
const SIDE = 296;
const LEFT = 62;
const TOP = 74;

/** How far plane wave j has come in: its row and column open up just after the cutoff passes its kinetic energy. */
const opened = (encut: number, j: number) =>
  j === 0 ? 1 : grown((Math.sqrt(encut / HBAR2_OVER_2M_EV_A2) / G1 - Math.abs(j)) * 5, 0);

/**
 * The window drawn beside the table, two periods from x = -a/2: position u runs from 0 to 1. The barriers are centred on
 * x = 0 and x = a, as in the Fourier components V(G - G') of the table, so they sit on the crests of cos(G x).
 */
const xAt = (u: number) => (2 * u - 0.5) * A;
export const waveAt = (j: number, u: number) => Math.cos(j * G1 * xAt(u));
export const barrierAt = (u: number) => {
  const x = xAt(u);
  return Math.abs(x - A * Math.round(x / A)) <= POT_WIDTH / 2 ? POT.v0 : 0;
};

function draw(p: Params) {
  const encut = Number(p.encut);
  const fill = Number(p.fill);
  const f = smooth(p, 'fill');
  const h = hamiltonian(encut);
  const n = h.n;
  const w = h.js.map((j) => opened(encut, j));
  const unit = SIDE / w.reduce((a, b) => a + b, 0);
  const edge = [0];
  for (const v of w) edge.push(edge[edge.length - 1]! + v * unit);
  const nPairs = n * n - n;

  // the entries arrive one at a time; the frame sits on the newest, and walks over the table while a step is held
  let k = 0;
  const done: { r: number; c: number; on: number }[] = [];
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      done.push({ r, c, on: r === c ? grown(f * n, r) : grown((f - 1) * nPairs, k++) });
  const moving = (f > 0 && f < 1) || (f > 1 && f < 2);
  const ready = done.filter((q) => (f > 0 && f <= 1 ? q.r === q.c : true) && (!moving || q.on > 0));
  const hot = moving ? ready.reduce((a, b) => (b.on < 1 || a.on === 1 ? b : a)) : undefined;
  const last = ready.filter((q) => q.on < 1).pop() ?? ready[ready.length - 1]!;
  const act = hot ? last : ready[Math.floor(seconds(p) / 1.5) % ready.length]!;

  const out: Prim[] = [];
  const size = Math.min(20, unit * 0.37);
  const peak = Math.sqrt(h.T[0]!);
  for (const { r, c, on } of done) {
    const x = LEFT + edge[c]!;
    const y = TOP + edge[r]!;
    const cw = edge[c + 1]! - edge[c]!;
    const ch = edge[r + 1]! - edge[r]!;
    const diag = r === c;
    const g = diag ? 'diag' : 'offdiag';
    const v = diag ? (f > 1 ? h.H[r * n + c]! : h.T[r]!) : h.H[r * n + c]!;
    const strength = diag
      ? 0.25 + 0.6 * (Math.sqrt(h.T[r]!) / peak)
      : 0.12 + 0.17 * Math.min(4.5, Math.abs(v));
    out.push(rect(x, y, cw, ch, { fill: diag ? 'purple' : 'amber', op: strength * on, g }));
    out.push(rect(x, y, cw, ch, { stroke: 'muted', w: 0.8, g: 'grid' }));
    if (on > 0.05 && cw > 14 && ch > 14)
      out.push(
        text(
          fmt(v, n <= 3 ? 2 : n >= 7 && Math.abs(v) >= 10 ? 0 : 1),
          x + cw / 2,
          y + ch / 2 + size * 0.35,
          size,
          {
            anchor: 'middle',
            weight: diag ? 600 : 400,
            ...(diag && strength > 0.6 ? { fill: 'paper' as const } : {}),
            op: on,
            g,
          },
        ),
      );
  }
  // the names of the rows and columns, and the cutoff that sets their number
  h.js.forEach((j, i) => {
    const m = (edge[i]! + edge[i + 1]!) / 2;
    const name = fmt(j, 0).replace('-', '−');
    out.push(
      text(name, LEFT + m, TOP - 10, 14, { anchor: 'middle', weight: act.c === i ? 600 : 400, op: w[i]! }),
      text(name, LEFT - 12, TOP + m + 5, 14, { anchor: 'end', weight: act.r === i ? 600 : 400, op: w[i]! }),
    );
  });
  out.push(
    text("column $G'$ (in 2 $pi$/$a$)", LEFT + SIDE / 2, TOP - 32, 15, { anchor: 'middle' }),
    text('row', 20, TOP + SIDE / 2 - 8, 15, { anchor: 'middle' }),
    text('$G$', 20, TOP + SIDE / 2 + 10, 15, { anchor: 'middle' }),
    rect(LEFT, TOP, SIDE, SIDE, { stroke: 'crimson', w: 3, g: 'cutoff' }),
    text(`$E_cut$ = ${fmt(encut, 0)} eV: ${n} plane waves`, LEFT + SIDE / 2, TOP + SIDE + 20, 15, {
      anchor: 'middle',
      fill: 'crimson',
      g: 'cutoff',
    }),
  );
  const ax = LEFT + edge[act.c]!;
  const ay = TOP + edge[act.r]!;
  const aw = edge[act.c + 1]! - edge[act.c]!;
  const ah = edge[act.r + 1]! - edge[act.r]!;
  out.push(rect(ax, ay, aw, ah, { stroke: 'ink', w: 3.4 }));

  // beside the table: how the framed entry is made, one row wave, the barriers, one column wave
  const X0 = 392;
  const PW = 194;
  const wave = (j: number, y: number, name: string) => {
    const pts: number[] = [];
    for (let i = 0; i <= 96; i++) {
      const u = i / 96;
      pts.push(X0 + u * PW, y - 17 * waveAt(j, u));
    }
    out.push(
      { k: 'path', p: [X0, y, ...pts, X0 + PW, y], closed: true, fill: 'orange', op: 0.35, g: 'waves' },
      { k: 'path', p: pts, stroke: 'orange', w: 2.6, g: 'waves' },
      line(X0, y, X0 + PW, y, 'ink', 0.9, { g: 'waves' }),
      text(`${name} = ${fmt(j, 0).replace('-', '−')}`, X0, y - 25, 14, { g: 'waves' }),
    );
  };
  const [jr, jc] = [h.js[act.r]!, h.js[act.c]!];
  wave(jr, 92, 'row wave, $G$');
  wave(jc, 250, "column wave, $G'$");
  const by = 184;
  for (const q of [0, 1]) {
    const x = X0 + (PW / 2) * (q + 0.5) - (PW / 12) * POT_WIDTH;
    out.push(
      rect(x, by - 34, (PW / 6) * POT_WIDTH, 34, { fill: 'amber', stroke: 'ink', w: 1.1, g: 'offdiag' }),
    );
  }
  out.push(
    line(X0, by, X0 + PW, by, 'ink', 1.4, { g: 'offdiag' }),
    text('barriers, $V(x)$', X0, by - 41, 14, { g: 'offdiag' }),
  );
  const isDiag = act.r === act.c;
  const T = isDiag ? h.T[act.r]! : 0;
  const V = h.H[act.r * n + act.c]! - T;
  const row = (
    y: number,
    name: string,
    v: string,
    tone: 'purple' | 'amber' | 'ink',
    g: string,
    op: number,
  ) => {
    out.push(
      rect(X0, y, PW, 25, { fill: tone === 'ink' ? 'paper' : tone, op: 0.28 * op, g }),
      text(name, X0 + 7, y + 17.5, 14, { op, g }),
      text(v, X0 + PW - 7, y + 17.5, 14, { anchor: 'end', weight: 600, op, g }),
    );
  };
  row(290, 'kinetic', isDiag ? `${fmt(T)} eV` : '0', 'purple', 'diag', f > 0 ? 1 : 0.35);
  row(318, `$V$(${fmt(jr - jc, 0).replace('-', '−')})`, `${fmt(V)} eV`, 'amber', 'offdiag', f > 1 ? 1 : 0.35);
  out.push(line(X0, 348, X0 + PW, 348, 'ink', 1.4));
  row(350, "$H_{GG'}$", f > 1 ? `${fmt(T + V)} eV` : f > 0 ? `${fmt(T)} eV` : 'empty', 'ink', 'grid', 1);

  const E = levels(h);
  return {
    prims: out,
    describe:
      `The Hamiltonian for ENCUT ${fmt(encut, 0)} eV: a ${n} by ${n} table, one row and one column per plane wave. ` +
      (fill >= 1
        ? 'The purple diagonal holds the kinetic energy of each plane wave, deeper purple where it is larger. '
        : 'It is still empty. ') +
      (fill >= 2 ? 'The amber cells off the diagonal are the potential coupling two plane waves. ' : '') +
      (fill >= 3 ? `Diagonalising gives the levels; the lowest is ${fmt(E[0]!)} eV. ` : '') +
      'A frame walks over the cells; beside the table are the two waves and the barriers that make the framed entry.',
    readouts: [
      { label: 'plane waves', value: String(n) },
      { label: 'matrix entries', value: String(n * n) },
      { label: 'lowest level', value: fill >= 3 ? `${fmt(E[0]!)} eV` : 'not yet' },
    ],
  };
}

/** Levels as solid bars: without the potential, and with the part of it switched on so far. */
function drawLevels(p: Params, { H }: { W: number; H: number }) {
  const encut = Number(p.encut);
  const on = Math.min(1, Math.max(0, smooth(p, 'fill') - 2));
  const free = levels(hamiltonian(encut, 0)).slice(0, LEVELS);
  const E = levels(hamiltonian(encut, on)).slice(0, LEVELS);
  const k = H / 200;
  const Y = (e: number) => (178 - e * 5.6) * k;
  const out: Prim[] = [
    text('$E$ (eV)', 10, 18, 13),
    text('no potential', 88, 18, 13, { anchor: 'middle' }),
    text('with potential', 206, 18, 13, { anchor: 'middle', fill: 'purple', op: 0.4 + 0.6 * on }),
  ];
  free.forEach((e, i) => {
    out.push(rect(50, Y(e) - 4, 76, 8, { fill: 'muted', stroke: 'ink', w: 1, g: 'free' }));
    if (i !== 2) out.push(text(fmt(e, 1), 44, Y(e) + 4, 13, { anchor: 'end', g: 'free' }));
    if (on > 0)
      out.push(line(126, Y(e), 168, Y(E[i]!), 'purple', 1.4, { dash: [4, 3], op: on, g: 'levels' }));
  });
  if (on > 0)
    E.forEach((e) =>
      out.push(
        rect(168, Y(e) - 4, 76, 8, {
          fill: 'purple',
          stroke: 'ink',
          w: 1,
          op: Math.min(1, on * 4),
          g: 'levels',
        }),
        text(fmt(e, on < 1 ? 1 : 2), 250, Y(e) + 4, 13, { fill: 'purple', op: on, g: 'levels' }),
      ),
    );
  return {
    prims: out,
    describe:
      `The lowest ${LEVELS} levels at k = 0 without the potential: ${free.map((e) => fmt(e, 1)).join(', ')} eV.` +
      (on >= 1 ? ` With it, from the diagonalised table: ${E.map((e) => fmt(e, 2)).join(', ')} eV.` : ''),
  };
}

const lowest = new Map<number, number>();
/** The lowest level for a cutoff; it only changes when a plane wave comes in, so one value per table size is kept. */
export function lowestAt(encut: number): number {
  const n = basisIndices(A, 0, encut).length;
  let e = lowest.get(n);
  if (e === undefined) lowest.set(n, (e = levels(hamiltonian(encut))[0]!));
  return e;
}

export const explainer: ExplainerDef = {
  id: 'hamiltonian-grid',
  title: 'The Hamiltonian as a grid',
  summary:
    'In plane waves the Hamiltonian is a square table: kinetic energy on the diagonal, the potential off it. Diagonalising it gives the levels.',
  badge: 'toy-model',
  banner: 'A model: one electron in a 1D row of barriers 12 eV high, 3 Å apart, at k = 0.',
  sources: ['S-049', 'S-050', 'S-031'],
  params: [
    { kind: 'step', id: 'fill', label: 'Fill the table', min: 0, max: 3, value: 0, physics: true },
    {
      kind: 'slider',
      id: 'encut',
      label: 'ENCUT',
      min: 50,
      max: 400,
      step: 10,
      value: 50,
      unit: 'eV',
      digits: 0,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=h}{H_{\mathbf{G}\mathbf{G}'}} = \htmlData{term=t}{\frac{\hbar^2}{2m}|\mathbf{k}+\mathbf{G}|^2\,\delta_{\mathbf{G}\mathbf{G}'}} + \htmlData{term=v}{V(\mathbf{G}-\mathbf{G}')}`,
  terms: [
    {
      id: 'h',
      color: 'crimson',
      label: "H_GG'",
      meaning: "One entry of the table: row G, column G'.",
      groups: ['grid', 'cutoff', 'levels'],
    },
    {
      id: 't',
      color: 'purple',
      label: 'kinetic term',
      meaning: "The kinetic energy of plane wave G. Only on the diagonal, where G = G'.",
      groups: ['diag', 'free'],
    },
    {
      id: 'v',
      color: 'amber',
      label: "V(G - G')",
      meaning: "A Fourier component of the potential: it mixes plane waves G and G'.",
      groups: ['offdiag', 'waves'],
    },
  ],
  views: [],
  lead: 'table',
  art: [
    { id: 'table', title: 'The Hamiltonian table', build: draw },
    { id: 'levels', title: 'Energy levels', build: drawLevels },
  ],
  plots: [
    {
      id: 'conv',
      title: 'Lowest level against ENCUT',
      build(p) {
        const encut = Number(p.encut);
        const now = lowestAt(encut);
        return {
          xLabel: 'ENCUT (eV)',
          yLabel: '$E_1$ (eV)',
          xRange: [0, 420],
          yRange: [2.6, 4.2],
          series: [
            {
              id: 'levels',
              label: '',
              points: Array.from({ length: 101 }, (_, i): [number, number] => {
                const e = 4 + 4.1 * i;
                return [e, lowestAt(e)];
              }),
              color: 'purple',
            },
          ],
          markers: [
            { id: 'cutoff', x: encut, color: 'crimson' },
            { id: 'cutoff', x: encut, y: now, label: `${fmt(now)} eV`, color: 'crimson' },
          ],
          describe:
            `The lowest level against ENCUT: it falls in steps, each time a pair of plane waves comes in, and flattens. ` +
            `At ${fmt(encut, 0)} eV it is ${fmt(now)} eV.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'grid',
      narration:
        'With ENCUT 50 eV, 3 plane waves fit inside the cutoff. The Hamiltonian is a 3 by 3 table, one row and one column for each.',
      to: { fill: 0, encut: 50 },
      ms: 0,
      hold: 4500,
      terms: ['h'],
    },
    {
      id: 'kinetic',
      narration:
        'The kinetic energy goes on the diagonal only. It grows as |G| squared, so the outer plane waves cost much more.',
      to: { fill: 1 },
      ms: 2400,
      ease: 'linear',
      hold: 4500,
      terms: ['t'],
    },
    {
      id: 'potential',
      narration:
        "The potential fills the rest: each entry off the diagonal is one Fourier component V(G - G'), coupling two plane waves.",
      to: { fill: 2 },
      ms: 4200,
      ease: 'linear',
      hold: 5000,
      terms: ['v'],
    },
    {
      id: 'diagonalise',
      narration:
        'Diagonalising the table gives the levels. The lowest rises from 0 eV without the barriers to 2.88 eV with them.',
      to: { fill: 3 },
      ms: 3000,
      hold: 3600,
      terms: ['h'],
    },
    {
      id: 'encut',
      narration:
        'Raise ENCUT to 400 eV: 9 plane waves and an 81-entry table. The lowest level only moves from 2.88 to 2.84 eV: it is nearly converged.',
      to: { encut: 400 },
      ms: 6000,
      ease: 'linear',
      hold: 5000,
      terms: ['h', 't'],
    },
  ],
};
