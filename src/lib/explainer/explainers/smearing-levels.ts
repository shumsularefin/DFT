// E26: smearing (M17.7, D-177). A metal's levels near the Fermi level, here 24 k points on a cosine band, are filled
// by an occupation function of x = (epsilon - mu) / sigma. At small sigma the step is sharp: every level is full or
// empty except one sitting on the Fermi level. As sigma grows the step softens, levels just below lose a little and
// levels just above gain a little, and the electron count stays the same. Fermi-Dirac and Gaussian smearing compared.
// @source S-015 (Gaussian and Methfessel-Paxton smearing), S-019 (VASP wiki ISMEAR and SIGMA), S-049 (Martin:
// Fermi-Dirac occupation and smearing of Brillouin-zone sums)
import { occupation, type SmearingId } from '../../physics/smearing';
import { curve, fmt, labels, lines, points } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const NK = 24;
const T = 1; // hopping, eV
const KX = 0.45; // drawn x per k point
const EZ = 1.4; // drawn height per eV
const FY = 2.4; // drawn depth of a full level

/** Levels epsilon_k = -2 t cos(2 pi n / NK), eV, symmetric about the Fermi level 0. */
export const LEVELS = Array.from({ length: NK }, (_, n) => -2 * T * Math.cos((2 * Math.PI * n) / NK));

export const occupations = (id: SmearingId, sigma: number, mu = 0) =>
  LEVELS.map((e) => occupation(id, (e - mu) / sigma));

export const electrons = (f: number[]) => f.reduce((a, b) => a + b, 0);

function build(p: Params) {
  const id = String(p.kind) as SmearingId;
  const sigma = Number(p.sigma);
  const f = occupations(id, sigma);
  const x = (n: number) => (n - (NK - 1) / 2) * KX;
  const band: Vec3[] = [];
  for (let s = 0; s <= 240; s++) {
    const n = (s / 240) * (NK - 1);
    band.push([x(n), 0, -2 * T * Math.cos((2 * Math.PI * n) / NK) * EZ]);
  }
  const partial = f.map((v, n) => ({ v, n })).filter(({ v }) => v > 0.02 && v < 0.98);
  const layers: Layer[] = [
    curve(band, 'muted', 'band', { name: 'The band the levels come from' }),
    lines(
      f.map((v, n): [Vec3, Vec3] => [
        [x(n), 0, LEVELS[n]! * EZ],
        [x(n), FY * v, LEVELS[n]! * EZ],
      ]),
      'accent',
      'filled',
      { name: 'How full each level is' },
    ),
    points(
      LEVELS.map((e, n) => [x(n), 0, e * EZ] as Vec3),
      'ink',
      0.09,
      'levels',
      { name: 'The 24 levels' },
    ),
    lines(
      [
        [
          [x(0) - 0.6, 0, 0],
          [x(NK - 1) + 0.6, 0, 0],
        ],
      ],
      'neg',
      'mu',
      { name: 'The Fermi level' },
    ),
  ];
  if (partial.length)
    layers.push(
      points(
        partial.map(({ n }) => [x(n), FY * f[n]!, LEVELS[n]! * EZ] as Vec3),
        'pos',
        0.16,
        'partial',
        { name: 'Partly filled levels' },
      ),
    );
  layers.push(labels([{ text: 'Fermi level', at: [x(NK - 1) + 1.4, 0, 0] }], 'labels'));
  return {
    layers,
    describe:
      `24 levels of a metal along k, with the Fermi level at 0 eV. ${id === 'fermi' ? 'Fermi-Dirac' : 'Gaussian'} smearing of ` +
      `${fmt(sigma)} eV fills each level by the length of its bar. ${partial.length} level${partial.length === 1 ? ' is' : 's are'} ` +
      `partly filled; the total stays ${fmt(electrons(f), 2)}.`,
    readouts: [
      { label: 'SIGMA', value: `${fmt(sigma)} eV` },
      { label: 'partly filled', value: String(partial.length) },
      { label: 'electrons', value: fmt(electrons(f), 2) },
    ],
    camera: { eye: [2, -10, 9] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 1, 0] as Vec3, radius: 6.5 },
    axes: ['k', 'filling', 'E'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'smearing-levels',
  title: 'Smearing the step',
  summary:
    'Smearing softens the step between full and empty levels so that levels near the Fermi level are partly filled, keeping the electron count.',
  badge: 'computed',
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
    { id: 'f', label: 'f_i', meaning: 'How full level i is, between 0 and 1.', groups: ['filled', 'occ'] },
    { id: 'eps', label: 'epsilon_i', meaning: 'The energy of level i.', groups: ['levels', 'band'] },
    { id: 'mu', label: 'mu', meaning: 'The Fermi level: half full exactly here.', groups: ['mu'] },
    {
      id: 'sigma',
      label: 'sigma',
      meaning: 'SIGMA: the width of the softened step, in eV.',
      groups: ['partial'],
    },
    {
      id: 'count',
      label: 'sum f = N',
      meaning: 'The number of electrons does not change as the step softens.',
      groups: ['filled'],
    },
  ],
  views: [{ id: 'main', title: 'Levels and their filling', build }],
  plots: [
    {
      id: 'step',
      title: 'Occupation against energy',
      build(p) {
        const id = String(p.kind) as SmearingId;
        const sigma = Number(p.sigma);
        const pts: [number, number][] = [];
        for (let k = 0; k <= 200; k++) {
          const e = -2.2 + (4.4 * k) / 200;
          pts.push([e, occupation(id, e / sigma)]);
        }
        const f = occupations(id, sigma);
        return {
          xLabel: 'E (eV)',
          yLabel: 'occupation',
          xRange: [-2.2, 2.2],
          yRange: [-0.05, 1.1],
          series: [{ id: 'occ', label: 'f', points: pts, color: 'accent' }],
          markers: LEVELS.filter((_, n) => n <= NK / 2).map((e) => ({
            id: 'levels',
            x: e,
            y: f[LEVELS.indexOf(e)]!,
            label: '',
            color: 'ink' as const,
          })),
          describe: `The occupation step with sigma = ${fmt(sigma)} eV; the dots are the distinct levels and how full each one is.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'sharp',
      narration:
        'With SIGMA at 0.01 eV the step is sharp: levels below the Fermi level are full, levels above are empty, and the two levels sitting exactly on it are half full.',
      to: { sigma: 0.01, kind: 'gaussian' },
      ms: 0,
      hold: 2400,
      terms: ['f', 'mu'],
    },
    {
      id: 'soften',
      narration:
        'Raise SIGMA to 0.4 eV. The step softens: the nearest levels, 0.52 eV from the Fermi level, are now 97 percent and 3 percent full. The total is still 12.',
      to: { sigma: 0.4 },
      ms: 3000,
      terms: ['sigma', 'f', 'count'],
    },
    {
      id: 'fermi',
      narration:
        'Fermi-Dirac smearing with the same SIGMA has longer tails: those levels drop to 78 percent and 22 percent, and levels further out are touched too.',
      to: { kind: 'fermi' },
      ms: 0,
      ease: 'cut',
      hold: 2600,
      terms: ['f', 'sigma'],
    },
  ],
};
