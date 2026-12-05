// E2: the outer product's definition, and the separable 3D box (S-047): psi = X Y Z, E = E_x + E_y + E_z.
import { describe, expect, it } from 'vitest';
import { boxEnergyEV, boxPsi } from '../../physics/box';
import { BOX, U, V, W, explainer, factors, outer } from './outer-product';

describe('outer product numbers', () => {
  it('T_ijk = u_i v_j w_k, indexed [k][i][j]', () => {
    const T = outer(U, V, W);
    expect(T[2]![1]![3]).toBe(U[1]! * V[3]! * W[2]!);
    expect(T.flat(2)).toHaveLength(64);
  });
  it('every layer is the same grid scaled by one w_k', () => {
    const T = outer(U, V, W);
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) expect(T[k]![i]![j]).toBe((W[k]! * T[0]![i]![j]!) / W[0]!);
  });
  it('box mode: the lists are box waves, the product is the 3D box state', () => {
    const f = factors({ mode: 'box', layers: 4, nx: 1, ny: 2, nz: 1 });
    const x = f.xs[1]!;
    expect(f.v[1]).toBeCloseTo(boxPsi(2, BOX, x), 14);
    expect(f.v[3]).toBeCloseTo(0, 12); // the middle of the box is the node of n = 2
  });
  it('narration energies are E_x + E_y + E_z', () => {
    const e = explainer.beats.find((b) => b.id === 'excite')!.narration;
    expect(e).toContain((3 * boxEnergyEV(1, BOX)).toFixed(2));
    expect(e).toContain((2 * boxEnergyEV(1, BOX) + boxEnergyEV(2, BOX)).toFixed(2));
  });
});
