// E25: the density of states from the bands (M17.5, D-177). Sample the band surface E(k) of the square lattice on an
// n x n mesh and sort the energies into bins: the histogram is the DOS, states per eV. Where the surface is flat (the
// saddle points X) many k points share nearly one energy and the histogram peaks (a van Hove singularity). A plane at
// energy E slices the surface; the points it catches in the current bin are lit. A finer mesh smooths the histogram;
// Gaussian smearing (the ISMEAR = 0 form) turns it into a curve.
// @source S-050 (Kittel: density of states, van Hove singularities), S-049 (Martin: the DOS as a sum over k),
// S-019 (VASP wiki, ISMEAR = 0 Gaussian smearing; the library gaussianDos)
import { dispersion } from '../../physics/tightbinding2d';
import { gaussianDos } from '../../physics/tightbinding3d';
import { fmt, points, quadLayer, surfaceLayer } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const S = 3 / Math.PI; // drawn units per (1/a)
const ZS = 0.5; // drawn height per eV
const T = 1; // hopping, eV
const EMAX = 4.4;

/** Band energies on an n x n Gamma-centred mesh of the full zone, kx a = 2 pi i / n. */
export function meshEnergies(n: number): { k: [number, number]; e: number }[] {
  const out: { k: [number, number]; e: number }[] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const w = (g: number) => {
        const x = (2 * Math.PI * g) / n;
        return x > Math.PI + 1e-12 ? x - 2 * Math.PI : x;
      };
      const k: [number, number] = [w(i), w(j)];
      out.push({ k, e: dispersion(k[0], k[1], T) });
    }
  return out;
}

/** Histogram of the energies in bins of width `width` centred on multiples of `width`, as states per eV per site. */
export function histogram(
  es: readonly number[],
  width: number,
): { centre: number; count: number; dos: number }[] {
  const m = Math.ceil(EMAX / width);
  const bins = Array.from({ length: 2 * m + 1 }, (_, i) => ({ centre: (i - m) * width, count: 0, dos: 0 }));
  for (const e of es) {
    const b = bins[Math.round(e / width) + m];
    if (b) b.count++;
  }
  for (const b of bins) b.dos = b.count / (es.length * width);
  return bins;
}

const nOf = (p: Params) => 2 * Math.round(Number(p.n) / 2);

function build(p: Params) {
  const n = nOf(p);
  const width = Number(p.width);
  const E = Number(p.e);
  const mesh = meshEnergies(n);
  const inBin = (e: number) => Math.round(e / width) === Math.round(E / width);
  const at = (k: [number, number], e: number, lift = 0): Vec3 => [S * k[0], S * k[1], ZS * e + lift];
  const lit = mesh.filter((q) => inBin(q.e));
  const rest = mesh.filter((q) => !inBin(q.e));
  const layers: Layer[] = [
    surfaceLayer((x, y) => ZS * dispersion(x / S, y / S, T), [-3, 3], [-3, 3], 40, 40, {
      group: 'surface',
      name: 'E(k) over the Brillouin zone',
      colormap: 'diverging',
      opacity: 0.55,
    }),
    points(
      rest.map((q) => at(q.k, q.e, 0.05)),
      'muted',
      Math.max(0.05, 0.16 - 0.003 * n),
      'mesh',
      { name: 'Mesh points on the surface' },
    ),
    points(
      lit.length ? lit.map((q) => at(q.k, q.e, 0.08)) : [[0, 0, -50]],
      'neg',
      Math.max(0.08, 0.22 - 0.003 * n),
      'lit',
      { name: 'Points in the current energy bin' },
    ),
    quadLayer([-3.3, -3.3, ZS * E], [6.6, 0, 0], [0, 6.6, 0], {
      group: 'level',
      name: `Energy plane at ${fmt(E)} eV`,
      color: 'accent',
      opacity: 0.18,
    }),
  ];
  return {
    layers,
    describe:
      `The band surface of the square lattice sampled on a ${n} x ${n} mesh: ${mesh.length} k points. A plane at ` +
      `${fmt(E)} eV slices it; ${lit.length} points fall in the ${fmt(width)} eV bin around that energy, which is ` +
      `${fmt(lit.length / (mesh.length * width), 3)} states per eV per site.`,
    readouts: [
      { label: 'k points', value: String(mesh.length) },
      { label: 'in this bin', value: String(lit.length) },
      { label: 'DOS here', value: `${fmt(lit.length / (mesh.length * width), 3)} /eV` },
    ],
    camera: { eye: [9, -11, 7] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 5.5 },
    axes: ['kx', 'ky', 'E'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'dos-build',
  title: 'The density of states from the bands',
  summary:
    'Count how many k points have each energy: the histogram is the density of states, and flat parts of the band make peaks.',
  badge: 'toy-model',
  banner: 'A model: one orbital per site on a square lattice (tight binding, t = 1 eV), not a real material.',
  sources: ['S-050', 'S-049', 'S-019'],
  params: [
    {
      kind: 'slider',
      id: 'n',
      label: 'Mesh n x n',
      min: 4,
      max: 40,
      step: 2,
      value: 8,
      digits: 0,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'width',
      label: 'Bin width',
      min: 0.1,
      max: 1,
      step: 0.05,
      value: 0.5,
      unit: 'eV',
      digits: 2,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'e',
      label: 'Energy E',
      min: -4,
      max: 4,
      step: 0.05,
      value: -3,
      unit: 'eV',
      digits: 2,
      physics: true,
    },
    { kind: 'toggle', id: 'smear', label: 'Gaussian smearing', value: false, physics: true },
  ],
  equation: String.raw`\htmlData{term=g}{g(E)} = \frac{1}{\htmlData{term=nk}{N_k}} \sum_{\mathbf{k}} \htmlData{term=delta}{\delta\big(E - E(\mathbf{k})\big)}`,
  terms: [
    {
      id: 'g',
      label: 'g(E)',
      meaning: 'The density of states: how many states per eV sit near energy E.',
      groups: ['dos'],
    },
    {
      id: 'nk',
      label: 'N_k',
      meaning: 'The number of k points in the mesh; each counts 1 / N_k.',
      groups: ['mesh'],
    },
    {
      id: 'delta',
      label: 'delta',
      meaning:
        'Counts a k point only when its energy E(k) is at E: in practice, in the same bin, or smeared into a Gaussian.',
      groups: ['lit', 'level', 'smeared'],
    },
  ],
  views: [{ id: 'main', title: 'Mesh points on the band surface', build }],
  plots: [
    {
      id: 'dos',
      title: 'Density of states',
      build(p) {
        const n = nOf(p);
        const width = Number(p.width);
        const E = Number(p.e);
        const es = meshEnergies(n).map((q) => q.e);
        const h = histogram(es, width);
        const step: [number, number][] = h.flatMap((b) => [
          [b.centre - width / 2, b.dos],
          [b.centre + width / 2, b.dos],
        ]);
        const grid = Array.from({ length: 177 }, (_, i) => -EMAX + (2 * EMAX * i) / 176);
        const smear = p.smear === true || p.smear === 'true';
        const g = smear ? gaussianDos([es], grid, width / 2) : [];
        const here = h.find((b) => Math.round(b.centre / width) === Math.round(E / width));
        return {
          xLabel: 'E (eV)',
          yLabel: 'states per eV per site',
          xRange: [-EMAX, EMAX],
          yRange: [0, 0.9],
          series: [
            { id: 'dos', label: 'histogram', points: step, color: 'accent', fill: true },
            ...(smear
              ? [
                  {
                    id: 'smeared',
                    label: `Gaussian, sigma ${fmt(width / 2)} eV`,
                    points: grid.map((x, i) => [x, g[i]!] as [number, number]),
                    color: 'neg' as const,
                  },
                ]
              : []),
          ],
          markers: [{ id: 'level', x: E, label: 'E', color: 'neg' }],
          describe:
            `Histogram of the ${es.length} mesh energies in ${fmt(width)} eV bins, from -4 to 4 eV. ` +
            `The bin at ${fmt(here?.centre ?? E)} eV holds ${here?.count ?? 0} points. The tallest bin is at ` +
            `${fmt(h.reduce((a, b) => (b.count > a.count ? b : a)).centre)} eV.` +
            (smear ? ' A Gaussian smearing curve is drawn over it.' : ''),
        };
      },
    },
  ],
  beats: [
    {
      id: 'bottom',
      narration:
        'Each mesh point sits on the band surface at its energy. Near the bottom, at -3 eV, only a few points fall in the bin: few states.',
      to: { n: 8, width: 0.5, e: -3, smear: false },
      ms: 0,
      hold: 2200,
      terms: ['nk', 'delta'],
    },
    {
      id: 'sweep',
      narration:
        'Raise the energy plane. At 0 eV the surface is flat around X and many points share the bin: the histogram peaks there.',
      to: { e: 0 },
      ms: 3000,
      terms: ['delta', 'g'],
    },
    {
      id: 'fine',
      narration:
        'A 40 x 40 mesh of 1600 points and narrower bins show the shape better: a sharp peak at 0 eV.',
      to: { n: 40, width: 0.2 },
      ms: 0,
      ease: 'cut',
      hold: 2400,
      terms: ['g'],
    },
    {
      id: 'smear',
      narration:
        'Gaussian smearing spreads each state over about 0.1 eV, turning the bars into a smooth curve with the same area.',
      to: { smear: true },
      ms: 0,
      ease: 'cut',
      hold: 2400,
      terms: ['delta', 'g'],
    },
  ],
};
