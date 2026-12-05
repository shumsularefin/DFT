// E12: the exponential wall (M17.5, D-177). On a grid of M points along a line, one electron's wavefunction is a list of
// M numbers, two electrons need a grid of M x M (one axis per electron), three a cube of M^3. In real space every
// electron brings three axes, so N electrons need M^(3N) numbers; the counter table shows the memory exploding.
// @source S-048 (Szabo and Ostlund: the N-electron wavefunction depends on 3N coordinates), S-049 (Martin: the
// exponential cost of storing the many-electron wavefunction)
import { bytesForDoubles, formatBig, log10Big } from '../../physics/combinatorics';
import { fmt, labels, lines, points } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const SPAN = 6; // drawn length of an electron's axis

/** Numbers needed for N electrons in 3D on a grid of M points per axis: M^(3N). */
export const gridNumbers = (N: number, M: number): bigint => BigInt(M) ** BigInt(3 * N);

/** Numbers needed for N electrons that each live on a line of M points: M^N (what the 3D view draws). */
export const lineNumbers = (N: number, M: number): bigint => BigInt(M) ** BigInt(N);

/** Memory at one double (8 bytes) per number, in bytes. */
export const memory = (N: number, M: number): bigint => bytesForDoubles(gridNumbers(N, M));

function human(bytes: bigint): string {
  const units: [number, string][] = [
    [24, 'YB'],
    [21, 'ZB'],
    [18, 'EB'],
    [15, 'PB'],
    [12, 'TB'],
    [9, 'GB'],
    [6, 'MB'],
    [3, 'kB'],
  ];
  const l = log10Big(bytes);
  if (l > 27) return `${formatBig(bytes, 1)} bytes`;
  for (const [e, u] of units) if (l >= e) return `${fmt(Number(bytes) / 10 ** e, 1)} ${u}`;
  return `${bytes} bytes`;
}

function build(p: Params) {
  const N = Math.round(Number(p.N));
  const M = Math.round(Number(p.M));
  const shown = Math.min(N, 3);
  const step = SPAN / (M - 1);
  const c = SPAN / 2;
  const pos: Vec3[] = [];
  for (let k = 0; k < (shown >= 3 ? M : 1); k++)
    for (let j = 0; j < (shown >= 2 ? M : 1); j++)
      for (let i = 0; i < M; i++)
        pos.push([i * step - c, shown >= 2 ? j * step - c : 0, shown >= 3 ? k * step - c : 0]);
  const axes: [Vec3, Vec3][] = [
    [
      [-c - 0.6, -c - 0.6, -c - 0.6],
      [c + 0.8, -c - 0.6, -c - 0.6],
    ],
  ];
  if (shown >= 2)
    axes.push([
      [-c - 0.6, -c - 0.6, -c - 0.6],
      [-c - 0.6, c + 0.8, -c - 0.6],
    ]);
  if (shown >= 3)
    axes.push([
      [-c - 0.6, -c - 0.6, -c - 0.6],
      [-c - 0.6, -c - 0.6, c + 0.8],
    ]);
  const layers: Layer[] = [
    points(pos, 'accent', Math.max(0.07, 0.22 - 0.012 * M), 'grid', { name: 'One number per grid point' }),
    lines(axes, 'ink', 'axis', { name: 'One axis per electron' }),
    labels(
      [
        { text: 'x1 (electron 1)', at: [c + 1.2, -c - 0.6, -c - 0.6] },
        ...(shown >= 2 ? [{ text: 'x2 (electron 2)', at: [-c - 0.6, c + 1.2, -c - 0.6] as Vec3 }] : []),
        ...(shown >= 3 ? [{ text: 'x3 (electron 3)', at: [-c - 0.6, -c - 0.6, c + 1.2] as Vec3 }] : []),
        ...(N > 3
          ? [{ text: `and ${N - 3} more axes that cannot be drawn`, at: [0, 0, c + 1.6] as Vec3 }]
          : []),
      ],
      'labels',
    ),
  ];
  return {
    layers,
    describe:
      `Electrons that each live on a line of ${M} grid points. ${shown === 1 ? 'One electron needs a list' : shown === 2 ? 'Two electrons need a square grid' : 'Three electrons need a cube'} ` +
      `of ${lineNumbers(shown, M)} numbers, one per point, because the wavefunction needs a value for every way of placing them.` +
      (N > 3 ? ` With ${N} electrons the shape has ${N} axes and cannot be drawn.` : '') +
      ` In real space each electron has three coordinates, so ${N} electron${N === 1 ? '' : 's'} on this grid need ` +
      `${formatBig(gridNumbers(N, M))} numbers.`,
    readouts: [
      { label: 'electrons N', value: String(N) },
      { label: 'numbers in 3D, M^(3N)', value: formatBig(gridNumbers(N, M)) },
      { label: 'memory', value: human(memory(N, M)) },
    ],
    camera: { eye: [11, -13, 9] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 6.5 },
    axes: ['x1', 'x2', 'x3'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'exponential-wall',
  title: 'The exponential wall',
  summary:
    'Every electron adds three axes to the wavefunction, so the numbers to store grow as M to the power 3N.',
  badge: 'computed',
  sources: ['S-048', 'S-049'],
  params: [
    { kind: 'step', id: 'N', label: 'Electrons N', min: 1, max: 10, value: 1, physics: true },
    { kind: 'step', id: 'M', label: 'Grid points per axis M', min: 4, max: 10, value: 6, physics: true },
  ],
  equation: String.raw`\htmlData{term=psi}{\Psi(\mathbf{r}_1, \mathbf{r}_2, \dots, \mathbf{r}_N)} \;\longrightarrow\; \htmlData{term=count}{M^{\,3N}} \text{ numbers}`,
  terms: [
    {
      id: 'psi',
      label: 'Psi',
      meaning: 'The many-electron wavefunction: one value for every way of placing all the electrons.',
      groups: ['grid', 'axis'],
    },
    {
      id: 'count',
      label: 'M to the 3N',
      meaning: 'How many numbers the grid holds: M points per axis, three axes per electron.',
      groups: ['row-now'],
    },
  ],
  views: [{ id: 'main', title: 'One axis per electron', build }],
  tables: [
    {
      id: 'counter',
      title: 'Storage counter',
      build(p) {
        const N = Math.round(Number(p.N));
        const M = Math.round(Number(p.M));
        return {
          columns: ['electrons', `numbers, M = ${M}`, 'memory'],
          rows: Array.from({ length: N }, (_, i) => i + 1).map((n) => ({
            cells: [String(n), formatBig(gridNumbers(n, M)), human(memory(n, M))],
            group: n === N ? 'row-now' : 'rows',
          })),
          caption: `Numbers and memory (8 bytes each) for 1 to ${N} electrons in 3D space, ${M} grid points per axis.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'one',
      narration:
        'One electron on a line of 6 grid points: its wavefunction is a list of 6 numbers, one per point.',
      to: { N: 1, M: 6 },
      ms: 0,
      hold: 1800,
      terms: ['psi'],
    },
    {
      id: 'two',
      narration:
        'A second electron needs its own axis, because Psi needs a value for every pair of positions: a grid of 36 numbers.',
      to: { N: 2 },
      ms: 0,
      ease: 'cut',
      hold: 2200,
      terms: ['psi'],
    },
    {
      id: 'three',
      narration:
        'A third electron makes a cube of 216 numbers. Each electron multiplies the count by 6 again.',
      to: { N: 3 },
      ms: 0,
      ease: 'cut',
      hold: 2200,
      terms: ['psi', 'count'],
    },
    {
      id: 'ten',
      narration:
        'Real electrons move in three dimensions. Ten of them on a grid of 10 points per axis need 10^30 numbers: 8 x 10^30 bytes, far beyond any computer.',
      to: { N: 10, M: 10 },
      ms: 0,
      ease: 'cut',
      hold: 2600,
      terms: ['count'],
    },
  ],
};
