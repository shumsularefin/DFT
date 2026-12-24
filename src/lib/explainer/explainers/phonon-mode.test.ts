// E31 numbers: each mode is an eigenvector of the ring's dynamical matrix with eigenvalue omega^2 from the library's
// monatomic chain, and the narrated frequencies 0, 1 and 2 (units of sqrt(k/m)).
import { describe, expect, it } from 'vitest';
import { jacobiEigenvalues } from '../../physics/kp1d';
import { Board } from '../../figure/board';
import { apply, clock, D, displacement, explainer, mode, N, SPAN, swing } from './phonon-mode';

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
  it("the drawn motion solves u'' = -omega^2 u, the drift of mode 0 included", () => {
    const h = 1e-3;
    for (let n = 0; n <= 3; n++)
      for (const t of [0.3, 2.1]) {
        const acc = (swing(n, t + h) - 2 * swing(n, t) + swing(n, t - h)) / h ** 2;
        expect(acc).toBeCloseTo(-(mode(n).omega ** 2) * swing(n, t), 4);
      }
  });
  it('mode 0 starts its drift from rest, whatever the story time', () => {
    const p = { mode: 0, amp: 1, drift: 0, '~t': 23.4 };
    expect(displacement(p, 0)).toBe(0);
    const start = new Board(explainer).c;
    const i = explainer.beats.findIndex((b) => b.to.mode === 0);
    expect(start.ends[i]!.drift).toBe(0);
    expect(explainer.beats[i + 1]!.to.drift).toBe(SPAN);
    // steady: twice the time, twice the way
    expect(displacement({ ...p, drift: 8 }, 3)).toBeCloseTo(2 * displacement({ ...p, drift: 4 }, 3), 12);
  });
  it.each([0, 1, 2, 3])(
    'mode %i: the plot markers show the displacements of the ring at all times, inside the axes, without a jump',
    (n) => {
      const plot = explainer.plots!.find((q) => q.id === 'time')!;
      // every frame is checked; the faults are collected so that one assertion reports them all
      const wrong: string[] = [];
      let last: number | undefined;
      for (let k = 0; k <= 1500; k++) {
        const p = { mode: n, amp: 1, drift: (SPAN * k) / 1500, '~t': k / 50 };
        const [ball1, ball4] = plot.build(p).markers!;
        const now = displacement(p, 0);
        if (!Object.is(ball1!.x, clock(p))) wrong.push(`frame ${k}: the marker's time is not the ring's`);
        if (!Object.is(ball1!.y, now)) wrong.push(`frame ${k}: ball 1 differs`);
        if (!Object.is(ball4!.y, displacement(p, 3))) wrong.push(`frame ${k}: ball 4 differs`);
        if (!(clock(p) <= SPAN)) wrong.push(`frame ${k}: outside the time axis`);
        if (!(Math.abs(now) <= 2.6)) wrong.push(`frame ${k}: outside the displacement axis`);
        if (last !== undefined && !(Math.abs(now - last) < 0.15)) wrong.push(`frame ${k}: jumps`);
        last = now;
      }
      expect(wrong).toEqual([]);
    },
  );
});
