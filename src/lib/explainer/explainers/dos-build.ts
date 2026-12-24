// E25: the density of states from the bands (M17.5, D-177). Sample the band surface E(k) of the square lattice on an
// n x n mesh and sort the energies into bins: the histogram is the DOS, states per eV. Where the surface is flat (the
// saddle points X) many k points share nearly one energy and the histogram peaks (a van Hove singularity). A plane at
// energy E slices the surface; the points it catches in the current bin are lit. A finer mesh smooths the histogram;
// Gaussian smearing (the ISMEAR = 0 form) turns it into a curve.
// Beside the surface the same histogram lies on its side, each bar at the height of its energy, and fills as the plane
// rises.
// @source S-050 (Kittel: density of states, van Hove singularities), S-049 (Martin: the DOS as a sum over k),
// S-019 (VASP wiki, ISMEAR = 0 Gaussian smearing; the library gaussianDos)
import { dispersion } from '../../physics/tightbinding2d';
import { gaussianDos } from '../../physics/tightbinding3d';
import { quad } from '../../figure/shapes3d';
import { arrows, atoms, fmt, labels, lines, quadLayer, surfaceLayer } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const S = 3 / Math.PI; // drawn units per (1/a)
const ZS = 0.6; // drawn height per eV
const T = 1; // hopping, eV
const EMAX = 4.4;
const EYE: Vec3 = [8, -12, 6];
/** A little towards the reader, so the points being counted are never hidden by the bowl around them. */
const near = (p: Vec3): Vec3 => p.map((v, i) => v + (EYE[i]! * 1.2) / Math.hypot(...EYE)) as Vec3;
/** Page-left for that camera: the histogram stands there, facing the reader. */
const LEFT: Vec3 = [-0.832, -0.555, 0];
const AXIS = 6.3; // how far left of Gamma the energy axis stands
const BAR = 7.5; // drawn length per state per eV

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

let kept: { n: number; mesh: ReturnType<typeof meshEnergies> } | undefined;
/** The mesh of the last n, kept because a sweep reads it every frame. */
const meshOf = (n: number) => (kept?.n === n ? kept : (kept = { n, mesh: meshEnergies(n) })).mesh;

const nOf = (p: Params) => 2 * Math.round(Number(p.n) / 2);

/** How much of a bin is counted while the energy plane rises through it: 0 below it, 1 from its middle on. */
export const counted = (E: number, centre: number, width: number): number =>
  Math.min(1, Math.max(0, (E - centre + width / 2) / (width / 2 - 1e-9)));

function build(p: Params) {
  const n = nOf(p);
  const width = Number(p.width);
  const E = Number(p.e);
  const mesh = meshOf(n);
  const inBin = (e: number) => Math.round(e / width) === Math.round(E / width);
  const at = (k: [number, number], e: number, lift = 0): Vec3 => [S * k[0], S * k[1], ZS * e + lift];
  const lit = mesh.filter((q) => inBin(q.e));
  // on a fine mesh only the points being counted are drawn
  const rest = n <= 12 ? mesh.filter((q) => !inBin(q.e)) : [];
  const r = n <= 12 ? 0.19 : 0.12;
  const side = (d: number, e: number): Vec3 => [LEFT[0] * (AXIS + d), LEFT[1] * (AXIS + d), ZS * e];
  const bins = histogram(
    mesh.map((q) => q.e),
    width,
  );
  const layers: Layer[] = [
    surfaceLayer((x, y) => ZS * dispersion(x / S, y / S, T), [-3, 3], [-3, 3], 20, 20, {
      group: 'surface',
      name: 'E(k) over the Brillouin zone',
      colormap: 'diverging',
      opacity: 0.6,
    }),
    atoms(
      rest.length ? rest.map((q) => at(q.k, q.e, 0.05)) : [[0, 0, -2]],
      rest.length ? r : 0,
      'paper',
      'mesh',
      { name: 'Mesh points on the surface' },
    ),
    atoms(
      lit.length ? lit.map((q) => near(at(q.k, q.e, 0.05))) : [[0, 0, -2]],
      lit.length ? r * 1.35 : 0,
      'crimson',
      'lit',
      { name: 'Points in the current energy bin' },
    ),
    quadLayer([-3.3, -3.3, ZS * E], [6.6, 0, 0], [0, 6.6, 0], {
      group: 'level',
      name: `Energy plane at ${fmt(E)} eV`,
      color: 'purple',
      opacity: 0.22,
    }),
    // the histogram on its side
    ...bins
      .map((b) => ({ b, d: BAR * b.dos * counted(E, b.centre, width) }))
      .filter(({ d }) => d > 1e-3)
      .map(({ b, d }) => {
        const [lo, hi] = [b.centre - width / 2, b.centre + width / 2];
        const now = inBin(b.centre);
        return quad(
          side(0, lo),
          side(d, lo),
          side(d, hi),
          side(0, hi),
          now ? 'crimson' : 'teal',
          now ? 'now' : 'bars',
        );
      }),
    lines([[side(0, E), [LEFT[0] * 4.4, LEFT[1] * 4.4, ZS * E]]], 'purple', 'level', { dashed: true, px: 2 }),
    arrows([side(0, -EMAX - 0.6)], [[0, 0, ZS * (2 * EMAX + 1.8)]], 'ink', 'axis', {
      name: 'Energy axis',
      px: 1.6,
    }),
    arrows([side(0, -EMAX - 0.6)], [LEFT.map((v) => v * 4) as Vec3], 'ink', 'axis', { px: 1.6 }),
    labels(
      [
        { text: '$E$', at: side(-0.5, EMAX + 1), color: 'purple', size: 18 },
        { text: '$g(E)$', at: side(3.5, -EMAX - 2), color: 'teal', size: 18 },
      ],
      'axis',
    ),
  ];
  return {
    layers,
    describe:
      `The band surface of the square lattice sampled on a ${n} x ${n} mesh: ${mesh.length} k points` +
      (rest.length ? '' : ' (only those being counted are drawn)') +
      `. A plane at ${fmt(E)} eV slices it; ${lit.length} points fall in the ${fmt(width)} eV bin around that energy, which is ` +
      `${fmt(lit.length / (mesh.length * width), 3)} states per eV per site. Beside the surface each bin already passed is a ` +
      `bar at the height of its energy.`,
    readouts: [
      { label: 'k points', value: String(mesh.length) },
      { label: 'in this bin', value: String(lit.length) },
      { label: 'DOS here', value: `${fmt(lit.length / (mesh.length * width), 3)} /eV` },
    ],
    camera: { eye: EYE, up: [0, 0, 1] as Vec3 },
    bounds: { center: [-3, -2, 0] as Vec3, radius: 8 },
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
      color: 'teal',
      label: '$g(E)$',
      meaning: 'The density of states: how many states per eV sit near energy E.',
      groups: ['dos', 'bars', 'now'],
    },
    {
      id: 'nk',
      color: 'ink',
      label: '$N_k$',
      meaning: 'The number of k points in the mesh; each counts 1 / N_k.',
      groups: ['mesh'],
    },
    {
      id: 'delta',
      color: 'crimson',
      label: '$delta$',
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
        const es = meshOf(n).map((q) => q.e);
        const h = histogram(es, width);
        const step = (part: (c: number) => number): [number, number][] =>
          h.flatMap((b): [number, number][] => [
            [b.centre - width / 2, b.dos * part(b.centre)],
            [b.centre + width / 2, b.dos * part(b.centre)],
          ]);
        const grid = Array.from({ length: 133 }, (_, i) => -EMAX + (2 * EMAX * i) / 132);
        const smear = p.smear === true || p.smear === 'true';
        const g = smear ? gaussianDos([es], grid, width / 2) : [];
        const here = h.find((b) => Math.round(b.centre / width) === Math.round(E / width));
        return {
          xLabel: 'E (eV)',
          yLabel: '$g$ (states per eV)',
          xRange: [-EMAX, EMAX],
          yRange: [0, 0.5],
          series: [
            { id: 'all', label: 'all bins', points: step(() => 1), color: 'muted', dashed: true },
            {
              id: 'dos',
              label: 'counted',
              points: step((c) => counted(E, c, width)),
              color: 'teal',
              fill: true,
            },
            ...(smear
              ? [
                  {
                    id: 'smeared',
                    label: `Gaussian, $sigma$ = ${fmt(width / 2)} eV`,
                    points: grid.map((x, i) => [x, g[i]!] as [number, number]),
                    color: 'orange' as const,
                  },
                ]
              : []),
          ],
          markers: [{ id: 'level', x: E, label: '$E$', color: 'purple' }],
          describe:
            `Histogram of the ${es.length} mesh energies in ${fmt(width)} eV bins, from -4 to 4 eV, filled up to E = ${fmt(E)} eV. ` +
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
        'Each ball is one k point of the mesh, sitting on the band surface at its energy. Near the bottom, at -3 eV, only a few fall in the bin that the plane cuts: a short bar, few states.',
      to: { n: 8, width: 0.5, e: -3, smear: false },
      ms: 0,
      hold: 3600,
      terms: ['nk', 'delta'],
    },
    {
      id: 'sweep',
      narration:
        'Raise the energy plane and count bin by bin. At 0 eV the surface is flat around X and many points share the bin: the histogram peaks there.',
      to: { e: 0 },
      ms: 5200,
      hold: 3000,
      terms: ['delta', 'g'],
    },
    {
      id: 'top',
      narration:
        'Go on to the top of the band, and the histogram is complete: the density of states, counted from the bands. For this band the upper half mirrors the lower one.',
      to: { e: 4 },
      ms: 4600,
      hold: 2400,
      terms: ['g'],
    },
    {
      id: 'fine',
      narration:
        'A 40 x 40 mesh of 1600 points and narrower bins show the shape better: a sharp peak at 0 eV. Only the points being counted are drawn now.',
      to: { n: 40, width: 0.2, e: 0 },
      ms: 0,
      ease: 'cut',
      hold: 3600,
      terms: ['g'],
    },
    {
      id: 'smear',
      narration:
        'Gaussian smearing spreads each state over about 0.1 eV, turning the bars into one curve with the same area. The ripples left in it come from the finite mesh.',
      to: { smear: true, e: 4 },
      ms: 4200,
      hold: 3800,
      terms: ['delta', 'g'],
    },
  ],
};
