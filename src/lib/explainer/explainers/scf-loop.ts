// E16: the self-consistent field loop (M17.6, D-177). A density goes in, the potential is built from it, the orbital
// is solved in that potential, a new density comes out, and the next input is a mix of the two. The loop turns until the
// change is below the threshold; the log table and the convergence plot show every turn. The model is two electrons in
// one orbital on a line (soft-Coulomb atom, Hartree-Fock for a closed shell), the same loop a Kohn-Sham code runs with a
// V_xc in place of exchange.
// @source S-011 and S-012 (the self-consistent cycle), S-143 (soft-Coulomb model atom), S-048 (closed-shell Hartree-Fock
// for two electrons), S-031 (hartree to eV)
import { runScf, type ScfResult } from '../../physics/scf1d';
import { arrows, curve, fmt, labels } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const TOL = 1e-6;
const XR = 7; // drawn half-width, bohr
const NZ = 3; // drawn height per unit density
const VZ = 0.7; // drawn height per hartree
const LANES = { nin: 2.4, veff: 0, nout: -2.4 };

const cache = new Map<number, ScfResult>();
/** The loop for a mixing parameter, run once to the threshold and kept. */
export function loop(alpha: number): ScfResult {
  const hit = cache.get(alpha);
  if (hit) return hit;
  const r = runScf({ alpha, tol: TOL });
  cache.set(alpha, r);
  return r;
}

/** The iteration shown for the step parameter, clamped to the iterations the loop took. */
export function iterationOf(p: Params) {
  const r = loop(Number(p.alpha));
  const i = Math.min(r.iterations.length, Math.max(1, Math.round(Number(p.it))));
  return { r, it: r.iterations[i - 1]!, i };
}

function lane(r: ScfResult, f: ArrayLike<number>, y: number, k: number): Vec3[] {
  const out: Vec3[] = [];
  for (let j = 0; j < r.x.length; j++) if (Math.abs(r.x[j]!) <= XR) out.push([r.x[j]!, y, k * f[j]!]);
  return out;
}

function build(p: Params) {
  const { r, it, i } = iterationOf(p);
  const stage = Math.round(Number(p.stage));
  const layers: Layer[] = [
    curve(lane(r, it.densityIn, LANES.nin, NZ), 'accent', 'n-in', {
      name: 'Density in',
      tube: stage === 0 ? 0.06 : 0.035,
    }),
  ];
  if (stage >= 1)
    layers.push(
      curve(lane(r, it.potential, LANES.veff, VZ), 'ink', 'v-eff', {
        name: 'Potential built from it',
        tube: 0.04,
      }),
      arrows([[0, LANES.nin - 0.4, 1.6]], [[0, -1.6, 0]], 'muted', 'flow', {
        name: 'Build the potential',
        thickness: 0.03,
      }),
    );
  if (stage >= 2)
    layers.push(
      curve(lane(r, it.densityOut, LANES.nout, NZ), 'neg', 'n-out', { name: 'Density out', tube: 0.045 }),
      arrows([[0, LANES.veff - 0.4, 1.6]], [[0, -1.6, 0]], 'muted', 'flow', {
        name: 'Solve for the orbital',
        thickness: 0.03,
      }),
    );
  if (stage >= 3)
    layers.push(
      arrows([[XR + 0.6, LANES.nout, 0.8]], [[0, LANES.nin - LANES.nout, 0]], 'pos', 'mix', {
        name: 'Mix and go round again',
        thickness: 0.04,
      }),
    );
  layers.push(
    labels(
      [
        { text: 'n in', at: [-XR - 0.8, LANES.nin, 0] },
        ...(stage >= 1 ? [{ text: 'V_eff', at: [-XR - 0.8, LANES.veff, 0] as Vec3 }] : []),
        ...(stage >= 2 ? [{ text: 'n out', at: [-XR - 0.8, LANES.nout, 0] as Vec3 }] : []),
        ...(stage >= 3 ? [{ text: 'mix', at: [XR + 1.2, 0, 1.4] as Vec3 }] : []),
      ],
      'labels',
    ),
  );
  return {
    layers,
    describe:
      `Iteration ${i} of ${r.iterations.length} with mixing ${fmt(Number(p.alpha), 1)}. At the back the density that goes in` +
      (stage >= 1 ? ', in the middle the potential built from it' : '') +
      (stage >= 2 ? ', at the front the density of the new orbital' : '') +
      (stage >= 3 ? ', and an arrow that mixes the two and goes round again' : '') +
      `. The change between in and out is ${it.residual.toExponential(1)}; the loop stops below ${TOL.toExponential(0)}.`,
    readouts: [
      { label: 'iteration', value: `${i} of ${r.iterations.length}` },
      { label: 'energy', value: `${fmt(it.totalEnergy, 5)} hartree` },
      { label: 'change in n', value: it.residual.toExponential(1) },
    ],
    camera: { eye: [10, -12, 8] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 8 },
    axes: ['x (bohr)', '', ''] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'scf-loop',
  title: 'The self-consistent field loop',
  summary: 'Density in, potential out, new density, mix, and round again until the density stops changing.',
  badge: 'toy-model',
  banner:
    'A model: two electrons in one orbital on a line, with exact exchange in place of an approximate V_xc. Atomic units.',
  sources: ['S-011', 'S-012', 'S-143', 'S-048', 'S-031'],
  params: [
    { kind: 'step', id: 'it', label: 'Iteration', min: 1, max: 30, value: 1, physics: true },
    {
      kind: 'step',
      id: 'stage',
      label: 'Step within the iteration',
      min: 0,
      max: 3,
      value: 0,
      physics: true,
    },
    {
      kind: 'select',
      id: 'alpha',
      label: 'Mixing alpha',
      options: [
        { value: '1', label: '1.0 (take the new density)' },
        { value: '0.5', label: '0.5' },
        { value: '0.3', label: '0.3' },
      ],
      value: '0.3',
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=nin}{n_{\text{in}}} \to \htmlData{term=veff}{V_{\text{eff}}[n]} \to \varphi \to \htmlData{term=nout}{n_{\text{out}}}, \qquad \htmlData{term=mix}{n_{\text{next}} = (1-\alpha)\,n_{\text{in}} + \alpha\,n_{\text{out}}}`,
  terms: [
    { id: 'nin', label: 'n in', meaning: 'The density this turn starts from.', groups: ['n-in'] },
    {
      id: 'veff',
      label: 'V_eff',
      meaning: 'The potential built from that density: the nucleus plus the repulsion of the electrons.',
      groups: ['v-eff'],
    },
    {
      id: 'nout',
      label: 'n out',
      meaning: 'The density of the orbital solved in that potential.',
      groups: ['n-out'],
    },
    {
      id: 'mix',
      label: 'mixing',
      meaning: 'The next input is part old, part new. A small alpha is safer and slower.',
      groups: ['mix', 'residual'],
    },
  ],
  views: [{ id: 'main', title: 'One turn of the loop', build }],
  plots: [
    {
      id: 'conv',
      title: 'Convergence',
      build(p) {
        const { r, i, it } = iterationOf(p);
        return {
          xLabel: 'iteration',
          yLabel: 'log10 of the change in n',
          xRange: [0, 31],
          yRange: [-7, 0],
          series: [
            {
              id: 'residual',
              label: `alpha ${fmt(Number(p.alpha), 1)}`,
              points: r.iterations.map((q) => [q.iteration, Math.log10(q.residual)] as [number, number]),
              color: 'accent',
            },
          ],
          markers: [
            { id: 'tol', h: Math.log10(TOL), label: 'threshold', color: 'muted' },
            { id: 'now', x: i, y: Math.log10(it.residual), label: `iteration ${i}`, color: 'neg' },
          ],
          describe:
            `The change in the density at each iteration, on a log scale, for mixing ${fmt(Number(p.alpha), 1)}: it falls ` +
            `steadily and crosses the threshold at iteration ${r.iterations.length}.`,
        };
      },
    },
  ],
  tables: [
    {
      id: 'log',
      title: 'Iteration log',
      build(p) {
        const { r, i } = iterationOf(p);
        const from = Math.max(1, i - 5);
        return {
          columns: ['iteration', 'E (hartree)', 'dE (hartree)', 'change in n'],
          rows: r.iterations.slice(from - 1, i).map((q, j, all) => {
            const prev = r.iterations[from - 2 + j];
            return {
              cells: [
                String(q.iteration),
                fmt(q.totalEnergy, 6),
                prev ? (q.totalEnergy - prev.totalEnergy).toExponential(1) : '',
                q.residual.toExponential(1),
              ],
              group: j === all.length - 1 ? 'row-now' : 'rows',
            };
          }),
          caption: `The last ${i - from + 1} iterations up to ${i}, like the lines of an OSZICAR file.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'in',
      narration:
        'Start from a guess for the density: here, the electrons placed in the bare atom as if they did not repel.',
      to: { it: 1, stage: 0, alpha: '0.3' },
      ms: 0,
      hold: 1800,
      terms: ['nin'],
    },
    {
      id: 'veff',
      narration:
        'Build the potential from that density: the pull of the nucleus, softened by the repulsion of the electrons.',
      to: { stage: 1 },
      ms: 0,
      ease: 'cut',
      hold: 2000,
      terms: ['veff'],
    },
    {
      id: 'out',
      narration:
        'Solve for the orbital in that potential and square it: a new density, a little wider than the guess.',
      to: { stage: 2 },
      ms: 0,
      ease: 'cut',
      hold: 2000,
      terms: ['nout'],
    },
    {
      id: 'mix',
      narration:
        'The next input mixes the old and the new density, 70 percent old and 30 percent new, and the loop goes round again.',
      to: { stage: 3 },
      ms: 0,
      ease: 'cut',
      hold: 2000,
      terms: ['mix'],
    },
    {
      id: 'turn',
      narration:
        'Each turn the change shrinks. After 30 turns it is below one in a million and the density is self-consistent.',
      to: { it: 30 },
      ms: 4000,
      ease: 'linear',
      terms: ['mix', 'nin', 'nout'],
    },
    {
      id: 'alpha',
      narration:
        'Take all of the new density each time (alpha 1) and this easy case converges in 7 turns. In harder systems that can oscillate instead.',
      to: { alpha: '1', it: 7 },
      ms: 0,
      ease: 'cut',
      hold: 2600,
      terms: ['mix'],
    },
  ],
};
