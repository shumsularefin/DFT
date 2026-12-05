// E31 numbers: each mode is an eigenvector of the ring's dynamical matrix with eigenvalue omega^2 from the library's
// monatomic chain, and the narrated frequencies 0, 1 and 2 (units of sqrt(k/m)).
import { describe, expect, it } from 'vitest';
import { jacobiEigenvalues } from '../../physics/kp1d';
import { apply, D, mode, N } from './phonon-mode';

describe('phonon-mode numbers', () => {
  it('D u = omega^2 u for every mode', () => {
    for (let n = 0; n <= 3; n++) {
      const { u, omega } = mode(n);
      apply(D, u).forEach((v, j) => expect(v).toBeCloseTo(omega * omega * u[j]!, 12));
    }
  });
  it('the frequencies: 0, 1, sqrt 3, 2', () => {
    expect(mode(0).omega).toBeCloseTo(0, 12);
    expect(mode(1).omega).toBeCloseTo(1, 12);
    expect(mode(2).omega).toBeCloseTo(Math.sqrt(3), 12);
    expect(mode(3).omega).toBeCloseTo(2, 12);
  });
  it('the eigenvalues of D are the squared frequencies, with doubling', () => {
    const ev = jacobiEigenvalues(D.flat(), N).sort((a, b) => a - b);
    [0, 1, 1, 3, 3, 4].forEach((w, k) => expect(ev[k]).toBeCloseTo(w, 9));
  });
});
