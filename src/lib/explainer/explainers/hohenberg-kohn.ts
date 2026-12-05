// E14: Hohenberg-Kohn, the density decides (M17.6, D-177). A row of potentials and the row of ground-state densities
// they make: each potential gives one density. Shifting a potential by a constant leaves its density unchanged (the
// theorem holds "up to a constant"). And the map runs backwards: from the density alone the potential comes back. For one
// electron the way back is explicit, V(x) - E = (hbar^2/2m) (sqrt n)'' / sqrt n, so the explainer computes it on the
// same grid the forward solver used.
// @source S-011 (Hohenberg-Kohn: the ground-state density fixes the potential up to a constant), S-047 (the 1D
// Schrodinger equation, solved by finite differences), S-031 (hbar^2 / 2m)
import { HBAR2_OVER_2M_EV_A2 } from '../../physics/constants';
import { makeGrid, solveLowest } from '../../physics/solver1d';
import { arrows, curve, fmt, labels } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const XMAX = 4; // Angstrom
const N = 199;
const SLOT = 4.4; // drawn spacing between shapes
const VZ = 0.25; // drawn height per eV
const NZ = 2.4; // drawn height per 1/Angstrom
const ROWS = { v: 2.2, n: -2.2 };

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

function build(p: Params) {
  const pick = Math.round(Number(p.pick));
  const shift = Number(p.shift);
  const inv = p.invert === true || p.invert === 'true';
  const layers: Layer[] = [];
  const shape = (k: number, f: ArrayLike<number>, row: number, z: number, cap = Infinity): Vec3[] => {
    const out: Vec3[] = [];
    for (let i = 0; i < N; i++) {
      const x = grid.x[i]!;
      if (Math.abs(x) > 2.2) continue;
      out.push([sx(k) + x * 0.85, row, Math.min(cap, z * f[i]!)]);
    }
    return out;
  };
  POTENTIALS.forEach((_, k) => {
    const pr = pair(k, k === pick ? shift : 0);
    const on = k === pick;
    layers.push(
      curve(shape(k, pr.V, ROWS.v, VZ, 3), on ? 'ink' : 'muted', on ? 'v-pick' : 'v-row', {
        name: `Potential: ${POTENTIALS[k]!.label}`,
        tube: on ? 0.05 : 0.025,
      }),
      curve(shape(k, pr.n, ROWS.n, NZ), on ? 'accent' : 'muted', on ? 'n-pick' : 'n-row', {
        name: `Its density: ${POTENTIALS[k]!.label}`,
        tube: on ? 0.05 : 0.025,
      }),
    );
  });
  const pk = pair(pick, shift);
  layers.push(
    arrows([[sx(pick) - 0.3, ROWS.v - 0.5, 0.3]], [[0, ROWS.n - ROWS.v + 1, 0]], 'accent', 'forward', {
      name: 'Potential to density',
      thickness: 0.04,
    }),
  );
  if (inv) {
    const back = invert(pk.n);
    const ok = reliable(pk.n);
    const pts: Vec3[] = [];
    for (let i = 0; i < N; i++)
      if (ok(i) && Math.abs(grid.x[i]!) <= 2.2)
        pts.push([sx(pick) + grid.x[i]! * 0.85, ROWS.v - 0.05, Math.min(3, VZ * (back[i]! + pk.E)) + 0.05]);
    layers.push(
      curve(pts, 'neg', 'v-back', { name: 'Potential recovered from the density', tube: 0.04 }),
      arrows([[sx(pick) + 0.3, ROWS.n + 0.5, 0.3]], [[0, ROWS.v - ROWS.n - 1, 0]], 'neg', 'backward', {
        name: 'Density back to potential',
        thickness: 0.04,
      }),
    );
  }
  layers.push(
    labels(
      [
        { text: 'potentials', at: [sx(0) - 2.8, ROWS.v, 0] },
        { text: 'densities', at: [sx(0) - 2.8, ROWS.n, 0] },
      ],
      'labels',
    ),
  );
  return {
    layers,
    describe:
      `Four potentials at the back and the ground-state density each one gives at the front. The ${POTENTIALS[pick]!.label} is picked` +
      (shift ? `, shifted up by ${fmt(shift)} eV: its density does not change` : '') +
      `. Its lowest energy is ${fmt(pk.E)} eV.` +
      (inv
        ? ' The red curve is the potential worked out from the density alone; it lies on the original.'
        : ''),
    readouts: [
      { label: 'picked', value: POTENTIALS[pick]!.label },
      { label: 'shift', value: `${fmt(shift)} eV` },
      { label: 'lowest energy', value: `${fmt(pk.E)} eV` },
    ],
    camera: { eye: [2, -15, 8] as Vec3, up: [0, 0, 1] as Vec3 },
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
    { kind: 'toggle', id: 'invert', label: 'Work the potential back out', value: false, physics: true },
  ],
  equation: String.raw`\htmlData{term=v}{V_{\text{ext}}(x)} \;\longleftrightarrow\; \htmlData{term=n}{n(x)}, \qquad \htmlData{term=back}{V(x) - E = \frac{\hbar^2}{2m}\,\frac{(\sqrt{n})''}{\sqrt{n}}}`,
  terms: [
    {
      id: 'v',
      label: 'V_ext',
      meaning: 'The external potential: the landscape the nuclei set.',
      groups: ['v-pick', 'v-row'],
    },
    {
      id: 'n',
      label: 'n(x)',
      meaning: 'The ground-state density that landscape produces.',
      groups: ['n-pick', 'n-row', 'forward'],
    },
    {
      id: 'back',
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
        const pk = pair(pick, shift);
        const inv = p.invert === true || p.invert === 'true';
        const back = invert(pk.n);
        const ok = reliable(pk.n);
        const pts = (f: (i: number) => number, keep: (i: number) => boolean) => {
          const out: [number, number][] = [];
          for (let i = 0; i < N; i++) if (keep(i) && Math.abs(grid.x[i]!) <= 3) out.push([grid.x[i]!, f(i)]);
          return out;
        };
        return {
          xLabel: 'x (A)',
          yLabel: 'V (eV)',
          xRange: [-3, 3],
          yRange: [0, 14],
          series: [
            {
              id: 'v-pick',
              label: 'potential',
              points: pts(
                (i) => Math.min(14, pk.V[i]!),
                () => true,
              ),
              color: 'ink',
            },
            ...(inv
              ? [
                  {
                    id: 'v-back',
                    label: 'from the density',
                    points: pts((i) => Math.min(14, back[i]! + pk.E), ok),
                    color: 'neg' as const,
                    dashed: true,
                  },
                ]
              : []),
          ],
          markers: [{ id: 'level', h: pk.E, label: `E = ${fmt(pk.E)} eV`, color: 'accent' }],
          describe:
            `The ${POTENTIALS[pick]!.label}${shift ? ` shifted by ${fmt(shift)} eV` : ''} and its lowest level at ${fmt(pk.E)} eV.` +
            (inv ? ' The dashed curve, worked out from the density and the level, lies on it.' : ''),
        };
      },
    },
  ],
  beats: [
    {
      id: 'rows',
      narration:
        'Four potentials at the back, and at the front the ground-state density each one gives. Different landscapes, different clouds.',
      to: { pick: 0, shift: 0, invert: false },
      ms: 0,
      hold: 2200,
      terms: ['v', 'n'],
    },
    {
      id: 'narrow',
      narration:
        'A narrower well squeezes the density; a well moved to the right moves it. Each potential leads to one density.',
      to: { pick: 2 },
      ms: 0,
      ease: 'cut',
      hold: 2400,
      terms: ['v', 'n'],
    },
    {
      id: 'shift',
      narration:
        'Lift the whole potential by 2 eV. The energy rises by exactly 2 eV but the density does not move: the density fixes V only up to a constant.',
      to: { shift: 2 },
      ms: 2200,
      terms: ['v', 'n'],
    },
    {
      id: 'back',
      narration:
        'The surprise runs backwards: from the density alone the potential can be worked out again. That is the Hohenberg-Kohn theorem, and it is why a density can stand in for the wavefunction.',
      to: { invert: true, shift: 0, pick: 3 },
      ms: 0,
      ease: 'cut',
      hold: 2800,
      terms: ['back'],
    },
  ],
};
