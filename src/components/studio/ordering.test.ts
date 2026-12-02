// The Builder's ordering wrapper must agree with the Magnetic tool's model (same library, same options).
import { describe, expect, it } from 'vitest';
import { readStructure } from '../../lib/crystal/io';
import { buildNamed, EXAMPLE_POSCAR } from '../tools/magnetic/magneticModel';
import { magmomFor } from '../../lib/magnetism/magmom';
import { buildOrdering, magneticCandidates } from './ordering';

const s = readStructure('POSCAR', EXAMPLE_POSCAR).structure;
const mags = { Mn: 4 };

describe('Builder orderings', () => {
  it('offers the d-block element as magnetic', () => {
    expect(magneticCandidates(s)).toEqual(['Mn']);
  });

  it.each(['FM', 'A', 'C', 'G'] as const)(
    '%s matches the Magnetic tool (smallest cell of its own)',
    (kind) => {
      const r = buildOrdering(s, { kind, magnitudes: mags });
      const ref = buildNamed(s, [kind], kind, 'auto', ['Mn'], false).current!;
      const m = magmomFor(ref, { magnitudes: mags });
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.poscar).toBe(m.poscar);
      expect(r.values).toEqual(m.values);
      expect(r.magmom).toBe(m.magmom);
    },
  );

  it('G-type alone needs 2 copies of the cubic perovskite; the cell shared with FM, A and C needs 4', () => {
    const r = buildOrdering(s, { kind: 'G', magnitudes: mags });
    expect(r.ok && [r.det, r.up, r.down, r.values.length]).toEqual([2, 1, 1, 10]);
    // the same 20-atom cell the Magnetic tool builds by default (one cell for all orderings)
    const c = buildOrdering(s, { kind: 'G', cell: 'common', magnitudes: mags });
    const ref = magmomFor(buildNamed(s, ['FM', 'A', 'C', 'G'], 'G', 'auto', ['Mn'], true).current!, {
      magnitudes: mags,
    });
    expect(c.ok && [c.det, c.up, c.down, c.poscar]).toEqual([4, 2, 2, ref.poscar]);
  });

  it('keeps the cell for FM and explains why an AFM pattern does not fit it', () => {
    const fm = buildOrdering(s, { kind: 'FM', cell: 'as-given', magnitudes: mags });
    expect(fm.ok && fm.values).toEqual([0, 4, 0, 0, 0]);
    const g = buildOrdering(s, { kind: 'G', cell: 'as-given', magnitudes: mags });
    expect(g.ok).toBe(false);
    expect(!g.ok && g.error).toMatch(/does not fit the current cell/);
  });

  it('asks for a magnitude instead of inventing one', () => {
    const r = buildOrdering(s, { kind: 'FM', magnitudes: {} });
    expect(!r.ok && r.error).toMatch(/starting magnitude for Mn/);
  });
});
