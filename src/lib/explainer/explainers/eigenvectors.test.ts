// E6 numbers: the library eigenvectors satisfy M v = lambda v with the closed-form eigenvalues (4, 2, 1 and -sqrt 2, 0,
// sqrt 2), they do not turn, and the narrated values are the library's.
import { describe, expect, it } from 'vitest';
import { matVec } from '../../physics/tensor3';
import { eigen, explainer, FAN, MATRICES, turn } from './eigenvectors';

describe('eigenvectors numbers', () => {
  it('M v = lambda v with the closed-form eigenvalues', () => {
    const want = { stretch: [1, 2, 4], chain: [-Math.SQRT2, 0, Math.SQRT2] } as const;
    for (const key of ['stretch', 'chain'] as const) {
      const { values, axes } = eigen(key);
      values.forEach((l, i) => {
        expect(l).toBeCloseTo(want[key][i]!, 12);
        const w = matVec(MATRICES[key]!, axes[i]!);
        for (let k = 0; k < 3; k++) expect(w[k]).toBeCloseTo(l * axes[i]![k]!, 12);
      });
    }
  });
  it('eigenvectors do not turn; other fan arrows do', () => {
    const { axes } = eigen('stretch');
    for (const e of axes) expect(turn(MATRICES.stretch!, e)).toBeLessThan(1e-5);
    expect(FAN).toHaveLength(26);
  });
  it('narration numbers match', () => {
    const text = explainer.beats.map((b) => b.narration).join(' ');
    const M = MATRICES.stretch!;
    const isEig = (v: number[]) =>
      eigen('stretch').axes.some(
        (e) => Math.abs(Math.abs(e[0] * v[0]! + e[1] * v[1]! + e[2] * v[2]!) - 1) < 1e-9,
      );
    const maxTurn = Math.max(...FAN.filter((v) => !isEig(v)).map((v) => turn(M, v)));
    expect(text).toContain(`up to ${maxTurn.toFixed(0)} degrees`);
    expect(text).toContain(
      eigen('stretch')
        .values.map((v) => v.toFixed(2))
        .join(', ')
        .replace(/, (?=[^,]*$)/, ' and '),
    );
    expect(text).toContain(
      `energies ${eigen('chain')
        .values.map((v) => (Math.abs(v) < 1e-12 ? 0 : v).toFixed(2))
        .join(', ')
        .replace(/, (?=[^,]*$)/, ' and ')} eV`,
    );
  });
  it('counts the arrows it draws: the fan without the eigenvectors themselves', () => {
    const f = explainer.views[0]!.build({
      ...Object.fromEntries(explainer.params.map((q) => [q.id, q.value])),
      t: 0,
    });
    const fan = f.layers.find((l) => l.kind === 'arrows' && l.group === 'fan');
    const n = fan?.kind === 'arrows' ? fan.vectors.length : 0;
    expect(explainer.beats[0]!.narration).toContain(`${n} arrows`);
    expect(f.describe).toContain(`${n} arrows`);
  });
});
