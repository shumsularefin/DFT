// E3 numbers: the entry rule, the mixed-product rule (S-198) checked numerically, eigenvalues as products, and the spin
// doubling.
import { describe, expect, it } from 'vitest';
import { entry, kron, levels, matMul, PAIRS } from './kronecker';

describe('kronecker numbers', () => {
  it('(A (x) B)_{(i,k),(j,l)} = A_ij B_kl, filled block by block', () => {
    const { A, B } = PAIRS.demo!;
    const K = kron(A, B);
    const seen = new Set<string>();
    for (let m = 0; m < 16; m++) {
      const e = entry(m);
      seen.add(`${e.r},${e.c}`);
      expect(K[e.r]![e.c]).toBe(A[e.i]![e.j]! * B[e.k]![e.l]!);
    }
    expect(seen.size).toBe(16);
    expect(K[0]).toEqual([2, 1, 4, 2]);
  });
  it('mixed-product rule: (A (x) B)(C (x) D) = AC (x) BD', () => {
    const A = [
      [1, -2],
      [0.5, 3],
    ];
    const B = [
      [2, 1],
      [-1, 4],
    ];
    const C = [
      [0, 1],
      [2, -1],
    ];
    const D = [
      [3, 0.5],
      [1, 1],
    ];
    const lhs = matMul(kron(A, B), kron(C, D));
    const rhs = kron(matMul(A, C), matMul(B, D));
    lhs.forEach((row, r) => row.forEach((v, c) => expect(v).toBeCloseTo(rhs[r]![c]!, 12)));
  });
  it('eigenvalues are products of the factors', () => {
    const s5 = Math.sqrt(5);
    const want = [(3 * (5 + s5)) / 2, (3 * (5 - s5)) / 2, -(5 + s5) / 2, -(5 - s5) / 2].sort((x, y) => x - y);
    levels('demo').forEach((v, n) => expect(v).toBeCloseTo(want[n]!, 9));
  });
  it('a Hamiltonian times the spin identity doubles every level', () => {
    const ev = levels('spin');
    [-1, -1, 1, 1].forEach((w, n) => expect(ev[n]).toBeCloseTo(w, 9));
  });
});
