// E11: hydrogen orbitals as linked panels (M17.4, D-171; the author's reference picture). psi_nlm = R_nl(r) Y_lm(theta, phi):
// one radius r moves through every panel at once: the marker on the radial plot, the circle on the cross-section and the
// shell around the cut-away orbital. Beside it, the angular part Y_lm is drawn on its own, as a polar surface.
// @source S-047 (hydrogen atom: R_nl, real Y_lm, radial nodes), S-031 (Bohr radius)
import {
  mostProbableRadius,
  orbitalLabel,
  radial,
  radialNodeRadii,
  radialProbability,
  realYlm,
  realYlmAngles,
} from '../../physics/hydrogen';
import { curve, fmt, isosurfaceLayer, labels, sliceLayer, sphereLayer } from '../../viewer3d/kit';
import type { Layer, MeshLayer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn, yRangeOf } from '../plot';
import type { ExplainerDef, PlotMarker } from '../types';

const HALF = 6; // drawn half width of the orbital box
const YLM_AT: Vec3 = [12, 0, 0]; // where the angular part is drawn
const YLM_SIZE = 3.2;

/** The orbitals the story visits: quantum numbers, the radius window in a0, and the isosurface level (fraction of the peak). */
export const ORBITALS = {
  '1s': { n: 1, l: 0, m: 0, win: 6, iso: 0.15 },
  '2s': { n: 2, l: 0, m: 0, win: 16, iso: 0.04 },
  '2pz': { n: 2, l: 1, m: 0, win: 16, iso: 0.2 },
  '3dz2': { n: 3, l: 2, m: 0, win: 24, iso: 0.2 },
} as const;
export type OrbitalKey = keyof typeof ORBITALS;

const orb = (p: Params) => ORBITALS[String(p.orb) as OrbitalKey];

/** psi_nlm at a point (x, y, z) in a0. */
export function psiAt(key: OrbitalKey, x: number, y: number, z: number): number {
  const o = ORBITALS[key];
  const r = Math.hypot(x, y, z);
  if (r < 1e-9) return o.l === 0 ? radial(o.n, 0, 0) * realYlm(0, 0, 0, 0, 1) : 0;
  return radial(o.n, o.l, r) * realYlm(o.l, o.m, x / r, y / r, z / r);
}

/** The pieces that depend only on the orbital: built once and reused while r moves. */
const cache = new Map<OrbitalKey, { slice: MeshLayer; lobes: Layer[]; ylm: MeshLayer; peak: number }>();

function staticLayers(key: OrbitalKey) {
  const hit = cache.get(key);
  if (hit) return hit;
  const o = ORBITALS[key];
  const s = o.win / HALF; // a0 per drawn unit
  const f = (x: number, y: number, z: number) => psiAt(key, x * s, y * s, z * s);
  let peak = 0;
  for (let i = 0; i <= 60; i++)
    for (let j = 0; j <= 60; j++) {
      const v = Math.abs(f(-HALF + (2 * HALF * i) / 60, 0, -HALF + (2 * HALF * j) / 60));
      if (v > peak) peak = v;
    }
  const slice = sliceLayer(
    (p) => f(p[0], p[1], p[2]),
    [-HALF, 0, -HALF],
    [2 * HALF, 0, 0],
    [0, 0, 2 * HALF],
    72,
    {
      group: 'slice',
      name: 'Cross-section of psi (y = 0)',
      colormap: 'diverging',
      range: [-peak * 0.6, peak * 0.6],
    },
  );
  // cut away: only the half y >= 0, so the surface opens onto the cross-section
  const lo: Vec3 = [-HALF, 0, -HALF];
  const hi: Vec3 = [HALF, HALF, HALF];
  const level = o.iso * peak;
  const lobes: Layer[] = [
    isosurfaceLayer(f, lo, hi, [34, 17, 34], level, {
      group: 'lobes',
      name: 'psi > 0',
      color: 'pos',
      opacity: 0.55,
    }),
    isosurfaceLayer((x, y, z) => -f(x, y, z), lo, hi, [34, 17, 34], level, {
      group: 'lobes',
      name: 'psi < 0',
      color: 'neg',
      opacity: 0.55,
    }),
  ].filter((l) => l.kind !== 'mesh' || l.positions.length > 0);
  // the angular part as a polar surface: distance |Y|, colour the sign
  const seg = 28;
  const positions: number[] = [];
  const values: number[] = [];
  const ymax =
    o.l === 0 ? realYlm(0, 0, 0, 0, 1) : o.l === 1 ? realYlm(1, 0, 0, 0, 1) : realYlm(2, 0, 0, 0, 1);
  for (let j = 0; j <= seg; j++) {
    const th = (Math.PI * j) / seg;
    for (let i = 0; i <= 2 * seg; i++) {
      const ph = (Math.PI * i) / seg;
      const y = realYlmAngles(o.l, o.m, th, ph);
      const d = (Math.abs(y) / Math.abs(ymax)) * YLM_SIZE * 0.5;
      positions.push(
        YLM_AT[0] + d * Math.sin(th) * Math.cos(ph),
        YLM_AT[1] + d * Math.sin(th) * Math.sin(ph),
        YLM_AT[2] + d * Math.cos(th),
      );
      values.push(y);
    }
  }
  const indices: number[] = [];
  const id = (i: number, j: number) => j * (2 * seg + 1) + i;
  for (let j = 0; j < seg; j++)
    for (let i = 0; i < 2 * seg; i++)
      indices.push(id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j), id(i + 1, j + 1), id(i, j + 1));
  const ylm: MeshLayer = {
    kind: 'mesh',
    group: 'ylm',
    name: 'Angular part Y_lm',
    positions,
    indices,
    values,
    color: 'accent',
    colormap: 'diverging',
    range: [-Math.abs(ymax), Math.abs(ymax)],
  };
  const out = { slice, lobes, ylm, peak };
  cache.set(key, out);
  return out;
}

function build(p: Params) {
  const key = String(p.orb) as OrbitalKey;
  const o = ORBITALS[key];
  const r = Number(p.r);
  const s = HALF / o.win; // drawn units per a0
  const rd = Math.min(r * s, HALF * 1.6);
  const st = staticLayers(key);
  const circle: Vec3[] = Array.from({ length: 97 }, (_, i) => {
    const a = (2 * Math.PI * i) / 96;
    return [rd * Math.cos(a), -0.02, rd * Math.sin(a)];
  });
  const label = orbitalLabel(o.n, o.l, o.m);
  const layers: Layer[] = [
    st.slice,
    ...st.lobes,
    sphereLayer([0, 0, 0], Math.max(rd, 0.01), {
      group: 'shell',
      name: 'Shell of radius r',
      color: 'ink',
      opacity: 0.12,
      wireframe: true,
      segments: 20,
    }),
    curve(circle, 'ink', 'shell', { name: 'r on the cross-section', closed: true, tube: 0.04 }),
    st.ylm,
    labels(
      [
        { text: label, at: [0, 0, HALF + 0.8] },
        { text: `r = ${fmt(r, 1)} a0`, at: [rd * Math.cos(0.6), 0, rd * Math.sin(0.6) + 0.4] },
        { text: 'Y_lm', at: [YLM_AT[0], YLM_AT[1], YLM_AT[2] + YLM_SIZE * 0.8] },
      ],
      'labels',
    ),
  ];
  const R = radial(o.n, o.l, r);
  const nodes = radialNodeRadii(o.n, o.l);
  return {
    layers,
    describe:
      `The ${label} orbital of hydrogen, ${o.win * 2} Bohr radii across. The coloured square is the cross-section y = 0 of ` +
      `psi (orange positive, blue negative); the surfaces where |psi| is ${Math.round(o.iso * 100)} percent of its peak ` +
      `are cut away to the front so the cross-section shows. ` +
      (nodes.length
        ? `psi is zero on a sphere of radius ${nodes.map((x) => fmt(x, 1)).join(' and ')} a0 (a radial node). `
        : '') +
      `The black circle and shell are at r = ${fmt(r, 1)} a0, where R is ${fmt(R, 3)}. To the right, the angular part ` +
      `Y_lm on its own: ${o.l === 0 ? 'a sphere, the same in every direction' : o.l === 1 ? 'two lobes along z of opposite sign' : 'two lobes along z and a ring of opposite sign around the middle'}.`,
    readouts: [
      { label: 'orbital', value: label },
      { label: 'r', value: `${fmt(r, 2)} a0` },
      { label: 'R_nl(r)', value: fmt(R, 4) },
      { label: 'most probable r', value: `${fmt(mostProbableRadius(o.n, o.l), 2)} a0` },
    ],
    camera: { eye: [9, -16, 9] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [4, 0, 0] as Vec3, radius: 10.5 },
    axes: ['x', 'y', 'z'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'hydrogen-orbital',
  title: 'Hydrogen orbitals: one radius through every panel',
  summary:
    'An orbital is a radial part times an angular part; follow one radius r through the plot, the cross-section and the 3D shape.',
  badge: 'computed',
  sources: ['S-047', 'S-031'],
  params: [
    {
      kind: 'select',
      id: 'orb',
      label: 'Orbital',
      value: '1s',
      options: [
        { value: '1s', label: '1s' },
        { value: '2s', label: '2s' },
        { value: '2pz', label: '2p_z' },
        { value: '3dz2', label: '3d_z2' },
      ],
      physics: true,
    },
    {
      kind: 'slider',
      id: 'r',
      label: 'Radius r',
      min: 0,
      max: 20,
      step: 0.05,
      value: 1,
      unit: 'a0',
      digits: 2,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=psi}{\psi_{n\ell m}(r,\theta,\phi)} = \htmlData{term=radial}{R_{n\ell}(r)}\;\htmlData{term=angular}{Y_{\ell m}(\theta,\phi)}, \qquad \htmlData{term=prob}{P(r)} = r^2 R_{n\ell}(r)^2`,
  terms: [
    {
      id: 'psi',
      label: 'psi_nlm',
      meaning: 'The orbital: the cut-away surfaces and the coloured cross-section.',
      groups: ['lobes', 'slice'],
    },
    {
      id: 'radial',
      label: 'R_nl(r)',
      meaning:
        'The radial part: how psi changes with distance r from the nucleus. The marker and the black circle sit at r.',
      groups: ['R', 'shell', 'r-mark'],
    },
    {
      id: 'angular',
      label: 'Y_lm',
      meaning: 'The angular part: how psi changes with direction. Drawn on its own to the right.',
      groups: ['ylm'],
    },
    {
      id: 'prob',
      label: 'P(r)',
      meaning: 'The radial probability: how likely the electron is at distance r, the shaded curve.',
      groups: ['P'],
    },
  ],
  views: [{ id: 'main', title: 'Orbital, cross-section and Y_lm', build }],
  plots: [
    {
      id: 'radial',
      title: 'Radial part and radial probability',
      build(p) {
        const o = orb(p);
        const r = Number(p.r);
        const R = sampleFn((x) => radial(o.n, o.l, x), 0, o.win, 240);
        const Pmax = Math.max(
          ...sampleFn((x) => radialProbability(o.n, o.l, x), 0, o.win, 240).map((q) => q[1]),
        );
        const Rmax = Math.max(...R.map((q) => Math.abs(q[1])));
        // P is scaled to the height of R so both read on one axis
        const P = sampleFn((x) => (radialProbability(o.n, o.l, x) / Pmax) * Rmax, 0, o.win, 240);
        const nodes = radialNodeRadii(o.n, o.l).filter((x) => x <= o.win);
        return {
          xLabel: 'r (a0)',
          yLabel: 'R and P (scaled)',
          xRange: [0, o.win],
          yRange: yRangeOf([R, P]),
          series: [
            { id: 'P', label: 'P(r), scaled', points: P, color: 'accent', fill: true },
            { id: 'R', label: 'R_nl(r)', points: R, color: 'pos' },
          ],
          markers: [
            ...nodes.map((x, i): PlotMarker =>
              i === 0
                ? { id: 'nodes', x, label: 'node', color: 'muted' }
                : { id: 'nodes', x, color: 'muted' },
            ),
            { id: 'r-mark', x: Math.min(r, o.win), label: 'r', color: 'ink' },
          ],
          describe:
            `R_nl(r) (solid) and the radial probability r squared R squared (shaded, scaled) for ${orbitalLabel(o.n, o.l, o.m)}, ` +
            `out to ${o.win} a0. The probability peaks at ${fmt(mostProbableRadius(o.n, o.l), 2)} a0` +
            (nodes.length ? ` and R crosses zero at ${nodes.map((x) => fmt(x, 2)).join(' and ')} a0` : '') +
            `. The marker is at r = ${fmt(r, 2)} a0.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'split',
      narration:
        'An orbital is two parts multiplied: R depends only on the distance r, Y only on the direction. For 1s, Y is the same in every direction, so the orbital is a ball.',
      to: { orb: '1s', r: 1 },
      ms: 0,
      hold: 2200,
      terms: ['psi', 'angular'],
    },
    {
      id: 'walk',
      narration:
        'Move r outward. The marker on the plot, the circle on the cross-section and the shell in 3D move together. The probability P(r) peaks at 1 a0, the Bohr radius, then fades.',
      to: { r: 4 },
      ms: 3200,
      ease: 'linear',
      terms: ['radial', 'prob'],
    },
    {
      id: 'node',
      narration:
        'In 2s the radial part changes sign at r = 2 a0. There psi is zero on a whole sphere: a radial node, the pale ring between the orange core and the blue outer shell.',
      to: { orb: '2s', r: 2 },
      ms: 1600,
      terms: ['radial'],
    },
    {
      id: 'angle',
      narration:
        'In 2p_z the angular part is two lobes along z, one positive and one negative, with a nodal plane between them. The orbital is the radial part shaped by Y; P(r) now peaks at 4 a0.',
      to: { orb: '2pz', r: 4 },
      ms: 1800,
      terms: ['angular', 'psi'],
    },
    {
      id: 'd',
      narration:
        'In 3d_z2, Y has two lobes along z and a ring of opposite sign around the middle; the orbital copies that shape at every r, and P(r) peaks at 9 a0.',
      to: { orb: '3dz2', r: 9 },
      ms: 2000,
      terms: ['angular', 'prob'],
    },
  ],
};
