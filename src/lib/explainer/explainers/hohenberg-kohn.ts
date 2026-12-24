// E14: Hohenberg-Kohn, the density decides (M17.6, D-177). A row of potentials and the row of ground-state densities
// they make: each potential gives one density. Shifting a potential by a constant leaves its density unchanged (the
// theorem holds "up to a constant"). And the map runs backwards: from the density alone the potential comes back. For one
// electron the way back is explicit, V(x) - E = (hbar^2/2m) (sqrt n)'' / sqrt n, so the explainer computes it on the
// same grid the forward solver used.
// @source S-011 (Hohenberg-Kohn: the ground-state density fixes the potential up to a constant), S-047 (the 1D
// Schrodinger equation, solved by finite differences), S-031 (hbar^2 / 2m)
import { HBAR2_OVER_2M_EV_A2 } from '../../physics/constants';
import { makeGrid, solveLowest } from '../../physics/solver1d';
import { smooth } from '../../figure/board';
import { frame4, quad } from '../../figure/shapes3d';
import { arrows, curve, fmt, labels } from '../../viewer3d/kit';
import type { Color, Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const XMAX = 4; // Angstrom
const N = 199;
const HALF = 2.2; // half-width of x shown for each well, Angstrom
const SLOT = 4.7; // drawn spacing between wells
const XS = 0.88; // drawn x per Angstrom
const VZ = 0.56; // drawn height per eV
const CAP = 7.5; // drawn walls are cut off this far above the bottom of the well, eV
const NZ = 4.6; // drawn height per 1/Angstrom
const DEPTH = 1.5; // front to back
const ROWS = { v: 2.6, n: -3.8 }; // front face of each row
const FLOOR = -0.35;

export const POTENTIALS: { id: string; label: string; f: (x: number) => number }[] = [
  { id: 'wide', label: 'wide well', f: (x) => 1.5 * x * x },
  { id: 'narrow', label: 'narrow well', f: (x) => 6 * x * x },
  { id: 'shifted', label: 'well moved right', f: (x) => 1.5 * (x - 1) ** 2 },
  { id: 'double', label: 'double well', f: (x) => 0.8 * (x * x - 2) ** 2 },
];

const grid = makeGrid(-XMAX, XMAX, N);

export interface Pair {
  V: Float64Array;
  n: Float64Array;
  E: number;
}

/** Ground state of one electron in potential k plus a constant shift (eV). */
export function pair(k: number, shift = 0): Pair {
  const V = grid.x.map((x) => POTENTIALS[k]!.f(x) + shift);
  const s = solveLowest(HBAR2_OVER_2M_EV_A2, grid.h, V, 1);
  const psi = s.states[0]!;
  const sign = psi[(N - 1) / 2]! < 0 ? -1 : 1;
  return { V, n: psi.map((v) => (sign * v) ** 2), E: s.energies[0]! };
}

/** The way back: V(x) - E from the density alone, (hbar^2/2m) (sqrt n)'' / sqrt n on the same grid (walls are zero). */
export function invert(n: ArrayLike<number>): Float64Array {
  const r = Float64Array.from({ length: n.length }, (_, i) => Math.sqrt(n[i]!));
  const h2 = grid.h * grid.h;
  return r.map((v, i) => {
    const l = i > 0 ? r[i - 1]! : 0;
    const rr = i < r.length - 1 ? r[i + 1]! : 0;
    return (HBAR2_OVER_2M_EV_A2 * (l - 2 * v + rr)) / (h2 * v);
  });
}

/** Grid indices where the density is large enough for the way back to be well conditioned. */
const reliable = (n: ArrayLike<number>) => {
  let m = 0;
  for (let i = 0; i < n.length; i++) m = Math.max(m, n[i]!);
  return (i: number) => n[i]! > 1e-4 * m;
};

const sx = (k: number) => (k - (POTENTIALS.length - 1) / 2) * SLOT;

const ground = new Map<number, Pair>();
/** The picked well: solved once, then lifted by the constant (the solver gives the same, see the test). */
function well(k: number, shift = 0): Pair {
  let g = ground.get(k);
  if (!g) ground.set(k, (g = pair(k)));
  return shift ? { V: g.V.map((v) => v + shift), n: g.n, E: g.E + shift } : g;
}

/** A solid block under a curve: front face, lit top that follows the curve, right end, and an ink edge. */
function block(top: readonly Vec3[], floor: number, tone: Color, group: string, name: string): Layer[] {
  if (top.length < 2) return [];
  const front: number[] = [];
  const roof: number[] = [];
  const index: number[] = [];
  top.forEach(([x, y, z], i) => {
    front.push(x, y, z, x, y, floor);
    roof.push(x, y, z, x, y + DEPTH, z);
    if (i) {
      const a = 2 * i;
      index.push(a - 2, a - 1, a + 1, a - 2, a + 1, a);
    }
  });
  const [x, y, z] = top[top.length - 1]!;
  return [
    { kind: 'mesh', positions: roof, indices: index, color: tone, group, name, outline: false },
    { kind: 'mesh', positions: front, indices: index, color: tone, group, flat: true, outline: false },
    quad([x, y, floor], [x, y + DEPTH, floor], [x, y + DEPTH, z], [x, y, z], tone, group, { flat: false }),
    curve(
      top.map(([a, b, c]): Vec3 => [a, b - 0.05, c]),
      'ink',
      group,
      { px: 1.8 },
    ),
  ];
}

const flag = (v: Params[string] | undefined) => Math.min(1, Math.max(0, Number(v)));

function build(p: Params) {
  const pick = Math.round(Number(p.pick));
  const shift = Number(p.shift);
  const inv = flag(p.invert);
  const layers: Layer[] = [];
  const shape = (k: number, f: (i: number) => number, row: number, every: number): Vec3[] => {
    const out: Vec3[] = [];
    for (let i = 3; i < N; i += every) {
      const x = grid.x[i]!;
      if (Math.abs(x) <= HALF + 1e-9) out.push([sx(k) + x * XS, row, f(i)]);
    }
    return out;
  };
  const lift = shift * VZ;
  // the tile under the picked pair slides from one well to the next
  const tile = sx(smooth(p, 'pick'));
  const w = SLOT / 2 - 0.12;
  const [t0, t1, tz] = [ROWS.n - 0.5, ROWS.v + DEPTH + 0.3, FLOOR - 0.02];
  // laid in strips, so the parts behind a block are drawn behind it
  const strips = 12;
  for (let i = 0; i < strips; i++) {
    const [a, b] = [0, 1].map((d) => t0 + ((t1 - t0) * (i + d)) / strips) as [number, number];
    layers.push({
      ...quad([tile - w, a, tz], [tile + w, a, tz], [tile + w, b, tz], [tile - w, b, tz], 'amber', 'tile', {
        opacity: 0.35,
        name: 'The picked pair',
      }),
      outline: false,
    });
  }
  layers.push(
    frame4(
      [tile - w, t0, tz],
      [tile + w, t0, tz],
      [tile + w, t1, tz],
      [tile - w, t1, tz],
      'amber',
      'tile',
      2,
    ),
  );
  POTENTIALS.forEach((q, k) => {
    const on = k === pick;
    const up = on ? lift : 0;
    const pr = well(k);
    const V = shape(k, (i) => VZ * Math.min(CAP, pr.V[i]!) + up, ROWS.v, 4);
    if (on && up > 0.01)
      layers.push(
        ...block(
          [
            [sx(k) - HALF * XS + 0.06, ROWS.v, up + FLOOR],
            [sx(k) + HALF * XS - 0.06, ROWS.v, up + FLOOR],
          ],
          FLOOR,
          'rust',
          'lift',
          'The constant added to the potential',
        ),
      );
    if (on && inv > 0) {
      // the potential is taken away and built again from the density, left to right; the ink line is the original
      const back = invert(pr.n);
      const ok = reliable(pr.n);
      const edge = sx(k) + (2 * inv - 1) * (HALF * XS + 0.05);
      const pts = shape(k, (i) => (ok(i) ? VZ * Math.min(CAP, back[i]! + pr.E) + up : NaN), ROWS.v, 4);
      layers.push(
        ...block(
          pts.filter(([x, , z]) => Number.isFinite(z) && x <= edge),
          up + FLOOR,
          'green',
          'v-back',
          'Potential worked out from the density',
        ),
        curve(V, 'ink', 'v-pick', { px: 1.8, name: `Potential: ${q.label}` }),
      );
    } else layers.push(...block(V, up + FLOOR, 'amber', on ? 'v-pick' : 'v-row', `Potential: ${q.label}`));
    layers.push(
      ...block(
        shape(k, (i) => NZ * pr.n[i]!, ROWS.n, 4),
        FLOOR,
        'teal',
        on ? 'n-pick' : 'n-row',
        `Its density: ${q.label}`,
      ),
    );
    // the lowest level: a purple bar in the well, wherever V lies below E
    const z = VZ * pr.E + up;
    let from: number | undefined;
    for (let i = 0; i <= N; i++) {
      const open = i < N && Math.abs(grid.x[i]!) <= HALF && pr.V[i]! <= pr.E;
      if (open) from ??= i;
      else if (from !== undefined) {
        const [x0, x1] = [sx(k) + grid.x[from]! * XS, sx(k) + grid.x[i - 1]! * XS];
        layers.push(
          quad(
            [x0, ROWS.v + 0.1, z],
            [x1, ROWS.v + 0.1, z],
            [x1, ROWS.v + DEPTH - 0.1, z],
            [x0, ROWS.v + DEPTH - 0.1, z],
            'purple',
            on ? 'level' : 'level-row',
            { name: 'Lowest energy level' },
          ),
        );
        from = undefined;
      }
    }
  });
  const pk = well(pick, shift);
  const [ya, yb] = [ROWS.v - 0.4, ROWS.n + DEPTH + 0.25];
  const x = sx(pick);
  layers.push(
    inv > 0
      ? arrows([[x, yb, 0.1]], [[0, ya - yb, 0]], 'green', 'backward', {
          name: 'Density back to potential',
          px: 6,
        })
      : arrows([[x, ya, 0.1]], [[0, yb - ya, 0]], 'teal', 'forward', { name: 'Potential to density', px: 6 }),
    labels(
      [
        { text: '$V(x)$', at: [sx(0) - 2.9, ROWS.v, 1.2], color: 'amber', size: 19 },
        ...(lift > 0.3
          ? [
              {
                text: `+${fmt(shift, 1)} eV`,
                at: [x + 1.2, ROWS.v - 1.1, FLOOR] as Vec3,
                color: 'rust' as const,
                size: 16,
              },
            ]
          : []),
      ],
      'v-pick',
    ),
    labels([{ text: '$n(x)$', at: [sx(0) - 2.9, ROWS.n, 0.5], color: 'teal', size: 19 }], 'n-pick'),
    labels(
      [
        {
          text: `walls cut off ${CAP} eV above the bottom`,
          at: [(sx(1) + sx(2)) / 2, ROWS.v + DEPTH, VZ * CAP + 2 * VZ + 0.7],
          size: 13,
          color: 'muted',
        },
      ],
      'names',
    ),
    labels(
      POTENTIALS.map((q, k) => ({
        text: q.label,
        at: [sx(k), ROWS.n - 0.6, FLOOR - 0.5] as Vec3,
        size: 14,
        color: k === pick ? ('ink' as const) : ('muted' as const),
      })),
      'names',
    ),
  );
  return {
    layers,
    describe:
      `Four potentials at the back, each a solid valley with its lowest energy level as a purple bar, and in front of each the ground-state density it gives. The ${POTENTIALS[pick]!.label} is picked` +
      (shift ? `, lifted by ${fmt(shift)} eV: its density does not change` : '') +
      `. Its lowest energy is ${fmt(pk.E)} eV. Walls taller than ${CAP} eV above the bottom of a well are cut off flat.` +
      (inv > 0
        ? ` The green valley is the potential worked out from the density alone${inv < 1 ? ', still being built' : ''}; it lies on the original line.`
        : ''),
    readouts: [
      { label: 'picked', value: POTENTIALS[pick]!.label },
      { label: 'shift', value: `${fmt(shift)} eV` },
      { label: 'lowest energy', value: `${fmt(pk.E)} eV` },
    ],
    camera: { eye: [2.5, -15, 10.5] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0.8] as Vec3, radius: 9 },
    axes: ['', '', ''] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'hohenberg-kohn',
  title: 'Hohenberg-Kohn: the density decides',
  summary:
    'Each potential gives one ground-state density, and from the density the potential can be worked back out, up to a constant.',
  badge: 'toy-model',
  banner:
    'A model: one electron on a line, where the way back from density to potential can be written down exactly.',
  sources: ['S-011', 'S-047', 'S-031'],
  params: [
    { kind: 'step', id: 'pick', label: 'Potential', min: 0, max: 3, value: 0, physics: true },
    {
      kind: 'slider',
      id: 'shift',
      label: 'Add a constant',
      min: 0,
      max: 3,
      step: 0.05,
      value: 0,
      unit: 'eV',
      digits: 2,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'invert',
      label: 'Work the potential back out',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=v}{V_{\text{ext}}(x)} \;\longleftrightarrow\; \htmlData{term=n}{n(x)}, \qquad \htmlData{term=back}{V(x) - E = \frac{\hbar^2}{2m}\,\frac{(\sqrt{n})''}{\sqrt{n}}}`,
  terms: [
    {
      id: 'v',
      color: 'amber',
      label: 'V_ext',
      meaning: 'The external potential: the landscape the nuclei set.',
      groups: ['v-pick', 'v-row', 'lift', 'level', 'level-row'],
    },
    {
      id: 'n',
      color: 'teal',
      label: 'n(x)',
      meaning: 'The ground-state density that landscape produces.',
      groups: ['n-pick', 'n-row', 'forward'],
    },
    {
      id: 'back',
      color: 'green',
      label: 'the way back',
      meaning:
        'For one electron, the potential follows from the density by this formula, up to the constant E.',
      groups: ['v-back', 'backward'],
    },
  ],
  views: [{ id: 'main', title: 'Potentials and their densities', build }],
  plots: [
    {
      id: 'pair',
      title: 'Picked potential',
      build(p) {
        const pick = Math.round(Number(p.pick));
        const shift = Number(p.shift);
        const pk = well(pick, shift);
        const inv = flag(p.invert);
        const edge = -3 + 6 * inv;
        const back = invert(pk.n);
        const ok = reliable(pk.n);
        const pts = (f: (i: number) => number, keep: (i: number) => boolean) => {
          const out: [number, number][] = [];
          for (let i = 0; i < N; i++) if (keep(i) && Math.abs(grid.x[i]!) <= 3) out.push([grid.x[i]!, f(i)]);
          return out;
        };
        return {
          xLabel: 'x (Å)',
          yLabel: 'V (eV)',
          xRange: [-3, 3],
          yRange: [0, 14],
          series: [
            {
              id: 'v-pick',
              label: 'potential',
              points: pts(
                (i) => pk.V[i]!,
                (i) => pk.V[i]! <= 14,
              ),
              color: 'amber',
              fill: true,
            },
            ...(inv > 0
              ? [
                  {
                    id: 'v-back',
                    label: 'from the density',
                    points: pts(
                      (i) => back[i]! + pk.E,
                      (i) => ok(i) && back[i]! + pk.E <= 14 && grid.x[i]! <= edge,
                    ),
                    color: 'green' as const,
                  },
                ]
              : []),
          ],
          markers: [{ id: 'level', h: pk.E, label: `E = ${fmt(pk.E)} eV`, color: 'purple' }],
          describe:
            `The ${POTENTIALS[pick]!.label}${shift ? ` shifted by ${fmt(shift)} eV` : ''} and its lowest level at ${fmt(pk.E)} eV. Walls above 14 eV run off the top.` +
            (inv > 0 ? ' The green curve, worked out from the density and the level, lies on it.' : ''),
        };
      },
    },
  ],
  beats: [
    {
      id: 'rows',
      narration:
        'Four landscapes at the back, and in front of each the ground-state density it gives. The purple bar is the lowest energy level.',
      to: { pick: 0, shift: 0, invert: 0 },
      ms: 0,
      hold: 4200,
      terms: ['v', 'n'],
    },
    {
      id: 'narrow',
      narration:
        'A narrower well squeezes the density; a well moved to the right moves it. Each potential leads to one density.',
      to: { pick: 2 },
      ms: 5000,
      hold: 2400,
      terms: ['v', 'n'],
    },
    {
      id: 'shift',
      narration:
        'Lift the whole potential by 2 eV. The energy rises by exactly 2 eV but the density does not move: the density fixes V only up to a constant.',
      to: { shift: 2 },
      ms: 3600,
      hold: 3600,
      terms: ['v', 'n'],
    },
    {
      id: 'double',
      narration:
        'Put it back, go to the double well and take its potential away in thought. Only the density is left, with its broad, flat top. Is that enough?',
      to: { shift: 0, pick: 3 },
      ms: 2400,
      hold: 3000,
      terms: ['n'],
    },
    {
      id: 'back',
      narration:
        'It is. From the density alone the potential comes back, point by point, onto the original line. That is the Hohenberg-Kohn theorem, and it is why a density can stand in for the wavefunction.',
      to: { invert: 1 },
      ms: 5000,
      hold: 4600,
      terms: ['back', 'n'],
    },
  ],
};
