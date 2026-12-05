// E17: the Hamiltonian as a grid of numbers (M17.6, D-177). In a plane-wave basis the Hamiltonian is a square table with
// one row and one column per plane wave G inside the cutoff. The kinetic energy (hbar^2/2m)|k+G|^2 sits on the
// diagonal; the potential couples G to G' through its Fourier component V(G - G'), off the diagonal. Diagonalising the
// table gives the energy levels. The crystal is a 1D toy (a Kronig-Penney row of barriers); raising ENCUT adds rows.
// @source S-049 (Martin: the plane-wave Hamiltonian H_GG' = (hbar^2/2m)|k+G|^2 delta_GG' + V(G - G')), S-050 (Kittel:
// Kronig-Penney model), S-031 (hbar^2 / 2m in eV Angstrom^2)
import { HBAR2_OVER_2M_EV_A2 } from '../../physics/constants';
import { basisIndices, fourier, jacobiEigenvalues, type Potential1D } from '../../physics/kp1d';
import { fmt, labels, lines, points } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const A = 3; // period, Angstrom
export const POT: Potential1D = { kind: 'kronig-penney', v0: 12, width: 1 };
const STEP = 0.9; // drawn spacing of the grid
const LEVELS = 4;

export interface Hamiltonian {
  js: number[];
  n: number;
  /** Row-major n x n, eV. */
  H: Float64Array;
  /** Kinetic part only (diagonal). */
  T: number[];
}

/** The plane-wave Hamiltonian at k = 0 for a cutoff, with or without the potential. */
export function hamiltonian(encut: number, withV = true): Hamiltonian {
  const js = basisIndices(A, 0, encut);
  const n = js.length;
  const g1 = (2 * Math.PI) / A;
  const H = new Float64Array(n * n);
  const T = js.map((j) => HBAR2_OVER_2M_EV_A2 * (j * g1) ** 2);
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      H[r * n + c] = (r === c ? T[r]! : 0) + (withV ? fourier(POT, A, js[r]! - js[c]!) : 0);
  return { js, n, H, T };
}

export const levels = (h: Hamiltonian): number[] => jacobiEigenvalues(h.H, h.n);

/** Drawn height of an entry: square root of its size, keeping its sign, so 400 eV and 2 eV both stay readable. */
const zOf = (v: number) => Math.sign(v) * Math.sqrt(Math.abs(v)) * 0.25;

function build(p: Params) {
  const encut = Number(p.encut);
  const fill = Math.round(Number(p.fill));
  const h = hamiltonian(encut);
  const off = (h.n - 1) / 2;
  const at = (r: number, c: number, z: number): Vec3 => [(c - off) * STEP, (off - r) * STEP, z];
  const diag: [Vec3, Vec3][] = [];
  const offd: [Vec3, Vec3][] = [];
  const dTops: Vec3[] = [];
  const oTops: Vec3[] = [];
  for (let r = 0; r < h.n; r++)
    for (let c = 0; c < h.n; c++) {
      const v = r === c ? (fill >= 2 ? h.H[r * h.n + c]! : h.T[r]!) : h.H[r * h.n + c]!;
      if (r === c && fill >= 1) {
        diag.push([at(r, c, 0), at(r, c, zOf(v))]);
        dTops.push(at(r, c, zOf(v)));
      }
      if (r !== c && fill >= 2 && Math.abs(v) > 1e-9) {
        offd.push([at(r, c, 0), at(r, c, zOf(v))]);
        oTops.push(at(r, c, zOf(v)));
      }
    }
  const grid: [Vec3, Vec3][] = [];
  for (let i = 0; i <= h.n; i++) {
    const u = (i - off - 0.5) * STEP;
    grid.push([
      [u, -(off + 0.5) * STEP, 0],
      [u, (off + 0.5) * STEP, 0],
    ]);
    grid.push([
      [-(off + 0.5) * STEP, u, 0],
      [(off + 0.5) * STEP, u, 0],
    ]);
  }
  const layers: Layer[] = [
    lines(grid, 'muted', 'grid', { name: `A ${h.n} by ${h.n} grid: one row and column per plane wave` }),
    ...(dTops.length
      ? [
          lines(diag, 'accent', 'diag', { name: 'Diagonal: kinetic energy of each plane wave' }),
          points(dTops, 'accent', 0.16, 'diag', { name: 'Diagonal entries' }),
        ]
      : []),
    ...(oTops.length
      ? [
          lines(offd, 'neg', 'offdiag', { name: 'Off the diagonal: the potential couples G and G prime' }),
          points(oTops, 'neg', 0.11, 'offdiag', { name: 'Off-diagonal entries' }),
        ]
      : []),
    labels(
      [
        { text: 'G', at: [0, (off + 1.2) * STEP, 0] },
        { text: "G'", at: [-(off + 1.3) * STEP, 0, 0] },
      ],
      'labels',
    ),
  ];
  const E = levels(h);
  return {
    layers,
    describe:
      `The Hamiltonian for ENCUT ${fmt(encut, 0)} eV: a ${h.n} by ${h.n} grid, one row and one column per plane wave. ` +
      (fill >= 1
        ? 'Each diagonal post is the kinetic energy of one plane wave, rising quickly away from the centre. '
        : '') +
      (fill >= 2 ? 'The shorter posts off the diagonal are the potential coupling two plane waves. ' : '') +
      (fill >= 3 ? `Diagonalising gives the levels; the lowest is ${fmt(E[0]!)} eV.` : '') +
      ' Heights are drawn on a square-root scale.',
    readouts: [
      { label: 'plane waves', value: String(h.n) },
      { label: 'matrix entries', value: String(h.n * h.n) },
      { label: 'lowest level', value: fill >= 3 ? `${fmt(E[0]!)} eV` : 'not yet' },
    ],
    camera: { eye: [7, -9, 8] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 1.5] as Vec3, radius: Math.max(4.5, h.n * STEP * 0.75) },
    axes: ['G', "G'", 'H'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'hamiltonian-grid',
  title: 'The Hamiltonian as a grid',
  summary:
    'In plane waves the Hamiltonian is a square table: kinetic energy on the diagonal, the potential off it. Diagonalising it gives the levels.',
  badge: 'toy-model',
  banner: 'A model: one electron in a 1D row of barriers 12 eV high, 3 Angstrom apart, at k = 0.',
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
    { id: 'h', label: "H_GG'", meaning: "One entry of the table: row G, column G'.", groups: ['grid'] },
    {
      id: 't',
      label: 'kinetic term',
      meaning: "The kinetic energy of plane wave G. Only on the diagonal, where G = G'.",
      groups: ['diag', 'free'],
    },
    {
      id: 'v',
      label: "V(G - G')",
      meaning: "A Fourier component of the potential: it mixes plane waves G and G'.",
      groups: ['offdiag'],
    },
  ],
  views: [{ id: 'main', title: 'The Hamiltonian table', build }],
  plots: [
    {
      id: 'levels',
      title: 'Energy levels',
      build(p) {
        const fill = Math.round(Number(p.fill));
        const h = hamiltonian(Number(p.encut));
        const free = levels(hamiltonian(Number(p.encut), false)).slice(0, LEVELS);
        const E = levels(h).slice(0, LEVELS);
        return {
          xLabel: '',
          yLabel: 'E (eV)',
          xRange: [0, 1],
          yRange: [-2, 60],
          series: [],
          markers: [
            ...free.map((e, i) => ({
              id: 'free',
              h: e,
              label: i ? '' : 'no potential',
              color: 'muted' as const,
            })),
            ...(fill >= 3
              ? E.map((e, i) => ({
                  id: 'levels',
                  h: e,
                  label: i ? '' : 'with potential',
                  color: 'accent' as const,
                }))
              : []),
          ],
          describe:
            `The lowest ${LEVELS} levels at k = 0 without the potential: ${free.map((e) => fmt(e, 1)).join(', ')} eV.` +
            (fill >= 3
              ? ` With it, from the diagonalised table: ${E.map((e) => fmt(e, 1)).join(', ')} eV.`
              : ''),
        };
      },
    },
  ],
  tables: [
    {
      id: 'entries',
      title: 'The central entries (eV)',
      build(p) {
        const fill = Math.round(Number(p.fill));
        const h = hamiltonian(Number(p.encut));
        const mid = (h.n - 1) / 2;
        const idx = [mid - 1, mid, mid + 1];
        return {
          columns: ['row G', ...idx.map((c) => String(h.js[c]))],
          rows: idx.map((r) => ({
            cells: [
              String(h.js[r]),
              ...idx.map((c) =>
                r === c
                  ? fill >= 1
                    ? fmt(fill >= 2 ? h.H[r * h.n + c]! : h.T[r]!, 2)
                    : ''
                  : fill >= 2
                    ? fmt(h.H[r * h.n + c]!, 2)
                    : '',
              ),
            ],
            group: 'rows',
          })),
          caption:
            'The three central rows and columns, by plane-wave index (G = index times 2 pi / a). Empty entries are not filled yet.',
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
      hold: 2000,
      terms: ['h'],
    },
    {
      id: 'kinetic',
      narration:
        'The kinetic energy goes on the diagonal only. It grows as |G| squared, so the outer plane waves cost much more.',
      to: { fill: 1 },
      ms: 0,
      ease: 'cut',
      hold: 2200,
      terms: ['t'],
    },
    {
      id: 'potential',
      narration:
        "The potential fills the rest: each entry off the diagonal is one Fourier component V(G - G'), coupling two plane waves.",
      to: { fill: 2 },
      ms: 0,
      ease: 'cut',
      hold: 2200,
      terms: ['v'],
    },
    {
      id: 'diagonalise',
      narration:
        'Diagonalising the table gives the levels. The lowest rises from 0 eV without the barriers to 2.88 eV with them.',
      to: { fill: 3 },
      ms: 0,
      ease: 'cut',
      hold: 2400,
      terms: ['h'],
    },
    {
      id: 'encut',
      narration:
        'Raise ENCUT to 400 eV: 9 plane waves and an 81-entry table. The lowest level only moves from 2.88 to 2.84 eV: it is nearly converged.',
      to: { encut: 400 },
      ms: 2600,
      terms: ['h', 't'],
    },
  ],
};
