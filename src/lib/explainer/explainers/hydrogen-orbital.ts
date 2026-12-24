// E11: hydrogen orbitals as linked panels (M17.4, D-177; the author's reference picture). psi_nlm = R_nl(r) Y_lm(theta, phi):
// one radius r moves through every panel at once: the marker on the radial plot and the arcs on the orbital. The orbital
// is the solid inside |psi| = level, with a quarter cut out; the cut faces carry darker bands where |psi| is larger. All
// four orbitals have m = 0, so each solid is an outline turned about z. Beside it, Y_lm alone as a polar surface.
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
import { arrows, atoms, curve, fmt, labels, lines } from '../../viewer3d/kit';
import type { Color, Layer, MeshLayer, Params, Vec3 } from '../../viewer3d/types';
import { sampleFn, yRangeOf } from '../plot';
import type { ExplainerDef, PlotMarker } from '../types';

const HALF = 4; // drawn half width of the orbital
const YLM_AT: Vec3 = [5.6, 4.6, 0]; // where the angular part is drawn
const YLM_SIZE = [1.6, 2.4, 2.4]; // its largest distance, by l
const LIFT = 0.25; // the green arcs are held this far in front of the cut faces

/**
 * The orbitals the story visits: quantum numbers, the window of the radial plot (a0), the level of the outline (fraction
 * of the largest |psi|) and the radius drawn at the rim of the picture (a0).
 */
export const ORBITALS = {
  '1s': { n: 1, l: 0, m: 0, win: 6, iso: 0.06, rim: 4.2, bar: 1, name: '$1s$' },
  '2s': { n: 2, l: 0, m: 0, win: 16, iso: 0.04, rim: 10.5, bar: 2, name: '$2s$' },
  '2pz': { n: 2, l: 1, m: 0, win: 16, iso: 0.15, rim: 10.5, bar: 2, name: '$2p_z$' },
  '3dz2': { n: 3, l: 2, m: 0, win: 24, iso: 0.15, rim: 18, bar: 5, name: '$3d_{z²}$' },
} as const;
export type OrbitalKey = keyof typeof ORBITALS;

/** The middle of each lobe in the half plane (distance from z, height), where |psi| is largest there, and its sign. */
export const LOBES: Record<OrbitalKey, { at: [number, number]; sign: 1 | -1; ring?: boolean }[]> = {
  '1s': [{ at: [0, 0], sign: 1 }],
  '2s': [{ at: [0, 0], sign: 1 }], // and the shell of the other sign around it
  '2pz': [
    { at: [0, 2], sign: 1 },
    { at: [0, -2], sign: -1 },
  ],
  '3dz2': [
    { at: [0, 6], sign: 1 },
    { at: [0, -6], sign: 1 },
    { at: [6, 0], sign: -1, ring: true },
  ],
};

const orb = (p: Params) => ORBITALS[String(p.orb) as OrbitalKey];

/** psi_nlm at a point (x, y, z) in a0. */
export function psiAt(key: OrbitalKey, x: number, y: number, z: number): number {
  const o = ORBITALS[key];
  const r = Math.hypot(x, y, z);
  if (r < 1e-9) return o.l === 0 ? radial(o.n, 0, 0) * realYlm(0, 0, 0, 0, 1) : 0;
  return radial(o.n, o.l, r) * realYlm(o.l, o.m, x / r, y / r, z / r);
}

/** Where |psi| falls to `level` going from (x, z) in the direction (sin a, cos a): the distance in a0. */
export function edgeAt(
  key: OrbitalKey,
  at: [number, number],
  sign: number,
  a: number,
  level: number,
): number {
  const f = (t: number) => sign * psiAt(key, at[0] + t * Math.sin(a), 0, at[1] + t * Math.cos(a));
  if (f(0) <= level) return 0;
  let hi = 0;
  while (f(hi) > level && hi < 60) hi += 0.1;
  let lo = hi - 0.1;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (f(m) > level) lo = m;
    else hi = m;
  }
  return lo;
}

/** Bands of the cut faces, pale at the rim to deep in the middle, by sign. */
const BANDS: Record<1 | -1, Color[]> = {
  1: ['#f6c79c', '#ee9a55', '#cf5f0a'],
  [-1]: ['#b5cdf0', '#7aa3e3', '#3a69c0'],
};

/** Collects triangles per colour, each wound so that it faces along `out`. */
class Solid {
  readonly parts = new Map<string, MeshLayer & { indices: number[] }>();
  constructor(readonly scale: number) {}
  tri(color: Color, group: string, flat: boolean, name: string, out: Vec3, a: Vec3, b: Vec3, c: Vec3): void {
    const u = b.map((v, i) => v - a[i]!) as Vec3;
    const w = c.map((v, i) => v - a[i]!) as Vec3;
    const n: Vec3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (Math.hypot(...n) < 1e-9) return;
    const key = `${color}${group}`;
    let m = this.parts.get(key);
    if (!m) {
      m = { kind: 'mesh', positions: [], indices: [], color, group, name, flat, solid: true, outline: false };
      this.parts.set(key, m);
    }
    const at = m.positions.length / 3;
    const turn = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
    for (const p of [a, b, c]) for (const v of p) m.positions.push(v * this.scale);
    m.indices.push(at, turn ? at + 2 : at + 1, turn ? at + 1 : at + 2);
  }
  quad(
    color: Color,
    group: string,
    flat: boolean,
    name: string,
    out: Vec3,
    a: Vec3,
    b: Vec3,
    c: Vec3,
    d: Vec3,
  ) {
    this.tri(color, group, flat, name, out, a, b, c);
    this.tri(color, group, flat, name, out, a, c, d);
  }
}

/** The quarter x > 0, y < 0 is cut out: the solid runs from phi = 0 round to 270 degrees. */
const CUT = 1.5 * Math.PI;
const around = (x: number, z: number, phi: number): Vec3 => [x * Math.cos(phi), x * Math.sin(phi), z];
/** The two cut faces: their angle and the way they look. */
const FACES: [number, Vec3][] = [
  [0, [0, -1, 0]],
  [CUT, [1, 0, 0]],
];

/** The pieces that depend only on the orbital: built once and reused while r moves. */
const cache = new Map<OrbitalKey, Layer[]>();

function staticLayers(key: OrbitalKey): Layer[] {
  const hit = cache.get(key);
  if (hit) return hit;
  const o = ORBITALS[key];
  const first = LOBES[key][0]!;
  const peak = Math.abs(psiAt(key, first.at[0], 0, first.at[1]));
  const solid = new Solid(HALF / o.rim);
  const tone = (sign: 1 | -1): Color => (sign > 0 ? 'orange' : 'blue');
  const title = (sign: 1 | -1) => (sign > 0 ? 'psi > 0' : 'psi < 0');
  // one closed outline turned about z, with its bands on the two cut faces
  for (const lobe of LOBES[key]) {
    const top = Math.abs(psiAt(key, lobe.at[0], 0, lobe.at[1])) / peak;
    const levels = [o.iso, o.iso + 0.25 * (top - o.iso), o.iso + 0.6 * (top - o.iso)].map((x) => x * peak);
    const NA = lobe.ring ? 22 : 16;
    const NP = 17;
    const angle = (i: number) => ((lobe.ring ? 2 : 1) * Math.PI * i) / NA;
    const rims = levels.map((q) =>
      Array.from({ length: NA + 1 }, (_, i): [number, number] => {
        const t = edgeAt(key, lobe.at, lobe.sign, angle(i), q);
        return [lobe.at[0] + t * Math.sin(angle(i)), lobe.at[1] + t * Math.cos(angle(i))];
      }),
    );
    for (let i = 0; i < NA; i++) {
      const [p, q] = [rims[0]![i]!, rims[0]![i + 1]!];
      const a = angle(i + 0.5);
      for (let j = 0; j < NP; j++) {
        const [f0, f1] = [(CUT * j) / NP, (CUT * (j + 1)) / NP];
        const m = (f0 + f1) / 2;
        const out: Vec3 = [Math.sin(a) * Math.cos(m), Math.sin(a) * Math.sin(m), Math.cos(a)];
        solid.quad(
          tone(lobe.sign),
          'lobes',
          false,
          title(lobe.sign),
          out,
          around(...p, f0),
          around(...p, f1),
          around(...q, f1),
          around(...q, f0),
        );
      }
      for (const [phi, look] of FACES)
        rims.forEach((rim, k) => {
          const inner = rims[k + 1];
          const color = BANDS[lobe.sign][k]!;
          const [u, v] = [around(...rim[i]!, phi), around(...rim[i + 1]!, phi)];
          if (inner)
            solid.quad(
              color,
              'slice',
              true,
              'Cut face of psi',
              look,
              u,
              v,
              around(...inner[i + 1]!, phi),
              around(...inner[i]!, phi),
            );
          else solid.tri(color, 'slice', true, 'Cut face of psi', look, u, v, around(...lobe.at, phi));
        });
    }
  }
  if (key === '2s') {
    // the outer shell: between the two spheres where psi has fallen to the level on the negative side
    const f = (x: number) => -psiAt(key, x, 0, 0) / peak;
    const deepest = 4; // |R_20| is largest beyond its node at r = 4 a0
    const cross = (q: number, way: 1 | -1) => {
      let lo = deepest;
      let hi = way > 0 ? 40 : 2;
      for (let i = 0; i < 40; i++) {
        const m = (lo + hi) / 2;
        if (f(m) > q) lo = m;
        else hi = m;
      }
      return lo;
    };
    const levels = [o.iso, o.iso + 0.45 * (f(deepest) - o.iso), o.iso + 0.8 * (f(deepest) - o.iso)];
    const radii = [...levels.map((q) => cross(q, -1)), ...[...levels].reverse().map((q) => cross(q, 1))];
    const tones = [0, 1, 2, 1, 0];
    const [NA, NP] = [16, 18];
    for (let i = 0; i < NA; i++) {
      const [a0, a1] = [(Math.PI * i) / NA, (Math.PI * (i + 1)) / NA];
      const at = (rad: number, a: number, phi: number) => around(rad * Math.sin(a), rad * Math.cos(a), phi);
      for (const [rad, way] of [
        [radii[0]!, -1],
        [radii[5]!, 1],
      ] as const)
        for (let j = 0; j < NP; j++) {
          const [f0, f1] = [(CUT * j) / NP, (CUT * (j + 1)) / NP];
          const out = at(way, (a0 + a1) / 2, (f0 + f1) / 2);
          solid.quad(
            'blue',
            'lobes',
            false,
            title(-1),
            out,
            at(rad, a0, f0),
            at(rad, a0, f1),
            at(rad, a1, f1),
            at(rad, a1, f0),
          );
        }
      for (const [phi, look] of FACES)
        tones.forEach((t, k) =>
          solid.quad(
            BANDS[-1][t]!,
            'slice',
            true,
            'Cut face of psi',
            look,
            at(radii[k]!, a0, phi),
            at(radii[k]!, a1, phi),
            at(radii[k + 1]!, a1, phi),
            at(radii[k + 1]!, a0, phi),
          ),
        );
    }
  }
  // the angular part as a polar surface: distance |Y|, colour the sign
  const angular = new Solid(1);
  const top = Math.abs(realYlmAngles(o.l, o.m, 0, 0));
  const [NT, NF] = [o.l === 0 ? 10 : 18, 14];
  const size = YLM_SIZE[o.l]!;
  const polar = (i: number, j: number): Vec3 => {
    const th = (Math.PI * i) / NT;
    const ph = (2 * Math.PI * j) / NF;
    const d = (Math.abs(realYlmAngles(o.l, o.m, th, ph)) / top) * size;
    return [
      YLM_AT[0] + d * Math.sin(th) * Math.cos(ph),
      YLM_AT[1] + d * Math.sin(th) * Math.sin(ph),
      YLM_AT[2] + d * Math.cos(th),
    ];
  };
  for (let i = 0; i < NT; i++)
    for (let j = 0; j < NF; j++) {
      const th = (Math.PI * (i + 0.5)) / NT;
      const ph = (2 * Math.PI * (j + 0.5)) / NF;
      const sign = realYlmAngles(o.l, o.m, th, ph) < 0 ? -1 : 1;
      const q = [polar(i, j), polar(i, j + 1), polar(i + 1, j + 1), polar(i + 1, j)] as const;
      // the surface leans on its radius: outwards is away from the middle of its own lobe
      const mid = q.reduce((s, p) => s.map((v, k) => v + p[k]! / 4) as Vec3, [0, 0, 0] as Vec3);
      const lobeZ = Math.abs(Math.cos(th)) > 0.577 || o.l === 1 ? Math.sign(Math.cos(th)) * size * 0.5 : 0;
      const ringR = o.l === 2 && Math.abs(Math.cos(th)) <= 0.577 ? size * 0.25 : 0;
      const core: Vec3 = [
        YLM_AT[0] + ringR * Math.cos(ph),
        YLM_AT[1] + ringR * Math.sin(ph),
        YLM_AT[2] + (o.l === 0 ? 0 : lobeZ),
      ];
      const out = mid.map((v, k) => v - core[k]!) as Vec3;
      angular.quad(tone(sign), 'ylm', false, 'Angular part Y_lm', out, ...q);
    }
  const out: Layer[] = [...solid.parts.values(), ...angular.parts.values()];
  cache.set(key, out);
  return out;
}

function build(p: Params) {
  const key = String(p.orb) as OrbitalKey;
  const o = ORBITALS[key];
  const r = Number(p.r);
  const s = HALF / o.rim; // drawn units per a0
  const rd = r * s;
  const label = orbitalLabel(o.n, o.l, o.m);
  // the sphere of radius r, shown where the cut lets it be seen: an arc on each cut face and one across the gap
  const arc = (f: (a: number) => Vec3, n: number) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const tip: Vec3 = [rd * Math.sin(1.15), -LIFT, rd * Math.cos(1.15)];
  const side = 0.7711; // the page's right in scene directions, for the scale bar
  const up = 0.6367;
  const bar = o.bar * s;
  const layers: Layer[] = [
    ...staticLayers(key),
    lines(
      [
        [
          [0, 0, -HALF - 0.3],
          [0, 0, HALF + 0.2],
        ],
      ],
      'ink',
      'axis',
      { name: 'z axis', px: 1.6 },
    ),
    arrows([[0, 0, HALF + 0.1]], [[0, 0, 0.7]], 'ink', 'axis', { px: 1.6 }),
    atoms([[0.06, -0.06, 0]], 0.11, 'ink', 'axis', { name: 'Nucleus' }),
  ];
  if (rd > 0.05)
    layers.push(
      curve(
        arc((t) => [rd * Math.sin(Math.PI * t), -LIFT, rd * Math.cos(Math.PI * t)], 40),
        'green',
        'shell',
        {
          name: 'Distance r from the nucleus',
          px: 3.4,
        },
      ),
      curve(
        arc((t) => [LIFT, -rd * Math.sin(Math.PI * t), rd * Math.cos(Math.PI * t)], 40),
        'green',
        'shell',
        { px: 3.4 },
      ),
      curve(
        arc((t) => [rd * Math.sin((Math.PI / 2) * t), -rd * Math.cos((Math.PI / 2) * t), 0], 24),
        'green',
        'shell',
        { px: 2.2 },
      ),
      arrows([[0.06, -LIFT, 0]], [[tip[0] - 0.06, 0, tip[2]]], 'green', 'shell', { name: 'r', px: 4.5 }),
    );
  layers.push(
    labels(
      [
        {
          text: `$r$ = ${fmt(r, 1)} a0`,
          at: [-3.4 * side, -3.4 * up, -HALF - 0.4],
          color: 'green',
          size: 18,
          anchor: 'middle',
        },
      ],
      'shell',
    ),
    labels(
      [
        { text: '$z$', at: [-0.35, -0.3, HALF + 0.75], size: 17 },
        {
          text: `surface: $|psi|$ = ${Math.round(o.iso * 100)}% of its peak`,
          at: [0, 0, -HALF - 1.4],
          size: 14,
        },
        { text: o.name, at: [-2.9 * side, -2.9 * up, HALF + 0.1], size: 24 },
      ],
      'axis',
    ),
    labels(
      [
        {
          text: `$Y_{${o.l}${o.m}}$: direction only`,
          at: [YLM_AT[0], YLM_AT[1], YLM_SIZE[o.l]! + 0.7],
          color: 'rust',
          size: 17,
        },
      ],
      'ylm',
    ),
    lines(
      [
        [
          [YLM_AT[0] - (bar / 2) * side, YLM_AT[1] - (bar / 2) * up, -HALF + 0.2],
          [YLM_AT[0] + (bar / 2) * side, YLM_AT[1] + (bar / 2) * up, -HALF + 0.2],
        ],
      ],
      'ink',
      'axis',
      { name: 'Scale of the orbital', px: 3 },
    ),
    labels([{ text: `scale: ${o.bar} a0`, at: [YLM_AT[0], YLM_AT[1], -HALF - 0.4], size: 14 }], 'axis'),
  );
  const R = radial(o.n, o.l, r);
  const nodes = radialNodeRadii(o.n, o.l);
  return {
    layers,
    describe:
      `The ${label} orbital of hydrogen as a solid with a quarter cut out: it holds every point where |psi| is above ` +
      `${Math.round(o.iso * 100)} percent of its largest value. Orange is positive, blue is negative, and the cut faces ` +
      'are darker where |psi| is larger. Each orbital is drawn to its own scale. ' +
      (nodes.length
        ? `psi is zero on a sphere of radius ${nodes.map((x) => fmt(x, 1)).join(' and ')} a0 (a radial node). `
        : '') +
      `Green arcs mark the distance r = ${fmt(r, 1)} a0, where R is ${fmt(R, 3)}. To the right, the angular part ` +
      `Y_lm on its own: ${o.l === 0 ? 'a ball, the same in every direction' : o.l === 1 ? 'two lobes along z of opposite sign' : 'two lobes along z and a ring of opposite sign around the middle'}.`,
    readouts: [
      { label: '$r$', value: `${fmt(r, 2)} a0` },
      { label: '$R_{nl}(r)$', value: fmt(R, 4) },
      { label: 'most probable $r$', value: `${fmt(mostProbableRadius(o.n, o.l), 2)} a0` },
    ],
    camera: { eye: [9, -10.9, 7] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [2, 2, 0] as Vec3, radius: 8 },
    axes: ['x', 'y', 'z'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'hydrogen-orbital',
  title: 'Hydrogen orbitals: one radius through every panel',
  summary:
    'An orbital is a radial part times an angular part; follow one distance r through the plot and the solid shape.',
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
      color: 'orange',
      label: '$psi_{nlm}$',
      meaning:
        'The orbital: the solid with a quarter cut out, orange where psi is positive and blue where it is negative.',
      groups: ['lobes', 'slice'],
    },
    {
      id: 'radial',
      color: 'green',
      label: '$R_{nl}(r)$',
      meaning:
        'The radial part: how psi changes with the distance r from the nucleus. The marker and the green arcs sit at r.',
      groups: ['R', 'shell', 'r-mark'],
    },
    {
      id: 'angular',
      color: 'rust',
      label: '$Y_{lm}$',
      meaning: 'The angular part: how psi changes with direction. Drawn on its own to the right.',
      groups: ['ylm'],
    },
    {
      id: 'prob',
      color: 'teal',
      label: '$P(r)$',
      meaning: 'The radial probability: how likely the electron is at distance r, the shaded curve.',
      groups: ['P', 'P-mark'],
    },
  ],
  views: [{ id: 'main', title: 'The orbital, cut open, and its angular part', build, sway: 9 }],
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
          xLabel: '$r$ (a0)',
          yLabel: '$R$ and $P$ (scaled)',
          xRange: [0, o.win],
          yRange: yRangeOf([R, P]),
          series: [
            { id: 'P', label: '$P(r)$, scaled', points: P, color: 'teal', fill: true },
            { id: 'R', label: '$R_{nl}(r)$', points: R, color: 'green' },
          ],
          markers: [
            ...nodes.map((x, i): PlotMarker =>
              i === 0
                ? { id: 'nodes', x, label: 'node', color: 'muted' }
                : { id: 'nodes', x, color: 'muted' },
            ),
            { id: 'r-mark', x: Math.min(r, o.win), label: '$r$', color: 'green' },
            {
              id: 'P-mark',
              x: Math.min(r, o.win),
              y: (radialProbability(o.n, o.l, r) / Pmax) * Rmax,
              color: 'teal',
            },
            { id: 'r-mark', x: Math.min(r, o.win), y: radial(o.n, o.l, r), color: 'green' },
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
        'The simplest orbital, 1s, cut open like a fruit. An orbital is two parts multiplied: R depends only on the distance r, Y only on the direction. Here Y is the same in every direction, so the orbital is a ball.',
      to: { orb: '1s', r: 1 },
      ms: 0,
      hold: 4600,
      terms: ['psi', 'angular'],
    },
    {
      id: 'walk',
      narration:
        'Move r outward: the marker on the plot and the green arcs on the cut faces move together. The probability P(r) peaks at 1 Bohr radius, then fades.',
      to: { r: 4 },
      ms: 4800,
      ease: 'linear',
      hold: 1600,
      terms: ['radial', 'prob'],
    },
    {
      id: 'node',
      narration:
        'In 2s the radial part changes sign at a distance of 2 Bohr radii. There psi is zero on a whole sphere, a radial node: the empty gap between the orange core and the blue shell.',
      to: { orb: '2s', r: 2 },
      ms: 2600,
      hold: 4200,
      terms: ['radial'],
    },
    {
      id: 'angle',
      narration:
        'In 2p the angular part has two lobes along z, one positive and one negative, with a flat node between them. The orbital is R shaped by Y, and P(r) now peaks at 4 Bohr radii.',
      to: { orb: '2pz', r: 4 },
      ms: 2600,
      hold: 4400,
      terms: ['angular', 'psi'],
    },
    {
      id: 'd',
      narration:
        'In this 3d orbital, Y has two lobes along z and a ring of the opposite sign around the middle. The orbital copies that shape at every r, and P(r) peaks at 9 Bohr radii.',
      to: { orb: '3dz2', r: 9 },
      ms: 3200,
      hold: 4600,
      terms: ['angular', 'prob'],
    },
  ],
};
