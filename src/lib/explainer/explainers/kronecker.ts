// E3: the Kronecker product (M17.6, D-177). Two 2 x 2 matrices A and B make a 4 x 4 one, block by block: each entry A_ij
// becomes a whole copy of B scaled by A_ij. The index table shows how a big row and column split into (i, k) and (j, l).
// The eigenvalues of A (x) B are the products of A's and B's. In physics the product puts two spaces together: a
// two-site Hamiltonian times the 2 x 2 identity for spin gives every level twice, once for each spin.
// @source S-198 (Golub and Van Loan: (A (x) B)_{(i,k),(j,l)} = A_ij B_kl and the mixed-product rule), S-048 (Szabo and
// Ostlund: spin orbitals as a product of a space part and a spin part)
import { jacobiEigenvalues } from '../../physics/kp1d';
import { fmt, labels, lines, points } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

export const PAIRS: Record<string, { A: number[][]; B: number[][]; a: string; b: string }> = {
  demo: {
    A: [
      [1, 2],
      [2, 1],
    ],
    B: [
      [2, 1],
      [1, 3],
    ],
    a: 'A',
    b: 'B',
  },
  spin: {
    A: [
      [0, -1],
      [-1, 0],
    ],
    B: [
      [1, 0],
      [0, 1],
    ],
    a: 'H (two sites, eV)',
    b: 'I (spin up, spin down)',
  },
};

/** The Kronecker product of any two square matrices. */
export function kron(A: number[][], B: number[][]): number[][] {
  const n = A.length;
  const m = B.length;
  return Array.from({ length: n * m }, (_, r) =>
    Array.from({ length: n * m }, (_, c) => A[Math.floor(r / m)]![Math.floor(c / m)]! * B[r % m]![c % m]!),
  );
}

export const matMul = (X: number[][], Y: number[][]): number[][] =>
  X.map((row) => Y[0]!.map((_, j) => row.reduce((s, x, k) => s + x * Y[k]![j]!, 0)));

/** Entry number m (0..15) filled block by block: block (i, j), then (k, l) inside it. */
export function entry(m: number) {
  const blk = Math.floor(m / 4);
  const q = m % 4;
  const i = Math.floor(blk / 2);
  const j = blk % 2;
  const k = Math.floor(q / 2);
  const l = q % 2;
  return { i, j, k, l, r: 2 * i + k, c: 2 * j + l };
}

/** Eigenvalues of the 4 x 4 product, ascending. */
export function levels(key: string): number[] {
  const { A, B } = PAIRS[key] ?? PAIRS.demo!;
  return jacobiEigenvalues(kron(A, B).flat(), 4).sort((x, y) => x - y);
}

const STEP = 1.3;
const ZK = 0.55;
const SIDE = 5.6;
const at = (r: number, c: number, x0 = 0): [number, number] => [x0 + (c - 1.5) * STEP, (1.5 - r) * STEP];
const small = (r: number, c: number, x0: number): [number, number] => [
  x0 + (c - 0.5) * STEP,
  (0.5 - r) * STEP,
];

function build(p: Params) {
  const key = String(p.mode);
  const { A, B, a, b } = PAIRS[key] ?? PAIRS.demo!;
  const K = kron(A, B);
  const fill = Math.round(Number(p.fill));
  const layers: Layer[] = [];
  const grid: Vec3[] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) grid.push([...at(r, c), 0]);
  layers.push(points(grid, 'muted', 0.09, 'cells', { name: 'The 16 places of the 4 by 4 product' }));
  const col = (x: number, y: number, v: number, group: string, name: string, extra: Layer[]) => {
    const top: Vec3 = [x, y, ZK * v];
    extra.push(points([top], v < 0 ? 'neg' : 'pos', 0.16, group, { name }));
    if (v !== 0) extra.push(lines([[[x, y, 0], top]], v < 0 ? 'neg' : 'pos', group, { name }));
  };
  for (let m = 0; m < fill; m++) {
    const e = entry(m);
    const [x, y] = at(e.r, e.c);
    col(x, y, K[e.r]![e.c]!, 'cols', `Entry (${e.r + 1}, ${e.c + 1}) = ${fmt(K[e.r]![e.c]!, 0)}`, layers);
  }
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const [xa, ya] = small(i, j, -SIDE - 1.5);
      col(xa, ya, A[i]![j]!, 'a-grid', `${a} entry (${i + 1}, ${j + 1})`, layers);
      const [xb, yb] = small(i, j, SIDE + 1.5);
      col(xb, yb, B[i]![j]!, 'b-grid', `${b} entry (${i + 1}, ${j + 1})`, layers);
    }
  const last = fill > 0 ? entry(fill - 1) : undefined;
  if (last) {
    const pa = small(last.i, last.j, -SIDE - 1.5);
    const pb = small(last.k, last.l, SIDE + 1.5);
    layers.push(
      points([[...pa, ZK * A[last.i]![last.j]! + 0.35]], 'accent', 0.2, 'a-active', {
        name: `Active entry of ${a}`,
      }),
      points([[...pb, ZK * B[last.k]![last.l]! + 0.35]], 'accent', 0.2, 'b-active', {
        name: `Active entry of ${b}`,
      }),
    );
  }
  const blocks: [Vec3, Vec3][] = [
    [
      [-2 * STEP, 0, 0],
      [2 * STEP, 0, 0],
    ],
    [
      [0, -2 * STEP, 0],
      [0, 2 * STEP, 0],
    ],
  ];
  layers.push(
    lines(blocks, 'muted', 'blocks', { name: 'Block edges: one block per entry of the left matrix' }),
    labels(
      [
        { text: a, at: [-SIDE - 1.5, 1.9, 0] },
        { text: b, at: [SIDE + 1.5, 1.9, 0] },
        { text: `${key === 'spin' ? 'H' : 'A'} (x) ${key === 'spin' ? 'I' : 'B'}`, at: [0, 3, 0] },
      ],
      'labels',
    ),
  );
  const ev = levels(key);
  return {
    layers,
    describe:
      `On the left ${a}, on the right ${b}, in the middle their 4 by 4 Kronecker product with ${fill} of its 16 entries ` +
      `filled. Each 2 by 2 block is one entry of the left matrix times the whole right matrix.` +
      (last
        ? ` The last entry filled is row ${last.r + 1}, column ${last.c + 1}: ${fmt(A[last.i]![last.j]!, 0)} times ${fmt(B[last.k]![last.l]!, 0)} = ${fmt(K[last.r]![last.c]!, 0)}.`
        : '') +
      ` Its eigenvalues are ${ev.map((v) => fmt(v)).join(', ')}.`,
    readouts: [
      { label: 'entries filled', value: `${fill} of 16` },
      { label: 'eigenvalues', value: ev.map((v) => fmt(v)).join(', ') },
    ],
    camera: { eye: [0, -16, 11] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0.6] as Vec3, radius: 9.5 },
    axes: ['column', 'row', 'value'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'kronecker',
  title: 'The Kronecker product',
  summary:
    'Every entry of A becomes a scaled copy of B, so two 2 by 2 matrices make a 4 by 4 one; in physics this joins two spaces, like position and spin.',
  badge: 'computed',
  sources: ['S-198', 'S-048'],
  params: [
    {
      kind: 'slider',
      id: 'fill',
      label: 'Entries filled',
      min: 0,
      max: 16,
      step: 1,
      value: 0,
      digits: 0,
      physics: true,
    },
    {
      kind: 'select',
      id: 'mode',
      label: 'Matrices',
      options: [
        { value: 'demo', label: 'A and B' },
        { value: 'spin', label: 'Hamiltonian and spin' },
      ],
      value: 'demo',
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=kron}{(A \otimes B)_{(i,k),(j,l)}} = \htmlData{term=a}{A_{ij}}\;\htmlData{term=b}{B_{kl}}, \qquad \htmlData{term=levels}{\text{eigenvalues: } \lambda_A\,\lambda_B}`,
  terms: [
    {
      id: 'kron',
      label: 'A (x) B',
      meaning: 'The big matrix: its row is the pair (i, k) and its column the pair (j, l).',
      groups: ['cols', 'cells', 'blocks', 'idx'],
    },
    {
      id: 'a',
      label: 'A_ij',
      meaning: 'One entry of the left matrix: it scales a whole block.',
      groups: ['a-grid'],
    },
    {
      id: 'b',
      label: 'B_kl',
      meaning: 'One entry of the right matrix: its place inside each block.',
      groups: ['b-grid'],
    },
    {
      id: 'levels',
      label: 'eigenvalues',
      meaning: 'Each eigenvalue of the product is an eigenvalue of A times one of B.',
      groups: ['levels'],
    },
  ],
  views: [{ id: 'main', title: 'Block by block', build }],
  plots: [
    {
      id: 'levels',
      title: 'Eigenvalues of the product',
      build(p) {
        const key = String(p.mode);
        const ev = levels(key);
        return {
          xLabel: '',
          yLabel: key === 'spin' ? 'E (eV)' : 'eigenvalue',
          xRange: [0, 1],
          yRange: key === 'spin' ? [-1.6, 1.6] : [-5, 12],
          series: [],
          markers: ev.map((v, n) => ({
            id: 'levels',
            h: v,
            label: key === 'spin' ? `${fmt(v)} eV (${n % 2 ? 'spin down' : 'spin up'})` : fmt(v),
            color: 'accent' as const,
          })),
          describe:
            key === 'spin'
              ? `The four levels of the two-site Hamiltonian with spin: ${ev.map((v) => fmt(v)).join(', ')} eV, each level twice.`
              : `The four eigenvalues of A (x) B: ${ev.map((v) => fmt(v)).join(', ')}, the products of the eigenvalues of A (3 and -1) and of B.`,
        };
      },
    },
  ],
  tables: [
    {
      id: 'index',
      title: 'Where each entry comes from',
      build(p) {
        const { A, B } = PAIRS[String(p.mode)] ?? PAIRS.demo!;
        const fill = Math.round(Number(p.fill));
        const from = Math.max(0, fill - 4);
        return {
          columns: ['row, column', '(i, j) in A', '(k, l) in B', 'value'],
          rows: Array.from({ length: fill - from }, (_, n) => entry(from + n)).map((e) => ({
            cells: [
              `${e.r + 1}, ${e.c + 1}`,
              `(${e.i + 1}, ${e.j + 1}) = ${fmt(A[e.i]![e.j]!, 0)}`,
              `(${e.k + 1}, ${e.l + 1}) = ${fmt(B[e.k]![e.l]!, 0)}`,
              fmt(A[e.i]![e.j]! * B[e.k]![e.l]!, 0),
            ],
            group: 'idx',
          })),
          caption: fill
            ? `The last ${fill - from} entries filled, with the entries of the two small matrices they multiply.`
            : 'No entry filled yet.',
        };
      },
    },
  ],
  beats: [
    {
      id: 'parts',
      narration: 'Two small matrices: A on the left, B on the right. The 4 by 4 grid in the middle is empty.',
      to: { fill: 0, mode: 'demo' },
      ms: 0,
      hold: 1800,
      terms: ['a', 'b'],
    },
    {
      id: 'block',
      narration:
        'The top-left block is A11 = 1 times the whole of B: 2, 1, 1, 3. One entry of A, one copy of B.',
      to: { fill: 4 },
      ms: 2000,
      ease: 'linear',
      terms: ['a', 'b', 'kron'],
    },
    {
      id: 'all',
      narration:
        'Each entry of A scales a copy of B: four blocks, 16 entries. The eigenvalues are the products of the eigenvalues of A and of B: 10.85, 4.15, -1.38 and -3.62.',
      to: { fill: 16 },
      ms: 3600,
      ease: 'linear',
      terms: ['kron', 'levels'],
    },
    {
      id: 'spin',
      narration:
        'In physics the product joins two spaces. A two-site Hamiltonian times the identity for spin: every level appears twice, at -1.00 and 1.00 eV, once for each spin.',
      to: { mode: 'spin' },
      ms: 0,
      ease: 'cut',
      hold: 2800,
      terms: ['levels', 'kron'],
    },
  ],
};
