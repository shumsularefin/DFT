// E3: the Kronecker product (M17.6, D-177). Two 2 x 2 matrices A and B make a 4 x 4 one, block by block: each entry A_ij
// becomes a whole copy of B scaled by A_ij. The index table shows how a big row and column split into (i, k) and (j, l).
// The eigenvalues of A (x) B are the products of A's and B's. In physics the product puts two spaces together: a
// two-site Hamiltonian times the 2 x 2 identity for spin gives every level twice, once for each spin.
// @source S-198 (Golub and Van Loan: (A (x) B)_{(i,k),(j,l)} = A_ij B_kl and the mixed-product rule), S-048 (Szabo and
// Ostlund: spin orbitals as a product of a space part and a spin part)
import { jacobiEigenvalues } from '../../physics/kp1d';
import { smooth } from '../../figure/board';
import { drawMatrix, rect, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { fmt } from '../../viewer3d/kit';
import type { Params } from '../../viewer3d/types';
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
    a: '$A$',
    b: '$B$',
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
    a: '$H$ (eV)',
    b: '$I$ (spin)',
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

/** The whole product on one line: A, the sign, B, equals, and the big matrix filling up. */
function build(p: Params, size: { W: number; H: number }) {
  const key = String(p.mode);
  const { A, B, a, b } = PAIRS[key] ?? PAIRS.demo!;
  const K = kron(A, B);
  const raw = smooth(p, 'fill');
  const fill = Math.min(16, Math.ceil(raw - 1e-6));
  const last = fill > 0 ? entry(fill - 1) : undefined;
  const s = size.W / 600;
  const cy = size.H * 0.5;
  const small: [number, number] = [44 * s, 44 * s];
  const big: [number, number] = [54 * s, 54 * s];
  const F = 23 * s;
  const n = (v: number) => fmt(v, 0).replace('-', '−');
  const xa = 72 * s;
  const xb = 214 * s;
  const xk = 442 * s;
  const prims: Prim[] = [
    ...drawMatrix({
      x: xa,
      y: cy,
      cell: small,
      size: F,
      cells: A.map((r) => r.map(n)),
      tint: (r, c) => (last && r === last.i && c === last.j ? { fill: 'orange', op: 0.55 } : undefined),
      ink: () => ({ g: 'a-grid' }),
    }),
    text('⊗', (xa + xb) / 2, cy + F * 0.36, F * 1.1, { anchor: 'middle' }),
    ...drawMatrix({
      x: xb,
      y: cy,
      cell: small,
      size: F,
      cells: B.map((r) => r.map(n)),
      tint: (r, c) => (last && r === last.k && c === last.l ? { fill: 'blue', op: 0.45 } : undefined),
      ink: () => ({ g: 'b-grid' }),
    }),
    text('=', 288 * s, cy + F * 0.36, F * 1.1, { anchor: 'middle' }),
    text(a, xa, cy - small[1] - 16 * s, 17 * s, { anchor: 'middle', fill: 'orange', g: 'a-grid' }),
    text(b, xb, cy - small[1] - 16 * s, 17 * s, { anchor: 'middle', fill: 'blue', g: 'b-grid' }),
    text(key === 'spin' ? '$H ⊗ I$' : '$A ⊗ B$', xk, cy - 2 * big[1] - 16 * s, 19 * s, {
      anchor: 'middle',
      fill: 'crimson',
      g: 'cols',
    }),
  ];
  // the block of the big matrix that this entry of the left one scales
  if (last)
    prims.push(
      rect(xk + (last.j - 1) * 2 * big[0], cy + (last.i - 1) * 2 * big[1], 2 * big[0], 2 * big[1], {
        fill: 'orange',
        op: 0.12,
        g: 'blocks',
      }),
    );
  const order = new Map<string, number>();
  for (let m = 0; m < 16; m++) order.set(`${entry(m).r},${entry(m).c}`, m);
  prims.push(
    ...drawMatrix({
      x: xk,
      y: cy,
      cell: big,
      size: F,
      cells: K.map((r) => r.map(n)),
      tint: (r, c) => (last && r === last.r && c === last.c ? { fill: 'orange', op: 0.75 } : undefined),
      ink: (r, c) => {
        const m = order.get(`${r},${c}`)!;
        return { g: 'cols', op: Math.min(1, Math.max(0, raw - m)) };
      },
    }),
    { k: 'path', p: [xk, cy - 2 * big[1], xk, cy + 2 * big[1]], stroke: 'muted', w: 1, g: 'blocks' },
    { k: 'path', p: [xk - 2 * big[0], cy, xk + 2 * big[0], cy], stroke: 'muted', w: 1, g: 'blocks' },
  );
  if (last)
    prims.push(
      rect(xk + (last.j - 1) * 2 * big[0], cy + (last.i - 1) * 2 * big[1], 2 * big[0], 2 * big[1], {
        stroke: 'crimson',
        w: 2.6,
        g: 'blocks',
      }),
      text(
        `$${n(A[last.i]![last.j]!)} × ${n(B[last.k]![last.l]!)} = ${n(K[last.r]![last.c]!)}$`,
        (xa + xb) / 2,
        cy + small[1] + 58 * s,
        22 * s,
        { anchor: 'middle' },
      ),
    );
  const ev = levels(key);
  return {
    prims,
    describe:
      `On the left ${a}, then ${b}, and after the equals sign their 4 by 4 Kronecker product with ${fill} of its 16 entries ` +
      `filled. Each 2 by 2 block is one entry of the left matrix times the whole right matrix.` +
      (last
        ? ` The last entry filled is row ${last.r + 1}, column ${last.c + 1}: ${fmt(A[last.i]![last.j]!, 0)} times ${fmt(B[last.k]![last.l]!, 0)} = ${fmt(K[last.r]![last.c]!, 0)}.`
        : '') +
      ` Its eigenvalues are ${ev.map((v) => fmt(v)).join(', ')}.`,
    readouts: [
      { label: 'entries filled', value: `${fill} of 16` },
      { label: 'eigenvalues', value: ev.map((v) => fmt(v)).join(', ') },
    ],
  };
}

export const explainer: ExplainerDef = {
  id: 'kronecker',
  title: 'The Kronecker product',
  summary:
    'Every entry of $A$ becomes a scaled copy of $B$, so two 2 by 2 matrices make a 4 by 4 one; in physics this joins two spaces, like position and spin.',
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
      color: 'crimson',
      label: '$A ⊗ B$',
      meaning: 'The big matrix: its row is the pair (i, k) and its column the pair (j, l).',
      groups: ['cols', 'blocks', 'idx'],
    },
    {
      id: 'a',
      color: 'orange',
      label: 'A_ij',
      meaning: 'One entry of the left matrix: it scales a whole block.',
      groups: ['a-grid'],
    },
    {
      id: 'b',
      color: 'blue',
      label: 'B_kl',
      meaning: 'One entry of the right matrix: its place inside each block.',
      groups: ['b-grid'],
    },
    {
      id: 'levels',
      color: 'purple',
      label: 'eigenvalues',
      meaning: 'Each eigenvalue of the product is an eigenvalue of $A$ times one of $B$.',
      groups: ['levels'],
    },
  ],
  views: [],
  lead: 'product',
  art: [{ id: 'product', title: 'Block by block', build }],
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
          xTicks: [],
          series: [],
          markers: ev.map((v, n) => ({
            id: 'levels',
            h: v,
            // each level of the spin case comes twice, once per spin, so it is named once
            ...(key !== 'spin' ? { label: fmt(v) } : n % 2 ? {} : { label: `${fmt(v)} eV (up and down)` }),
            color: 'purple' as const,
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
        const fill = Math.min(16, Math.ceil(smooth(p, 'fill') - 1e-6));
        const from = Math.max(0, fill - 6);
        return {
          columns: ['$r, c$', '$A_ij$', '$B_kl$', 'value'],
          rows: Array.from({ length: fill - from }, (_, n) => entry(from + n)).map((e) => ({
            cells: [
              `${e.r + 1}, ${e.c + 1}`,
              `$A_${e.i + 1}${e.j + 1}$ = ${fmt(A[e.i]![e.j]!, 0)}`,
              `$B_${e.k + 1}${e.l + 1}$ = ${fmt(B[e.k]![e.l]!, 0)}`,
              fmt(A[e.i]![e.j]! * B[e.k]![e.l]!, 0),
            ],
            group: 'idx',
          })),
          hot: fill - from - 1,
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
      narration:
        'Two small matrices: $A$ on the left, $B$ on the right. The 4 by 4 matrix after the equals sign is still empty.',
      to: { fill: 0, mode: 'demo' },
      ms: 0,
      hold: 1800,
      terms: ['a', 'b'],
    },
    {
      id: 'block',
      narration:
        'The top-left block is A11 = 1 times the whole of $B$: 2, 1, 1, 3. One entry of $A$, one copy of $B$.',
      to: { fill: 4 },
      ms: 3600,
      hold: 1500,
      ease: 'linear',
      terms: ['a', 'b', 'kron'],
    },
    {
      id: 'all',
      narration:
        'Each entry of $A$ scales a copy of $B$: four blocks, 16 entries. The eigenvalues are the products of the eigenvalues of $A$ and of $B$: 10.85, 4.15, -1.38 and -3.62.',
      to: { fill: 16 },
      ms: 8400,
      hold: 2200,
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
