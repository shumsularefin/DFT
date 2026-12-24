// E30: forces and relaxation (M17.7, D-177). An atom sits on an energy landscape E(x, y). The force is minus the
// gradient, F = -grad E, the downhill direction, and its size is the slope. A relaxation moves the atom step by step
// along the force; near the minimum the slope flattens, the force shrinks and so do the steps. A narrow valley makes a
// too-large step zigzag across it, and conjugate gradients, which remember the last direction, finish in two steps.
// @source S-156 (Nocedal and Wright: steepest descent with a fixed step, conjugate gradients, line searches), S-019
// (VASP wiki: IBRION, POTIM, EDIFFG)
import { LANDSCAPES, relax, VALLEY_K, valleyAxes, type RelaxResult } from '../../physics/landscape2d';
import { arrow2, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { arrows, atoms, curve, fmt, labels } from '../../viewer3d/kit';
import type { Layer, MeshLayer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const L = LANDSCAPES.valley;
const ZK = 0.24; // drawn height per eV
const SK = 2.1; // drawn length per Angstrom
const RIM = 9.6; // eV: the valley is drawn up to this energy
const HALF = 2.3; // Angstrom: half the drawn length of the valley floor
const FK = 0.36; // the arrow's length is FK sqrt(|F|), so that small forces can still be seen
const EYE: Vec3 = [0.8, -8.6, 11.8];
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

/** Half the width of the valley (across the floor, Angstrom) at a place u along it, at the energy e. */
const halfWidth = (u: number, e: number) =>
  Math.sqrt(Math.max(0, (2 * (e - 0.5 * VALLEY_K[0] * u * u)) / VALLEY_K[1]));
/** A place in valley axes (u along the floor, v across) at the height of its energy. */
const lift = (u: number, v: number): Vec3 => [
  SK * u,
  SK * v,
  ZK * 0.5 * (VALLEY_K[0] * u * u + VALLEY_K[1] * v * v),
];
/** The same place on the page, moved towards the reader: what it holds is never hidden by the valley wall. */
const near = (p: Vec3, d: number): Vec3 => p.map((x, k) => x + (EYE[k]! * d) / Math.hypot(...EYE)) as Vec3;

let trough: MeshLayer | undefined;
/** The valley, cut off along a level line so that its rim is a contour. */
function valley(): MeshLayer {
  if (trough) return trough;
  const [nu, nv] = [16, 22];
  const positions: number[] = [];
  const values: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const u = -HALF + (2 * HALF * i) / nu;
      const p = lift(u, halfWidth(u, RIM) * (-1 + (2 * j) / nv));
      positions.push(...p);
      values.push(p[2]);
      if (i && j) {
        const c = i * (nv + 1) + j;
        const d = c - nv - 1;
        indices.push(d - 1, c - 1, c, d - 1, c, d);
      }
    }
  return (trough = {
    kind: 'mesh',
    group: 'E',
    name: 'Energy landscape E(x, y)',
    positions,
    indices,
    values,
    colormap: 'sequential',
    range: [-0.4, ZK * RIM],
    color: 'purple',
  });
}

/** Position, energy and force of the atom: on its way from one step to the next while a beat plays. */
export function atomAt(p: Params) {
  const r = path(String(p.method), Number(p.step));
  const x = Math.min(Math.max(0, Number(p.it)), r.path.length - 1);
  const i = Math.floor(x);
  const a = r.path[i]!;
  const b = r.path[Math.min(i + 1, r.path.length - 1)]!;
  const f = x - i;
  const at: [number, number] = [a.x + f * (b.x - a.x), a.y + f * (b.y - a.y)];
  const g = L.gradient(...at);
  return {
    r,
    it: Math.round(x),
    done: i,
    at: valleyAxes(...at),
    force: valleyAxes(-g[0], -g[1]),
    size: Math.hypot(...g),
    energy: L.energy(...at),
  };
}

function build(p: Params) {
  const method = String(p.method);
  const h = Number(p.step);
  const s = atomAt(p);
  const here = lift(...s.at);
  const layers: Layer[] = [valley()];
  for (const e of [1, 3, 6]) {
    // level lines on the walls
    const um = Math.min(HALF, Math.sqrt(2 * e));
    for (const sgn of [1, -1])
      layers.push(
        curve(
          Array.from({ length: 33 }, (_, i) => {
            const u = um * Math.sin((Math.PI / 2) * (-1 + (2 * i) / 32));
            return near(lift(u, sgn * halfWidth(u, e)), 0.12);
          }),
          'paper',
          'E',
          { px: 1.1 },
        ),
      );
  }
  if (Number(p.it) > 0) {
    const been = s.r.path.slice(0, s.done + 1).map((q) => lift(...valleyAxes(q.x, q.y)));
    layers.push(
      curve(
        [...been, here].map((q) => near(q, 0.5)),
        'ink',
        'path',
        { name: 'The path so far', px: 2.6 },
      ),
      atoms(
        been.map((q) => near(q, 0.52)),
        0.1,
        'paper',
        'path',
      ),
    );
  }
  layers.push(atoms([near(here, 0.8)], 0.36, 'orange', 'atom', { name: 'The atom' }));
  const len = FK * Math.sqrt(s.size);
  const F: Vec3 = [(SK * len * s.force[0]) / (s.size || 1), (SK * len * s.force[1]) / (s.size || 1), 0];
  if (s.size > 0.005)
    layers.push(
      arrows([near(here, 1.1)], [F], 'crimson', 'force', {
        name: `Force: ${fmt(s.size)} eV per Å, downhill`,
        px: 5.5,
      }),
    );
  layers.push(
    labels(
      [
        {
          text: `|$*F*$| = ${fmt(s.size)} eV/Å`,
          at: [here[0] - 0.2, here[1], here[2] + 1.35],
          color: 'crimson',
          size: 17,
        },
      ],
      'force',
    ),
  );
  const relaxed = s.r.convergedAt >= 0 && s.it >= s.r.convergedAt;
  return {
    layers,
    describe:
      `An atom on an energy landscape with a narrow valley, after ${s.it} step${s.it === 1 ? '' : 's'} of ` +
      `${method === 'cg' ? 'conjugate gradients' : `steepest descent with a step factor of ${fmt(h)}`}. Its energy is ` +
      `${fmt(s.energy, 3)} eV and the force on it ${fmt(s.size, 3)} eV per Å, pointing downhill (the arrow's length follows ` +
      `the square root of the force).` +
      (relaxed ? ' The force is below 0.01 eV per Å: relaxed.' : ''),
    readouts: [
      { label: 'step', value: String(s.it) },
      { label: 'E', value: `${fmt(s.energy, 3)} eV` },
      { label: '|F|', value: `${fmt(s.size, 3)} eV/Å` },
    ],
    camera: { eye: EYE, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 1] as Vec3, radius: 6 },
    axes: ['x', 'y', 'E'] as [string, string, string],
  };
}

/** The same valley from straight above: level lines, the path with every step, the force across the level lines. */
function map(p: Params, { W, H }: { W: number; H: number }) {
  const s = atomAt(p);
  const k = Math.min((W - 24) / (2 * HALF), (H - 40) / 2.6);
  const at = (u: number, v: number): [number, number] => [W / 2 + k * u, H / 2 + 6 - k * v];
  const prims: Prim[] = [];
  for (const e of [RIM, 6, 3, 1, 0.2]) {
    const um = Math.min(HALF, Math.sqrt(2 * e));
    const edge = (sgn: number) =>
      Array.from({ length: 33 }, (_, i) => {
        const u = um * Math.sin((Math.PI / 2) * sgn * (-1 + (2 * i) / 32));
        return at(u, sgn * halfWidth(u, e));
      }).flat();
    prims.push(
      { k: 'path', p: [...edge(1), ...edge(-1)], closed: true, fill: 'purple', op: 0.17, g: 'E' },
      { k: 'path', p: [...edge(1), ...edge(-1)], closed: true, stroke: 'purple', w: 1.2, op: 0.7, g: 'E' },
    );
  }
  const [x, y] = at(...s.at);
  const been = s.r.path.slice(0, s.done + 1).map((q) => at(...valleyAxes(q.x, q.y)));
  prims.push({ k: 'path', p: [...been.flat(), x, y], stroke: 'ink', w: 2, g: 'path' });
  for (const [a, b] of been)
    prims.push({ k: 'circle', x: a, y: b, r: 2.6, fill: 'paper', stroke: 'ink', w: 1, g: 'path' });
  const len = (k * FK * Math.sqrt(s.size)) / (s.size || 1);
  prims.push(
    { k: 'circle', x, y, r: 7, fill: 'orange', stroke: 'ink', w: 1, ball: true, g: 'atom' },
    ...arrow2(x, y, x + len * s.force[0], y - len * s.force[1], 'crimson', 3, { g: 'force' }),
    text('from above', 10, 17, 12.5),
    text(`step ${s.it}`, W - 10, 17, 13, { anchor: 'end', weight: 600, g: 'path' }),
  );
  return {
    prims,
    describe: `The valley from above with its level lines; the path has ${s.it} step${s.it === 1 ? '' : 's'}, and the force crosses the level lines at right angles.`,
  };
}

export const explainer: ExplainerDef = {
  id: 'forces-relax',
  title: 'Forces and relaxation',
  summary:
    'The force is minus the slope of the energy; a relaxation follows it downhill in shrinking steps until the force is nearly zero.',
  badge: 'toy-model',
  banner:
    "A model: one atom on a two-dimensional energy landscape, not VASP's own optimiser. The force arrow's length follows the square root of the force.",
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
      color: 'crimson',
      label: '$*F*$',
      meaning: 'The force on the atom: downhill, as large as the slope.',
      groups: ['force', 'p-f'],
    },
    {
      id: 'grad',
      color: 'purple',
      label: 'slope of $E$',
      meaning: 'The slope of the energy landscape.',
      groups: ['E'],
    },
    {
      id: 'step',
      color: 'orange',
      label: 'one step',
      meaning: 'Move along the force by h times its size: steps shrink as the slope flattens.',
      groups: ['path', 'atom'],
    },
  ],
  views: [{ id: 'main', title: 'Energy landscape', build }],
  art: [{ id: 'map', title: 'The path from above', build: map }],
  plots: [
    {
      id: 'history',
      title: 'Force at each step',
      build(p) {
        const r = path(String(p.method), Number(p.step));
        const it = Math.min(Math.round(Number(p.it)), r.path.length - 1);
        return {
          xLabel: 'step',
          yLabel: '|$*F*$| (eV/Å), powers of 10',
          xRange: [0, STEPS],
          yRange: [-3, 1.5],
          series: [
            {
              id: 'p-f',
              label: '|$*F*$|',
              points: r.path
                .slice(0, it + 1)
                .map((q, k): [number, number] => [k, Math.log10(Math.max(1e-3, q.force))]),
              color: 'crimson',
            },
          ],
          markers: [
            { id: 'p-f', x: it, y: Math.log10(Math.max(1e-3, r.path[it]!.force)), color: 'crimson' },
            { id: 'ediffg', h: -2, label: 'converged: 0.01', color: 'ink' },
          ],
          describe: `The force at each of the first ${it} steps on a log scale, with the convergence line at 0.01 eV per Å.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'start',
      narration:
        'An atom high on the side of a narrow valley: its energy is 8.76 eV, and the force, minus the slope, is 13.57 eV per Å, pointing downhill.',
      to: { it: 0, method: 'sd', step: '0.08' },
      ms: 0,
      hold: 3600,
      terms: ['force', 'grad'],
    },
    {
      id: 'roll',
      narration:
        'Each step moves the atom along the force. Near the bottom the slope flattens, so the force and the steps shrink: below 0.01 eV per Å after 61 steps.',
      to: { it: 61 },
      ms: 7500,
      hold: 2200,
      terms: ['step', 'force'],
    },
    {
      id: 'bigger',
      narration: 'Go back to the start and nearly double the step factor, from 0.08 to 0.15.',
      to: { step: '0.15', it: 0 },
      ms: 0,
      ease: 'cut',
      hold: 1800,
      terms: ['step'],
    },
    {
      id: 'zigzag',
      narration:
        'Now every step overshoots the steep walls and the atom zigzags across the valley; it still gets there, in 34 steps. A little bigger, 0.17, and it flies off.',
      to: { it: 34 },
      ms: 7000,
      hold: 2600,
      terms: ['step'],
    },
    {
      id: 'again',
      narration: 'One more time from the start, with a cleverer method: conjugate gradients.',
      to: { method: 'cg', it: 0 },
      ms: 0,
      ease: 'cut',
      hold: 1600,
      terms: ['force'],
    },
    {
      id: 'cg',
      narration:
        'Conjugate gradients search along a line and remember the last direction. On this valley they reach the bottom in 2 steps.',
      to: { it: 2 },
      ms: 3600,
      hold: 3600,
      terms: ['step', 'force'],
    },
  ],
};
