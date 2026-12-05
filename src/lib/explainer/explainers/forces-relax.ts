// E30: forces and relaxation (M17.7, D-177). An atom sits on an energy landscape E(x, y). The force is minus the
// gradient, F = -grad E, the downhill direction, and its size is the slope. A relaxation moves the atom step by step
// along the force; near the minimum the slope flattens, the force shrinks and so do the steps. A narrow valley makes a
// too-large step zigzag across it, and conjugate gradients, which remember the last direction, finish in two steps.
// @source S-156 (Nocedal and Wright: steepest descent with a fixed step, conjugate gradients, line searches), S-019
// (VASP wiki: IBRION, POTIM, EDIFFG)
import { LANDSCAPES, relax, type RelaxResult } from '../../physics/landscape2d';
import { arrows, curve, fmt, points, surfaceLayer } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const L = LANDSCAPES.valley;
const ZK = 0.22; // drawn height per eV
const ZCAP = 12; // eV
const FK = 0.12; // drawn arrow length per eV/A
const STEPS = 61;

const cache = new Map<string, RelaxResult>();

/** The relaxation path for a method and a step factor (Angstrom^2 per eV), computed once. */
export function path(method: string, step: number): RelaxResult {
  const key = `${method}${step}`;
  let r = cache.get(key);
  if (!r) {
    r = relax(L, { method: method === 'cg' ? 'cg' : 'sd', step, steps: STEPS + 20 });
    cache.set(key, r);
  }
  return r;
}

const energyAt = (x: number, y: number) => Math.min(ZCAP, L.energy(x, y));

function build(p: Params) {
  const method = String(p.method);
  const h = Number(p.step);
  const r = path(method, h);
  const it = Math.min(Math.round(Number(p.it)), r.path.length - 1);
  const s = r.path[it]!;
  const g = L.gradient(s.x, s.y);
  const lift = (x: number, y: number, dz = 0.06): Vec3 => [x * 2, y * 2, ZK * energyAt(x, y) + dz];
  const layers: Layer[] = [
    surfaceLayer((x, y) => ZK * energyAt(x / 2, y / 2), [-4.4, 4.4], [-4.4, 4.4], 50, 50, {
      group: 'E',
      name: 'Energy landscape E(x, y)',
      colormap: 'sequential',
      opacity: 0.8,
    }),
    points([lift(s.x, s.y, 0.15)], 'neg', 0.2, 'atom', { name: 'The atom' }),
  ];
  if (it > 0)
    layers.push(
      curve(
        r.path.slice(0, it + 1).map((q) => lift(q.x, q.y)),
        'ink',
        'path',
        { name: 'The path so far' },
      ),
    );
  if (s.force > 0.02)
    layers.push(
      arrows([lift(s.x, s.y, 0.2)], [[-g[0] * FK * 2, -g[1] * FK * 2, 0]], 'accent', 'force', {
        name: `Force: ${fmt(s.force)} eV per Angstrom, downhill`,
        thickness: 0.06,
      }),
    );
  return {
    layers,
    describe:
      `An atom on an energy landscape with a narrow valley, after ${it} step${it === 1 ? '' : 's'} of ` +
      `${method === 'cg' ? 'conjugate gradients' : `steepest descent with a step factor of ${fmt(h)}`}. Its energy is ` +
      `${fmt(s.energy, 3)} eV and the force on it ${fmt(s.force, 3)} eV per Angstrom, pointing downhill.` +
      (r.convergedAt >= 0 && it >= r.convergedAt ? ' The force is below 0.01 eV per Angstrom: relaxed.' : ''),
    readouts: [
      { label: 'step', value: String(it) },
      { label: 'E', value: `${fmt(s.energy, 3)} eV` },
      { label: '|F|', value: `${fmt(s.force, 3)} eV/A` },
    ],
    camera: { eye: [7, -9, 8] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 1] as Vec3, radius: 6.5 },
    axes: ['x', 'y', 'E'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'forces-relax',
  title: 'Forces and relaxation',
  summary:
    'The force is minus the slope of the energy; a relaxation follows it downhill in shrinking steps until the force is nearly zero.',
  badge: 'toy-model',
  banner: "A model: one atom on a two-dimensional energy landscape, not VASP's own optimiser.",
  sources: ['S-156', 'S-019'],
  params: [
    {
      kind: 'slider',
      id: 'it',
      label: 'Steps taken',
      min: 0,
      max: STEPS,
      step: 1,
      value: 0,
      digits: 0,
      physics: true,
    },
    {
      kind: 'select',
      id: 'method',
      label: 'Optimiser',
      options: [
        { value: 'sd', label: 'Steepest descent' },
        { value: 'cg', label: 'Conjugate gradients' },
      ],
      value: 'sd',
      physics: true,
    },
    {
      kind: 'select',
      id: 'step',
      label: 'Step factor',
      options: [
        { value: '0.08', label: '0.08' },
        { value: '0.15', label: '0.15' },
      ],
      value: '0.08',
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=force}{\mathbf{F}} = -\htmlData{term=grad}{\nabla E}, \qquad \htmlData{term=step}{\mathbf{r} \leftarrow \mathbf{r} + h\,\mathbf{F}}`,
  terms: [
    {
      id: 'force',
      label: 'F',
      meaning: 'The force on the atom: downhill, as large as the slope.',
      groups: ['force', 'p-f'],
    },
    { id: 'grad', label: 'grad E', meaning: 'The slope of the energy landscape.', groups: ['E'] },
    {
      id: 'step',
      label: 'one step',
      meaning: 'Move along the force by h times its size: steps shrink as the slope flattens.',
      groups: ['path', 'atom'],
    },
  ],
  views: [{ id: 'main', title: 'Energy landscape', build }],
  plots: [
    {
      id: 'history',
      title: 'Force at each step',
      build(p) {
        const r = path(String(p.method), Number(p.step));
        const it = Math.min(Math.round(Number(p.it)), r.path.length - 1);
        return {
          xLabel: 'step',
          yLabel: 'log10 |F| (eV/A)',
          xRange: [0, STEPS],
          yRange: [-3, 1.5],
          series: [
            {
              id: 'p-f',
              label: '|F|',
              points: r.path
                .slice(0, it + 1)
                .map((q, k): [number, number] => [k, Math.log10(Math.max(1e-3, q.force))]),
              color: 'accent',
            },
          ],
          markers: [{ id: 'ediffg', h: -2, label: 'converged: 0.01 eV/A', color: 'muted' }],
          describe: `The force at each of the first ${it} steps on a log scale, with the convergence line at 0.01 eV per Angstrom.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'start',
      narration:
        'An atom high on the side of a narrow valley: its energy is 8.76 eV, and the force, minus the slope, is 13.57 eV per Angstrom, pointing downhill.',
      to: { it: 0, method: 'sd', step: '0.08' },
      ms: 0,
      hold: 2400,
      terms: ['force', 'grad'],
    },
    {
      id: 'roll',
      narration:
        'Each step moves the atom along the force. Near the bottom the slope flattens, so the force and the steps shrink: below 0.01 eV per Angstrom after 61 steps.',
      to: { it: 61 },
      ms: 4400,
      ease: 'linear',
      terms: ['step', 'force'],
    },
    {
      id: 'zigzag',
      narration:
        'A bigger step factor overshoots the steep walls and zigzags across the valley; it still gets there, in 34 steps. A little bigger, 0.17, and it flies off.',
      to: { step: '0.15', it: 34 },
      ms: 0,
      ease: 'cut',
      hold: 2800,
      terms: ['step'],
    },
    {
      id: 'cg',
      narration:
        'Conjugate gradients search along a line and remember the last direction. On this valley they reach the bottom in 2 steps.',
      to: { method: 'cg', it: 2 },
      ms: 0,
      ease: 'cut',
      hold: 2800,
      terms: ['step', 'force'],
    },
  ],
};
