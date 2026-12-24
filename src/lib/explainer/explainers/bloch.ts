// E21: Bloch's theorem (M17.5, D-177). In a crystal an electron's wave is a plane wave e^{ikx} (a helix along x) times a
// function u(x) with the period a of the lattice. The product is not periodic itself, but moving one cell along
// multiplies it by the same phase e^{ika}: the shape repeats, only the arrow turns. The u(x) drawn is an illustrative
// periodic shape; the identity psi(x + a) = e^{ika} psi(x) is exact for any periodic u.
// @source S-050 (Kittel: Bloch functions psi_k = e^{ikx} u_k(x), u_k periodic), S-036 (Ashcroft and Mermin: Bloch's
// theorem, psi(r + R) = e^{ik.R} psi(r))
import { grown, seconds, smooth } from '../../figure/board';
import { arrow2, dot2, line, rect, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { curtain, quad } from '../../figure/shapes3d';
import { arrows, atoms, curve, fmt, labels, lines } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn } from '../plot';
import type { ExplainerDef } from '../types';

export const A = 3; // lattice period, drawn units (Angstrom)
const CELLS = 4;
const L = A * CELLS;
const TAU = 2 * Math.PI;
/** Cells run from half a period left of the first atom, so every atom sits in the middle of its cell. */
const X0 = -A / 2;
const MID = X0 + L / 2;
const AMP = 1.35; // drawn length of |psi| = 1
const ROW = -3.1; // height of the row of atoms

/** An illustrative periodic u(x): bumps at the atoms (x = 0, a, 2a, ...), always positive. */
export const u = (x: number): number => 0.55 + 0.45 * Math.cos((TAU * x) / A);

/** k in 1/Angstrom from the slider, which is k in units of pi / a. */
export const kOf = (p: Params): number => (Number(p.k) * Math.PI) / A;

/** psi(x) = e^{ikx} u(x) as [Re, Im]; with mix = 0 only the plane wave, with mix = 1 the full product. */
export function psi(p: Params, x: number, mix = 1): [number, number] {
  const ph = kOf(p) * x;
  const m = 1 - mix + mix * u(x);
  return [m * Math.cos(ph), m * Math.sin(ph)];
}

/** The phase gained over one cell, k a, in degrees, wrapped into (-180, 180]. */
export function cellPhaseDeg(p: Params): number {
  let d = (kOf(p) * A * 180) / Math.PI;
  while (d > 180) d -= 360;
  while (d <= -180) d += 360;
  return d;
}

/** The factor on the plane wave: 1 for the free electron, u(x) once the lattice is mixed in. */
const factor = (p: Params, x: number): number => 1 - Number(p.mix) + Number(p.mix) * u(x);

/** The spot looked at, measured from the atom of its cell; it wanders slowly, the same way in every cell. */
export const spot = (p: Params): number => 0.9 * Math.sin((TAU * seconds(p)) / 9);

function build(p: Params) {
  const mix = Number(p.mix);
  const at = (x: number, im: number, re: number): Vec3 => [x - MID, im * AMP, re * AMP];
  const xs = Array.from({ length: 161 }, (_, i) => X0 + (L * i) / 160);
  const wave = xs.map((x) => psi(p, x, mix));
  const re = xs.map((x, i) => at(x, 0, wave[i]![0]));
  const im = xs.map((x, i) => at(x, wave[i]![1], 0));
  const hump = xs.map((x): Vec3 => [x - MID, 0, ROW + 1.25 * factor(p, x)]);
  const env = (sgn: number) => xs.map((x) => at(x, 0, sgn * factor(p, x)));
  const probes = Array.from({ length: CELLS }, (_, j) => j * A + spot(p));
  const cell = X0 + smooth(p, 'shift') * A - MID;
  const layers: Layer[] = [
    // the cell being looked at: a pale window behind everything, one period wide
    quad(
      [cell, 1.6, ROW - 0.5],
      [cell + A, 1.6, ROW - 0.5],
      [cell + A, 1.6, 2.1],
      [cell, 1.6, 2.1],
      'amber',
      'shift',
      { opacity: 0.2, name: 'The cell looked at' },
    ),
    curtain(hump, (q) => [q[0], 0, ROW], 'green', 'u', { opacity: 1, max: 48 }),
    curve(hump, 'green', 'u', { name: 'Periodic part u(x), over the atoms', px: 3 }),
    lines(
      Array.from({ length: CELLS + 1 }, (_, i): [Vec3, Vec3] => [
        [X0 + i * A - MID, 0, ROW - 0.45],
        [X0 + i * A - MID, 0, ROW + 1.4],
      ]),
      'ink',
      'cells',
      { name: 'Cell boundaries, one period a apart', px: 1.4 },
    ),
    atoms(
      Array.from({ length: CELLS }, (_, j) => [j * A - MID, -0.5, ROW] as Vec3),
      0.42,
      'rust',
      'atoms',
      { name: 'Atoms, one per cell' },
    ),
    curtain(im, (q) => [q[0], 0, 0], 'blue', 'im', { opacity: 0.4, max: 48 }),
    curve(im, 'blue', 'im', { name: 'Im psi, lying flat', px: 2 }),
    curtain(re, (q) => [q[0], 0, 0], 'orange', 're', { opacity: 0.5, max: 48 }),
    curve(re, 'orange', 're', { name: 'Re psi, standing up', px: 2 }),
    ...[1, -1].map((sgn) => curve(env(sgn), 'green', 'u', { px: 1.5 })),
    curve(
      xs.map((x, i) => at(x, wave[i]![1], wave[i]![0])),
      'ink',
      'psi',
      { name: 'psi(x): plane wave times u(x)', px: 2.8 },
    ),
    arrows([[X0 - MID, 0, 0]], [[L + 0.9, 0, 0]], 'ink', 'axis', { name: 'x axis', px: 1.3 }),
    arrows(
      // a little towards the reader, so the curtains never cover an arrow
      probes.map((x) => at(x, 0, 0).map((v, k) => v + [-0.13, -0.54, 0.24][k]!) as Vec3),
      probes.map((x) => {
        const [r, i] = psi(p, x, mix);
        return [0, i * AMP, r * AMP] as Vec3;
      }),
      'crimson',
      'phase',
      { name: 'psi at the same spot in each cell', px: 4 },
    ),
    labels([{ text: '$x$', at: [X0 - MID + L + 1.25, 0, 0], size: 17 }], 'axis'),
    labels([{ text: '$u(x)$', at: [X0 - MID - 0.75, 0, ROW + 0.7], color: 'green', size: 18 }], 'u'),
    labels([{ text: 'Re psi', at: [X0 - MID - 0.8, 0, 1.0], color: 'orange', size: 16 }], 're'),
    labels([{ text: 'Im psi', at: [X0 - MID - 0.8, 0, -0.55], color: 'blue', size: 16 }], 'im'),
    labels([{ text: '$a$', at: [cell + A / 2, 0, ROW - 0.85], size: 18 }], 'shift'),
    arrows(
      [
        [cell + A / 2 + 0.3, 0, ROW - 0.8],
        [cell + A / 2 - 0.3, 0, ROW - 0.8],
      ],
      [
        [A / 2 - 0.3, 0, 0],
        [-A / 2 + 0.3, 0, 0],
      ],
      'ink',
      'shift',
      { px: 1.2 },
    ),
  ];
  const dph = cellPhaseDeg(p);
  return {
    layers,
    describe:
      `A row of ${CELLS} cells, each ${A} Å long, with an atom in the middle of each. The wave is psi(x) = e^{ikx} u(x) with ` +
      `k = ${fmt(Number(p.k), 2)} pi/a: its real part stands up, its imaginary part lies flat, and u(x) is drawn over the atoms ` +
      `with ${fmt(100 * mix, 0)} percent of its lattice shape. The four bold arrows are psi at the same spot in each cell: ` +
      `they have the same length and each is turned ${fmt(dph, 0)} degrees from the last.`,
    readouts: [
      { label: 'k', value: `${fmt(Number(p.k), 2)} pi/a` },
      { label: 'turn per cell, ka', value: `${fmt(dph, 0)} degree` },
      { label: '|psi| at the arrows', value: fmt(Math.hypot(...psi(p, probes[0]!, mix)), 3) },
    ],
    camera: { eye: [-3.5, -15, 6.5] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 7.5 },
    axes: ['x (Å)', 'Im psi', 'Re psi'] as [string, string, string],
  };
}

/** The four arrows seen along the row, one clock face per cell: same length, each turned by k a from the last. */
function dials(p: Params, { W, H }: { W: number; H: number }) {
  const mix = Number(p.mix);
  const now = smooth(p, 'shift');
  const dph = cellPhaseDeg(p);
  const step = (W - 24) / CELLS;
  const r = Math.min(step * 0.42, H * 0.22);
  const y = H * 0.47;
  const prims: Prim[] = [
    rect(12 + now * step + 2, y - r - 10, step - 4, 2 * r + 40, { fill: 'amber', op: 0.25, g: 'shift' }),
  ];
  for (let j = 0; j < CELLS; j++) {
    const x = 12 + (j + 0.5) * step;
    const [re, im] = psi(p, j * A + spot(p), mix);
    prims.push(
      { k: 'circle', x, y, r, fill: 'paper', stroke: 'muted', w: 1.2, g: 'phase' },
      line(x, y - r, x, y + r, 'muted', 0.8, { dash: [3, 3] }),
    );
    if (j > 0) {
      // the arrow of the cell before, and the turn from it to this one
      const g = grown(now, j - 1);
      const [r0, i0] = psi(p, (j - 1) * A + spot(p), mix);
      if (g > 0.02) {
        prims.push(...arrow2(x, y, x + i0 * r, y - r0 * r, 'crimson', 1.6, { op: 0.35 * g, g: 'phase' }));
        const a0 = Math.atan2(i0, r0);
        const arc: number[] = [];
        for (let k = 0; k <= 16; k++) {
          const a = a0 + ((dph * Math.PI) / 180) * g * (k / 16);
          arc.push(x + 0.36 * r * Math.sin(a), y - 0.36 * r * Math.cos(a));
        }
        prims.push({ k: 'path', p: arc, stroke: 'ink', w: 1.6, g: 'phase' });
      }
    }
    prims.push(
      ...arrow2(x, y, x + im * r, y - re * r, 'crimson', 3, { g: 'phase' }),
      dot2(x, y, 2.6, 'ink'),
      text(`cell ${j + 1}`, x, y + r + 20, 12.5, { anchor: 'middle', g: 'shift' }),
    );
  }
  prims.push(
    text(`$k a$ = ${fmt(dph, 0)}°`, W / 2, H - 12, 15, { anchor: 'middle', fill: 'crimson', g: 'phase' }),
  );
  return {
    prims,
    describe: `Four clock faces, one per cell, show psi at the same spot of each cell as an arrow: every arrow is turned ${fmt(dph, 0)} degrees from the one before.`,
  };
}

export const explainer: ExplainerDef = {
  id: 'bloch',
  title: "Bloch's theorem",
  summary:
    'In a crystal every electron wave is a plane wave times a function with the period of the lattice: one cell over, it only picks up a phase.',
  badge: 'illustrative',
  banner:
    'The shape of u(x) is illustrative. The rule psi(x + a) = e^{ika} psi(x) holds exactly for any periodic u.',
  sources: ['S-050', 'S-036'],
  params: [
    {
      kind: 'slider',
      id: 'k',
      label: 'Wave vector k',
      min: -1,
      max: 1,
      step: 0.01,
      value: 0.25,
      unit: 'pi/a',
      digits: 2,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'mix',
      label: 'Periodic part u(x) mixed in',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
    { kind: 'step', id: 'shift', label: 'Move by whole cells', min: 0, max: 3, value: 0, physics: true },
  ],
  equation: String.raw`\htmlData{term=psi}{\psi_k(x)} = \htmlData{term=wave}{e^{ikx}}\;\htmlData{term=u}{u_k(x)}, \qquad \htmlData{term=phase}{\psi_k(x + a) = e^{ika}\,\psi_k(x)}`,
  terms: [
    {
      id: 'psi',
      label: '$psi_k$',
      meaning: 'The Bloch wave: the electron state with wave vector k.',
      groups: ['psi', 'phase'],
      color: 'ink',
    },
    {
      id: 'wave',
      label: '$e^{ikx}$',
      meaning: 'A plane wave: a helix that turns k a radians per cell.',
      groups: ['re', 'im', 'axis'],
      color: 'orange',
    },
    {
      id: 'u',
      label: '$u_k(x)$',
      meaning: 'A function with the period of the lattice: the same in every cell, bunched near the atoms.',
      groups: ['u', 'cells', 'atoms'],
      color: 'green',
    },
    {
      id: 'phase',
      label: '$e^{ika}$',
      meaning: 'Moving one cell multiplies psi by this phase: same length, the arrow turns by k a.',
      groups: ['phase', 'shift'],
      color: 'crimson',
    },
  ],
  views: [{ id: 'main', title: 'A Bloch wave along a row of cells', build }],
  art: [{ id: 'dials', title: 'psi at the same spot, cell by cell', build: dials }],
  plots: [
    {
      id: 'mod',
      title: '|psi|^2 along the row',
      build(p) {
        const mix = Number(p.mix);
        return {
          xLabel: 'x',
          yLabel: '|psi|^2',
          xRange: [X0, X0 + L],
          yRange: [0, 1.1],
          series: [
            {
              id: 'density',
              label: '|psi(x)|^2',
              points: sampleFn((x) => psi(p, x, mix)[0] ** 2 + psi(p, x, mix)[1] ** 2, X0, X0 + L, 160),
              color: 'teal',
              fill: true,
            },
          ],
          xTicks: Array.from(
            { length: CELLS },
            (_, j) => [j * A, j ? `${j > 1 ? j : ''}a` : '0'] as [number, string],
          ),
          markers: Array.from({ length: CELLS - 1 }, (_, i) => ({
            id: 'cells',
            x: X0 + (i + 1) * A,
            color: 'muted' as const,
          })),
          describe:
            mix > 0.5
              ? `|psi|^2 has the period of the lattice: the same bump in each of the ${CELLS} cells, whatever k is.`
              : '|psi|^2 of a bare plane wave is flat: the electron is equally likely anywhere.',
        };
      },
    },
  ],
  beats: [
    {
      id: 'wave',
      narration:
        'Start with a free electron: a plane wave e^{ikx}. Its real part (standing up) and imaginary part (lying flat) keep the same height everywhere.',
      to: { k: 0.25, mix: 0, shift: 0 },
      ms: 0,
      hold: 3200,
      terms: ['wave'],
    },
    {
      id: 'lattice',
      narration:
        'In a crystal the atoms repeat every a. Multiply by a function u(x) that repeats with them: the wave now swells at every atom and thins out in between.',
      to: { mix: 1 },
      ms: 3000,
      hold: 3000,
      terms: ['u', 'psi'],
    },
    {
      id: 'shift',
      narration:
        'Step from cell to cell. The arrow for psi keeps its length and only turns: at k = 0.25 pi/a it is 45 degrees past the last one, wherever in the cell you look.',
      to: { shift: 3 },
      ms: 4200,
      hold: 3800,
      terms: ['phase'],
    },
    {
      id: 'edge',
      narration:
        'At the zone edge, k = pi/a, each cell flips the sign: 180 degrees. Beyond it the turn per cell repeats, which is why k only needs the first Brillouin zone.',
      to: { k: 1 },
      ms: 3400,
      hold: 4600,
      terms: ['phase', 'wave'],
    },
  ],
};
