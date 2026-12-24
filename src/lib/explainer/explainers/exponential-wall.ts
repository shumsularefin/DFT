// E12: the exponential wall (M17.5, D-177). On a grid of M points along a line, one electron's wavefunction is a row of
// M numbers, two electrons need a sheet of M x M (one axis per electron), three a cube of M^3. In real space every
// electron brings three axes of its own: with each new electron the whole cube so far becomes one cell of the next cube,
// so N electrons need M^(3N) numbers. The tower and the counter beside it grow with the solid.
// @source S-048 (Szabo and Ostlund: the N-electron wavefunction depends on 3N coordinates), S-049 (Martin: the
// exponential cost of storing the many-electron wavefunction)
import { bytesForDoubles, formatBig, log10Big } from '../../physics/combinatorics';
import { smooth } from '../../figure/board';
import { arrow2, line, rect, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { arrows, fmt, labels, lines } from '../../viewer3d/kit';
import type { Color, Layer, MeshLayer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const SPAN = 6; // drawn length of an electron's axis

/** Numbers needed for N electrons in 3D on a grid of M points per axis: M^(3N). */
export const gridNumbers = (N: number, M: number): bigint => BigInt(M) ** BigInt(3 * N);

/** Numbers needed for N electrons that each live on a line of M points: M^N (what the 3D view draws). */
export const lineNumbers = (N: number, M: number): bigint => BigInt(M) ** BigInt(N);

/** What the story counts: electrons on a line (one axis each) or in space (three axes each). */
const inSpace = (p: Params) => p.space === true || p.space === 'true';

/** In space a new electron first shrinks the whole cube to one cell; this far into its step the next cube starts. */
const SHRUNK = 0.36;

/**
 * The electron being drawn: the caption, the axes, the table and the bars all read it here, so they switch at the same
 * instant, when its axes start to grow. `grow` is how far its share of the drawing has come.
 */
export function electronNow(p: Params): { N: number; grow: number; step: number } {
  const v = smooth(p, 'N');
  const done = Math.floor(v + 1e-9);
  const step = Math.max(0, v - done);
  const from = inSpace(p) ? SHRUNK : 1e-6;
  return step > from ? { N: done + 1, grow: (step - from) / (1 - from), step } : { N: done, grow: 1, step };
}

export const countFor = (space: boolean, N: number, M: number): bigint =>
  space ? gridNumbers(N, M) : lineNumbers(N, M);

/** Memory at one double (8 bytes) per number, in bytes. */
export const memory = (N: number, M: number): bigint => bytesForDoubles(gridNumbers(N, M));

/** A count for the reader: the shared formatter, with a true multiplication sign. */
const big = (n: bigint, digits?: number): string => formatBig(n, digits).replace(' x ', ' × ');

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
  if (l > 27) return `${big(bytes, 1)} bytes`;
  for (const [e, u] of units) if (l >= e) return `${fmt(Number(bytes) / 10 ** e, 1)} ${u}`;
  return `${bytes} bytes`;
}

/** Powers of ten stay powers of ten; other counts are written out. */
const count = (space: boolean, N: number, M: number): string =>
  M === 10 && (space || N > 3) ? `$10^{${space ? 3 * N : N}}$` : big(countFor(space, N, M));

const TILES: [Color, Color][] = [
  ['#c4472b', '#d4674d'], // faces across x
  ['#dda21a', '#e8b94a'], // across y
  ['#d9731a', '#e58f45'], // across z
];

/** A solid of n[0] x n[1] x n[2] cells of edge h (the last cell of a growing row may be a part), two tones per face. */
function solid(n: Vec3, h: number, o: Vec3, group: string, corner: boolean): Layer[] {
  const tones: Color[] = [...TILES.flat(), '#0b7f83'];
  const mesh = tones.map((color): MeshLayer & { indices: number[] } => ({
    kind: 'mesh',
    positions: [],
    indices: [],
    color,
    group,
    flat: true,
    solid: true,
    outline: false,
  }));
  for (let k = 0; k < 3; k++) {
    const [u, v] = [(k + 1) % 3, (k + 2) % 3];
    for (const side of [0, 1])
      for (let i = 0; i < n[u]! - 1e-9; i++)
        for (let j = 0; j < n[v]! - 1e-9; j++) {
          // the corner cell is the whole solid of the electrons before
          const first = corner && i === 0 && j === 0 && (side === 0 || n[k]! <= 1);
          const m = mesh[first ? 6 : 2 * k + ((i + j) % 2)]!;
          const at = m.positions.length / 3;
          for (const [a, b] of [
            [i, j],
            [i + 1, j],
            [i + 1, j + 1],
            [i, j + 1],
          ] as const) {
            const q: Vec3 = [...o];
            q[k] = o[k]! + side * n[k]! * h;
            q[u] = o[u]! + Math.min(a, n[u]!) * h;
            q[v] = o[v]! + Math.min(b, n[v]!) * h;
            m.positions.push(...q);
          }
          // wound to face outwards, so the far faces are left out
          if (side) m.indices.push(at, at + 1, at + 2, at, at + 2, at + 3);
          else m.indices.push(at, at + 2, at + 1, at, at + 3, at + 2);
        }
  }
  const e = n.map((x) => x * h) as Vec3;
  const edges: [Vec3, Vec3][] = [];
  for (let k = 0; k < 3; k++)
    for (const a of [0, 1])
      for (const b of [0, 1]) {
        const p: Vec3 = [...o];
        p[(k + 1) % 3]! += a * e[(k + 1) % 3]!;
        p[(k + 2) % 3]! += b * e[(k + 2) % 3]!;
        // one piece per cell, so each piece sorts with the tiles it borders
        for (let i = 0; i < n[k]! - 1e-9; i++) {
          const q: Vec3 = [...p];
          const w: Vec3 = [...p];
          q[k]! += i * h;
          w[k]! += Math.min(i + 1, n[k]!) * h;
          edges.push([q, w]);
        }
      }
  const out: Layer[] = mesh.filter((m) => m.indices.length);
  out.push(lines(edges, 'ink', group, { name: 'Edges', px: 2 }));
  return out.map((l, i) => (i ? l : { ...l, name: 'One cell for every number' }));
}

const part = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));

function build(p: Params) {
  const { N, step: g } = electronNow(p);
  const M = Math.round(Number(p.M));
  const space = inSpace(p);
  const v = smooth(p, 'N');
  const c = SPAN / 2;
  const o: Vec3 = [-c, -c, -c];
  const h = SPAN / M;
  const layers: Layer[] = [];
  let n: Vec3; // cells along each edge now
  let done = Math.floor(v + 1e-9);
  if (!space) n = [M, 1 + (M - 1) * part(v, 1, 2), 1 + (M - 1) * part(v, 2, 3)];
  else {
    // a new electron: the whole cube shrinks to one cell, then the next cube grows from it, axis by axis
    if (g < 1e-6) {
      n = [M, M, M];
      done--;
    } else
      n = [part(g, SHRUNK, 0.58), part(g, 0.58, 0.8), part(g, 0.8, 1)].map((x) => 1 + (M - 1) * x) as Vec3;
  }
  const shrink = space && g > 1e-6 ? part(g, 0, SHRUNK) : 1;
  layers.push(
    ...(shrink < 1
      ? solid([M, M, M], h * M ** -(shrink * shrink * (3 - 2 * shrink)), o, 'grid', done > 1)
      : solid(n, h, o, 'grid', space && done > 0)),
  );
  // the axes run along the edges of the solid, one tone with the face they widen
  const off = 0.42;
  const axis = (from: Vec3, k: number, len: number, name: string, color: Color, at: Vec3) => {
    const vec: Vec3 = [0, 0, 0];
    vec[k] = len;
    layers.push(
      arrows([from], [vec], color, 'axis', { name: 'One axis per coordinate', px: 3 }),
      labels([{ text: name, at, color, size: 17 }], 'axis'),
    );
  };
  const name = (i: number) => (space ? `$${'xyz'[i]}_{${N}}$` : `$x_${i + 1}$ (electron ${i + 1})`);
  const long = SPAN + 0.7;
  axis([-c, -c - off, -c], 0, long, name(0), 'orange', [0, -c - off - 0.9, -c - 0.5]);
  if (n[1] > 1.01 || (space && shrink < 1))
    axis([c + off, -c, -c], 1, long, name(1), 'rust', [c + off + 0.9, 0, -c - 0.5]);
  if (n[2] > 1.01 || (space && shrink < 1))
    axis([-c - off, -c, -c], 2, long, name(2), 'amber', [-c - off - 0.4, -c, c + 1.15]);
  layers.push(
    labels(
      [
        {
          text: space
            ? `${N} electron${N > 1 ? 's' : ''}: ${count(true, N, M)} numbers`
            : `${Array.from({ length: N }, () => M).join(' × ')}${N > 1 ? ' = ' + count(false, N, M) : ''} numbers`,
          at: [0, 0, c + 3.1],
          size: 20,
        },
      ],
      'grid',
    ),
  );
  if (space && N > 1 && g < 1e-6)
    layers.push(
      labels(
        [
          {
            text: `one cell = the last cube, ${count(true, N - 1, M)} numbers`,
            at: [-c + 1.6, -c - off, -c - 2.5],
            color: 'teal',
            size: 16,
          },
        ],
        'axis',
      ),
    );
  return {
    layers,
    describe: space
      ? `Electrons in real space on a grid of ${M} points per axis. ` +
        (N === 1
          ? `One electron has three coordinates, so its wavefunction fills a cube of ${M} × ${M} × ${M} = ${big(gridNumbers(1, M))} numbers.`
          : `The cube for ${N} electrons: each of its cells is the whole cube for ${N - 1} electron${N > 2 ? 's' : ''}, ` +
            `so it holds ${big(gridNumbers(N, M))} numbers.`)
      : `Electrons that each live on a line of ${M} grid points. ` +
        `${N === 1 ? 'One electron needs a row' : N === 2 ? 'Two electrons need a sheet' : 'Three electrons need a cube'} ` +
        `of ${lineNumbers(N, M)} numbers, one per cell, because the wavefunction needs a value for every way of placing them.`,
    readouts: [
      { label: 'electrons $N$', value: String(N) },
      { label: space ? 'numbers $M^{3N}$' : 'numbers $M^N$', value: count(space, N, M) },
      { label: 'memory', value: human(bytesForDoubles(countFor(space, N, M))) },
    ],
    camera: { eye: [11, -13, 9] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 6.5 },
    axes: ['x1', 'x2', 'x3'] as [string, string, string],
  };
}

/** The count as solid bars: true to scale for the line, one block per factor of ten in space. */
function tower(p: Params, size: { W: number; H: number }) {
  const M = Math.round(Number(p.M));
  const space = inSpace(p);
  const { N, grow } = electronNow(p);
  const [L, R, T, B] = [30, size.W - 10, 44, size.H - 34];
  const prims: Prim[] = [];
  const tone: Color[] = ['orange', 'rust', 'amber'];
  const slots = space ? 10 : 3;
  const step = (R - L) / slots;
  const bw = Math.min(step * 0.66, 46);
  if (space) {
    const bh = (B - T) / 30;
    for (let e = 1; e <= N; e++)
      for (let b = 0; b < 3 * e; b++) {
        const up = e < N ? 1 : part(grow, b / (3 * e), (b + 1) / (3 * e));
        if (up <= 0) continue;
        prims.push(
          rect(L + step * (e - 0.5) - bw / 2, B - bh * (b + up), bw, bh * up, {
            fill: tone[b % 3]!,
            stroke: 'ink',
            w: 0.7,
            g: 'tower',
          }),
        );
      }
    for (const k of [10, 20, 30]) {
      const y = B - bh * k;
      prims.push(line(L - 4, y, L, y, 'ink', 1), text(`$10^{${k}}$`, L - 5, y + 4, 11.5, { anchor: 'end' }));
    }
  } else
    for (let e = 1; e <= Math.min(3, N); e++) {
      const full = (Number(lineNumbers(e, M)) / Number(lineNumbers(3, M))) * (B - T);
      const y = e < N ? full : full * grow;
      const x = L + step * (e - 0.5);
      prims.push(
        rect(x - bw / 2, B - y, bw, y, { fill: tone[e - 1]!, stroke: 'ink', w: 1, g: 'tower' }),
        ...(e < N || grow === 1
          ? [
              text(big(lineNumbers(e, M)), x, B - y - 6, 14, {
                anchor: 'middle',
                weight: 600,
                g: 'tower',
              }),
            ]
          : []),
      );
    }
  prims.push(
    ...arrow2(L, B, L, T - 16, 'ink', 1.2),
    line(L, B, R, B, 'ink', 1.2),
    text(space ? 'numbers (each block: × 10)' : 'numbers to store', 10, 15, 13),
    text('electrons', R, size.H - 4, 12.5, { anchor: 'end' }),
  );
  for (let e = 1; e <= slots; e++)
    prims.push(text(String(e), L + step * (e - 0.5), B + 15, 12, { anchor: 'middle', fill: 'muted' }));
  return {
    prims,
    describe: space
      ? `A tower for each electron count, one block per factor of ten: ${3 * N} blocks for ${N} electron${N > 1 ? 's' : ''}.`
      : `Bars to scale: ${Array.from({ length: Math.min(N, 3) }, (_, i) => lineNumbers(i + 1, M)).join(', ')} numbers for 1 to ${N} electrons.`,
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
    { kind: 'toggle', id: 'space', label: 'Three coordinates per electron', value: false, physics: true },
  ],
  equation: String.raw`\htmlData{term=psi}{\Psi(\mathbf{r}_1, \mathbf{r}_2, \dots, \mathbf{r}_N)} \;\longrightarrow\; \htmlData{term=count}{M^{\,3N}} \text{ numbers}`,
  terms: [
    {
      id: 'psi',
      color: 'orange',
      label: 'Psi',
      meaning: 'The many-electron wavefunction: one value for every way of placing all the electrons.',
      groups: ['grid', 'axis'],
    },
    {
      id: 'count',
      color: 'rust',
      label: '$M^{3N}$',
      meaning: 'How many numbers the grid holds: M points per axis, three axes per electron.',
      groups: ['tower', 'row-now'],
    },
  ],
  views: [{ id: 'main', title: 'One axis per coordinate, one cell per number', build }],
  art: [{ id: 'tower', title: 'Numbers to store', build: tower }],
  tables: [
    {
      id: 'counter',
      title: 'Storage counter',
      build(p) {
        const { N } = electronNow(p);
        const M = Math.round(Number(p.M));
        const space = inSpace(p);
        // the last six electrons, so the figures stay large enough to read
        const from = Math.max(1, N - 5);
        const shown = Array.from({ length: N - from + 1 }, (_, i) => from + i);
        return {
          columns: ['electrons', 'numbers', 'memory'],
          rows: shown.map((n) => ({
            cells: [String(n), count(space, n, M), human(bytesForDoubles(countFor(space, n, M)))],
            group: n === N ? 'row-now' : 'rows',
          })),
          hot: shown.length - 1,
          caption:
            `Numbers and memory (8 bytes each) for ${from} to ${N} electrons ${space ? 'in space' : 'on a line'}, ` +
            `${M} grid points per axis.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'one',
      narration:
        'One electron on a line of 6 grid points: its wavefunction is a row of 6 numbers, one cell for each place it can be.',
      to: { N: 1, M: 6, space: false },
      ms: 0,
      hold: 3600,
      terms: ['psi'],
    },
    {
      id: 'two',
      narration:
        'A second electron needs its own axis, because Psi needs a value for every pair of positions. The row widens into a sheet of 36 numbers.',
      to: { N: 2 },
      ms: 2200,
      hold: 3000,
      terms: ['psi'],
    },
    {
      id: 'three',
      narration:
        'A third electron stacks the sheet into a cube of 216 numbers. Every electron multiplies the whole count by 6 again.',
      to: { N: 3 },
      ms: 2200,
      hold: 3400,
      terms: ['psi', 'count'],
    },
    {
      id: 'space',
      narration:
        'Real electrons move in three dimensions, so a single electron already fills a cube. With 10 points per axis that is 1000 numbers, 8 kB.',
      to: { N: 1, M: 10, space: true },
      ms: 0,
      ease: 'cut',
      hold: 3800,
      terms: ['psi'],
    },
    {
      id: 'zoom',
      narration:
        'Add one electron and the whole cube shrinks to one cell of a new cube: 1000 times 1000 numbers. The green-blue corner cell is all you had before.',
      to: { N: 2 },
      ms: 4200,
      ease: 'linear',
      hold: 2600,
      terms: ['psi', 'count'],
    },
    {
      id: 'ten',
      narration:
        'And again for every electron. Ten of them need 10³⁰ numbers: 8 × 10³⁰ bytes, far beyond any computer. This is the exponential wall, and DFT is the way around it.',
      to: { N: 10 },
      ms: 14000,
      ease: 'linear',
      hold: 4500,
      terms: ['count'],
    },
  ],
};
