// E26: smearing (M17.7, D-177). A metal's levels near the Fermi level, here 24 k points on a cosine band, are filled
// by an occupation function of x = (epsilon - mu) / sigma. At small sigma the step is sharp: every level is full or
// empty except one sitting on the Fermi level. As sigma grows the step softens, levels just below lose a little and
// levels just above gain a little, and the electron count stays the same. Fermi-Dirac and Gaussian smearing compared.
// @source S-015 (Gaussian and Methfessel-Paxton smearing), S-019 (VASP wiki ISMEAR and SIGMA), S-049 (Martin:
// Fermi-Dirac occupation and smearing of Brillouin-zone sums)
import { occupation, type SmearingId } from '../../physics/smearing';
import { smooth } from '../../figure/board';
import { arrow2, dot2, line, rect, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { fmt } from '../../viewer3d/kit';
import type { Params } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const NK = 24;
const T = 1; // hopping, eV

/** Levels epsilon_k = -2 t cos(2 pi n / NK), eV, symmetric about the Fermi level 0. */
export const LEVELS = Array.from({ length: NK }, (_, n) => -2 * T * Math.cos((2 * Math.PI * n) / NK));

export const occupations = (id: SmearingId, sigma: number, mu = 0) =>
  LEVELS.map((e) => occupation(id, (e - mu) / sigma));

export const electrons = (f: number[]) => f.reduce((a, b) => a + b, 0);

const NAMES: Record<string, string> = { gaussian: 'Gaussian', fermi: 'Fermi-Dirac' };
const nameOf = (id: string) => NAMES[id] ?? id;

// One energy axis for both halves of the picture: the levels on the left, the filling curve on the right.
const EY = 68; // pixels per eV
const MID = 204; // the Fermi level
const X0 = 62;
const PITCH = 14.4;
const BOX = { w: 12.4, h: 30 };
const CX = 446; // filling 0 of the curve
const CW = 122; // pixels from empty to full

function draw(p: Params) {
  const id = String(p.kind) as SmearingId;
  const sigma = smooth(p, 'sigma');
  const f = occupations(id, sigma);
  const Y = (e: number) => MID - e * EY;
  const X = (n: number) => X0 + (n + 0.5) * PITCH;
  const partial = f.filter((v) => v > 0.02 && v < 0.98).length;
  const out: Prim[] = [];

  // the soft band, one sigma each side of the Fermi level, across both halves
  const right = CX + CW + 12;
  const soft = Math.max(1.5, sigma * EY);
  out.push(rect(X0 - 6, MID - soft, right - X0 + 6, 2 * soft, { fill: 'amber', op: 0.3, g: 'sigma' }));

  // the band the levels come from
  const band: number[] = [];
  for (let s = 0; s <= 96; s++) {
    const n = (s / 96) * (NK - 1);
    band.push(X(n), Y(-2 * T * Math.cos((2 * Math.PI * n) / NK)));
  }
  out.push({ k: 'path', p: band, stroke: 'muted', w: 1.4, g: 'band' });

  // every level is a glass, filled from the bottom as far as it is occupied
  LEVELS.forEach((e, n) => {
    const x = X(n) - BOX.w / 2;
    const y = Y(e) - BOX.h / 2;
    const v = Math.min(1, Math.max(0, f[n]!));
    out.push(rect(x, y, BOX.w, BOX.h, { fill: 'paper', g: 'levels' }));
    if (v > 0.004) out.push(rect(x, y + BOX.h * (1 - v), BOX.w, BOX.h * v, { fill: 'purple', g: 'filled' }));
    out.push(rect(x, y, BOX.w, BOX.h, { stroke: 'ink', w: 1.3, g: 'levels' }));
  });

  // the filling curve, turned on its side so that it shares the energy axis
  const E = 2.32;
  const pts: number[] = [];
  for (let k = 0; k <= 160; k++) {
    const e = -E + (2 * E * k) / 160;
    pts.push(CX + CW * occupation(id, e / sigma), Y(e));
  }
  out.push(
    { k: 'path', p: [CX, Y(-E), ...pts, CX, Y(E)], closed: true, fill: 'purple', op: 0.3, g: 'occ' },
    { k: 'path', p: pts, stroke: 'purple', w: 3.4, g: 'occ' },
  );
  LEVELS.slice(0, NK / 2 + 1).forEach((e, n) => {
    if (f[n]! > 0.004 && f[n]! < 0.996)
      out.push(line(CX, Y(e), CX + CW * f[n]!, Y(e), 'purple', 1.2, { dash: [3, 3], g: 'occ' }));
    out.push(dot2(CX + CW * f[n]!, Y(e), 4.6, 'purple', { g: 'occ' }));
  });

  // the Fermi level runs through both
  out.push(line(X0 - 6, MID, right, MID, 'crimson', 2.4, { dash: [9, 5], g: 'mu' }));
  out.push(
    ...arrow2(X0 - 10, Y(-2.42), X0 - 10, Y(2.42), 'ink', 1.3),
    ...arrow2(CX, Y(-2.42), CX, Y(2.42), 'ink', 1.3),
    line(CX + CW, Y(-E), CX + CW, Y(E), 'muted', 1, { dash: [2, 4] }),
    text('$E$ (eV)', 10, 16, 14),
    text('levels along $k$', X0 + (NK * PITCH) / 2, 18, 15, { anchor: 'middle', weight: 600 }),
    text('filling $f(E)$', CX + CW / 2, 18, 15, { anchor: 'middle', weight: 600 }),
    text('0', CX, Y(-2.42) + 16, 13, { anchor: 'middle', fill: 'muted' }),
    text('1', CX + CW, Y(-2.42) + 16, 13, { anchor: 'middle', fill: 'muted' }),
    text('$mu$', right + 5, MID + 5, 18, { fill: 'crimson', g: 'mu' }),
    text(`${nameOf(id)}, $sigma$ = ${fmt(sigma)} eV`, X0 + (NK * PITCH) / 2, Y(-2.42) + 14, 15, {
      anchor: 'middle',
      fill: 'amber',
      weight: 600,
      g: 'sigma',
    }),
  );
  for (const e of [-2, -1, 1, 2])
    out.push(
      line(X0 - 14, Y(e), X0 - 10, Y(e), 'ink', 1),
      text(String(e).replace('-', '−'), X0 - 18, Y(e) + 4.5, 13, { anchor: 'end', fill: 'muted' }),
    );
  return {
    prims: out,
    describe:
      `24 levels of a metal along k, each drawn as a glass at its energy, with the Fermi level at 0 eV as a dashed line. ` +
      `${nameOf(id)} smearing of ${fmt(sigma)} eV fills each glass as far as the level is occupied. ${partial} ` +
      `level${partial === 1 ? ' is' : 's are'} partly filled; the total stays ${fmt(electrons(f), 2)}. ` +
      `Beside them, on the same energy axis, the filling curve that sets the levels.`,
    readouts: [
      { label: 'SIGMA', value: `${fmt(sigma)} eV` },
      { label: 'partly filled', value: String(partial) },
      { label: 'electrons', value: fmt(electrons(f), 2) },
    ],
  };
}

/** The distinct levels nearest the Fermi level, by index: 2 below, on it, 2 above. */
const NEAR = [8, 7, 6, 5, 4];

export const explainer: ExplainerDef = {
  id: 'smearing-levels',
  title: 'Smearing the step',
  summary:
    'Smearing softens the step between full and empty levels so that levels near the Fermi level are partly filled, keeping the electron count.',
  badge: 'toy-model',
  banner:
    'A model: 24 k points on a cosine band (tight binding, t = 1 eV) with the Fermi level at 0 eV, not a real metal. The fillings are computed.',
  sources: ['S-015', 'S-019', 'S-049'],
  params: [
    {
      kind: 'slider',
      id: 'sigma',
      label: 'SIGMA',
      min: 0.01,
      max: 0.8,
      step: 0.01,
      value: 0.01,
      unit: 'eV',
      digits: 2,
      physics: true,
    },
    {
      kind: 'select',
      id: 'kind',
      label: 'Smearing',
      options: [
        { value: 'gaussian', label: 'Gaussian (ISMEAR = 0)' },
        { value: 'fermi', label: 'Fermi-Dirac (ISMEAR = -1)' },
      ],
      value: 'gaussian',
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=f}{f_i} = f\!\left(\frac{\htmlData{term=eps}{\varepsilon_i} - \htmlData{term=mu}{\mu}}{\htmlData{term=sigma}{\sigma}}\right), \qquad \htmlData{term=count}{\textstyle\sum_i f_i = N}`,
  terms: [
    {
      id: 'f',
      color: 'purple',
      label: 'f_i',
      meaning: 'How full level i is, between 0 and 1.',
      groups: ['filled', 'occ'],
    },
    {
      id: 'eps',
      color: 'ink',
      label: 'epsilon_i',
      meaning: 'The energy of level i.',
      groups: ['levels', 'band'],
    },
    {
      id: 'mu',
      color: 'crimson',
      label: 'mu',
      meaning: 'The Fermi level: half full exactly here.',
      groups: ['mu'],
    },
    {
      id: 'sigma',
      color: 'amber',
      label: 'sigma',
      meaning: 'SIGMA: the width of the softened step, in eV.',
      groups: ['sigma'],
    },
    {
      id: 'count',
      color: 'purple',
      label: 'sum f = N',
      meaning: 'The number of electrons does not change as the step softens.',
      groups: ['filled', 'total'],
    },
  ],
  views: [],
  lead: 'levels',
  art: [
    { id: 'levels', title: 'Levels and their filling', build: draw },
    {
      id: 'total',
      title: 'Electrons in the glasses',
      build(p, { H }) {
        const id = String(p.kind) as SmearingId;
        const f = occupations(id, smooth(p, 'sigma'));
        const below = electrons(f.filter((_, n) => LEVELS[n]! < -1e-9));
        const on = electrons(f.filter((_, n) => Math.abs(LEVELS[n]!) <= 1e-9));
        const above = electrons(f) - below - on;
        const s = 262 / 12; // pixels per electron
        const y = H * 0.32;
        const h = H * 0.27;
        const out: Prim[] = [];
        let x = 19;
        for (const [v, tone] of [
          [below, 'purple'],
          [on, 'crimson'],
          [above, 'teal'],
        ] as const) {
          out.push(rect(x, y, v * s, h, { fill: tone, stroke: 'ink', w: 1.2, g: 'total' }));
          x += v * s;
        }
        out.push(
          text(`$N$ = ${fmt(electrons(f), 2)}`, 19, y - 12, 18, { weight: 600, g: 'total' }),
          text(`${fmt(below)} below`, 19, y + h + 21, 13, { fill: 'purple', g: 'total' }),
          text(`${fmt(on)} on it`, 150, y + h + 21, 13, { anchor: 'middle', fill: 'crimson', g: 'total' }),
          text(`${fmt(above)} above`, 281, y + h + 21, 13, { anchor: 'end', fill: 'teal', g: 'total' }),
          text('the Fermi level', 150, y + h + 40, 13, { anchor: 'middle', fill: 'muted' }),
        );
        return {
          prims: out,
          describe:
            `A bar of the ${fmt(electrons(f), 2)} electrons: ${fmt(below)} in levels below the Fermi level, ${fmt(on)} in ` +
            `the two levels on it and ${fmt(above)} above. What leaves below arrives above, so the length never changes.`,
        };
      },
    },
  ],
  tables: [
    {
      id: 'near',
      title: 'Filling of the nearest levels',
      build(p) {
        const sigma = Number(p.sigma);
        const g = occupations('gaussian', sigma);
        const d = occupations('fermi', sigma);
        const col = p.kind === 'fermi' ? 2 : 1;
        return {
          columns: ['$E$ (eV)', 'Gaussian', 'Fermi-Dirac'],
          rows: NEAR.map((n) => ({
            cells: [fmt(LEVELS[n]!, 2), `${fmt(100 * g[n]!, 0)} %`, `${fmt(100 * d[n]!, 0)} %`],
            group: 'filled',
          })),
          cells: NEAR.map((_, r): [number, number] => [r, col]),
          caption: `How full the levels nearest the Fermi level are at sigma = ${fmt(sigma)} eV, for both kinds of smearing. The shaded column is the one drawn.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'sharp',
      narration:
        'With SIGMA at 0.01 eV the step is sharp. Each glass is one level: below the Fermi level they are full, above it empty, and the two levels sitting exactly on it are half full.',
      to: { sigma: 0.01, kind: 'gaussian' },
      ms: 0,
      hold: 5000,
      terms: ['f', 'mu', 'eps'],
    },
    {
      id: 'soften',
      narration:
        'Raise SIGMA to 0.4 eV. The step softens: the nearest levels, 0.52 eV from the Fermi level, are now 97 percent and 3 percent full. The total is still 12.',
      to: { sigma: 0.4 },
      ms: 5000,
      hold: 4000,
      terms: ['sigma', 'f', 'count'],
    },
    {
      id: 'fermi',
      narration:
        'Fermi-Dirac smearing with the same SIGMA has longer tails: those levels drop to 78 percent and 22 percent, and levels further out are touched too.',
      to: { kind: 'fermi' },
      ms: 0,
      ease: 'cut',
      hold: 5600,
      terms: ['f', 'sigma', 'count'],
    },
  ],
};
