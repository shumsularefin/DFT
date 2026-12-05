// Atom labels (D-154). Reference values: the CIF core dictionary's _atom_site_label (S-181) names a site by its
// element and a number; VESTA (S-185) numbers the atoms of a file without labels per element (Nd1 to Nd16, then
// Cu1 to Cu16), and shows a site's label on every drawn copy. The placement tests are plain geometry.
import { describe, expect, it } from 'vitest';
import { atomLabels, labelsWithValues, placeLabels, segmentHitsRect, type LabelCandidate } from './labels';

const at = (el: string, label?: string) => ({ el, frac: [0, 0, 0] as [number, number, number], label });

describe('atom label text', () => {
  const atoms = [...Array.from({ length: 3 }, () => at('Nd')), ...Array.from({ length: 2 }, () => at('Cu'))];

  it('numbers each element from 1, as VESTA does for a POSCAR (not the place in the file)', () => {
    expect(atomLabels(atoms, null, 'site')).toEqual(['Nd1', 'Nd2', 'Nd3', 'Cu1', 'Cu2']);
  });

  it('gives the place in the file, or the element alone, when asked', () => {
    expect(atomLabels(atoms, null, 'number')).toEqual(['Nd #1', 'Nd #2', 'Nd #3', 'Cu #4', 'Cu #5']);
    expect(atomLabels(atoms, null, 'element')).toEqual(['Nd', 'Nd', 'Nd', 'Cu', 'Cu']);
  });

  it('gives every atom of one symmetry site the same label', () => {
    // atoms 0 and 2 are one site, 1 another, 3 and 4 one Cu site
    expect(atomLabels(atoms, [0, 1, 0, 3, 3], 'site')).toEqual(['Nd1', 'Nd2', 'Nd1', 'Cu1', 'Cu1']);
  });

  it('keeps labels from a CIF and never repeats one of them', () => {
    const cif = [at('O', 'O2'), at('O'), at('O'), at('Fe', 'Fe_a')];
    expect(atomLabels(cif, null, 'site')).toEqual(['O2', 'O1', 'O3', 'Fe_a']);
  });
});

describe('labels with a property (D-167)', () => {
  it('adds a moment or a charge after the label, a vector in parentheses, and skips missing values', () => {
    expect(labelsWithValues(['Ni1', 'Ni2', 'O1', 'O2'], [2, -1.995, undefined, null])).toEqual([
      'Ni1 2.00',
      'Ni2 -2.00',
      'O1',
      'O2',
    ]);
    expect(labelsWithValues(['Fe1'], [[0, 0.5, -2]], 1)).toEqual(['Fe1 (0.0, 0.5, -2.0)']);
    // a value that rounds to zero shows no minus sign
    expect(labelsWithValues(['O1'], [-0.001])).toEqual(['O1 0.00']);
  });
});

describe('label placement', () => {
  const c = (x: number, y: number, depth: number, away?: [number, number]): LabelCandidate => ({
    x,
    y,
    r: 5,
    w: 30,
    h: 14,
    depth,
    away,
  });

  it('puts a lone label to the right of its atom, past the ball', () => {
    expect(placeLabels([c(100, 100, 1)])[0]).toEqual({ x: 108, y: 93, side: 0 });
  });

  it('moves the farther of two touching labels to another side, the nearer keeps the right', () => {
    const p = placeLabels([c(100, 100, 2), c(102, 100, 1)]);
    expect(p[1]).toEqual({ x: 110, y: 93, side: 0 });
    expect(p[0]).not.toBeNull();
    expect(p[0]!.x + 30 <= 110 || p[0]!.y + 14 <= 93 || p[0]!.y >= 107).toBe(true);
  });

  it('leaves a label out when every side is taken', () => {
    const many = Array.from({ length: 12 }, (_, i) => c(100, 100, i));
    const p = placeLabels(many);
    // right, left, above and below fit; each corner touches the label above or below, so 8 of 12 are left out
    expect(p.filter((x) => x === null).length).toBe(8);
    expect(placeLabels(many, [], 3, false).every((x) => x !== null)).toBe(true);
  });

  it('keeps off arrows and turns a label away from its own arrow', () => {
    // an arrow going right from the atom: the label goes left
    const p = placeLabels([c(100, 100, 1, [20, 0])], [[100, 100, 130, 100]]);
    expect(p[0]).toEqual({ x: 62, y: 93, side: 1 });
    expect(segmentHitsRect([0, 0], [10, 10], { x0: 4, y0: 4, x1: 6, y1: 6 })).toBe(true);
    expect(segmentHitsRect([0, 0], [10, 0], { x0: 4, y0: 4, x1: 6, y1: 6 })).toBe(false);
  });

  it('centres a label on its atom, so it moves exactly as the atom does when the view turns (D-178)', () => {
    const on = { anchor: 'on' as const };
    expect(placeLabels([c(100, 100, 1)], [], 3, true, on)[0]).toEqual({ x: 85, y: 93, side: -1 });
    // the same atom anywhere on screen: the label keeps the same offset from it (no side to hop to)
    for (const [x, y] of [
      [40, 210],
      [333.25, 17.5],
      [-5, 400],
    ] as const) {
      const p = placeLabels([c(x, y, 1)], [], 3, true, on)[0]!;
      expect([p.x - x, p.y - y]).toEqual([-15, -7]);
    }
    // arrows start at the atom, so a label on its atom ignores them
    expect(placeLabels([c(100, 100, 1, [20, 0])], [[100, 100, 130, 100]], 3, true, on)[0]).not.toBeNull();
  });

  it('on the atom, keeps labels apart by leaving out the farther one, never by moving it', () => {
    const two = [c(100, 100, 2), c(104, 100, 1)];
    const on = placeLabels(two, [], 3, true, { anchor: 'on' });
    expect(on[1]).toEqual({ x: 89, y: 93, side: -1 });
    expect(on[0]).toBeNull();
    expect(placeLabels(two, [], 3, false, { anchor: 'on' })[0]).toEqual({ x: 85, y: 93, side: -1 });
  });

  it('beside the atom, keeps the side a label had while it stays free, so labels do not hop as the view turns', () => {
    // a lone label would go right; one that was on the left last frame stays on the left
    expect(placeLabels([c(100, 100, 1)], [], 3, true, { prev: [1] })[0]).toEqual({ x: 62, y: 93, side: 1 });
    // when its old side is taken it moves, then keeps the new side
    const p = placeLabels([c(100, 100, 2), c(60, 100, 1)], [], 3, true, { prev: [1, null] });
    expect(p[1]!.side).toBe(0);
    expect(p[0]!.side).not.toBe(1);
    const again = placeLabels([c(100, 100, 2), c(60, 100, 1)], [], 3, true, { prev: [p[0]!.side, 0] });
    expect(again).toEqual(p);
  });
});
