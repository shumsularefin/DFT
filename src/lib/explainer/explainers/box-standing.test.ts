// E10 numbers: the two running halves add to the standing wave, the walls and nodes stay at zero, and every narrated
// energy is the library's E_n.
import { describe, expect, it } from 'vitest';
import { boxEnergyEV } from '../../physics/box';
import { PLANCK_EV_S } from '../../physics/constants';
import { boxState, explainer, parts, periodFs } from './box-standing';

const at = (n: number, L: number) => boxState({ n, L, t: 0 });

describe('box-standing numbers', () => {
  it('right plus left is sin(kx) cos(omega t)', () => {
    const s = at(3, 5);
    for (const [x, t] of [
      [0.7, 0.1],
      [2.2, 0.37],
      [4.1, 0.8],
    ] as const)
      expect(parts(s, x, t).sum).toBeCloseTo(Math.sin(s.k * x) * Math.cos(2 * Math.PI * t), 12);
  });
  it('the sum is zero at both walls and at every node, at every time', () => {
    const s = at(3, 5);
    expect(s.nodes).toHaveLength(2);
    for (const t of [0, 0.2, 0.55])
      for (const x of [0, s.L, ...s.nodes]) expect(Math.abs(parts(s, x, t).sum)).toBeLessThan(1e-12);
  });
  it('energies come from the library: n squared, and 1 / L squared', () => {
    expect(at(1, 5).energy).toBeCloseTo(boxEnergyEV(1, 5), 12);
    expect(at(3, 5).energy / at(1, 5).energy).toBeCloseTo(9, 12);
    expect(at(1, 10).energy / at(1, 5).energy).toBeCloseTo(0.25, 12);
  });
  it('one real period is h / E_1 (S-031: h = 4.135668e-15 eV s, E_1 = 1.5042 eV in a 5 Angstrom box)', () => {
    expect(PLANCK_EV_S).toBeCloseTo(4.135667696e-15, 23);
    expect(periodFs(at(1, 5))).toBeCloseTo(4.135667696 / 1.50413, 2);
    expect(explainer.beats[0]!.narration).toContain(`${periodFs(at(1, 5)).toFixed(2)} fs`);
  });
  it('narration numbers match', () => {
    const text = explainer.beats.map((b) => b.narration).join(' ');
    expect(text).toContain(`${boxEnergyEV(2, 5).toFixed(2)} eV against ${boxEnergyEV(1, 5).toFixed(2)} eV`);
    expect(text).toContain(`from ${boxEnergyEV(1, 5).toFixed(2)} eV to ${boxEnergyEV(1, 10).toFixed(2)} eV`);
  });
});
