// Named collinear orderings (FM, A, C, G, rock-salt type II) for the Material Builder's Magnetic tab (D-127).
// A thin wrapper over the site's ordering and MAGMOM code (src/lib/magnetism, golden-tested in M13.1), so the
// Builder and the Magnetic tool give the same cell, the same signs and the same MAGMOM for the same input.
// @source S-065 (VASP wiki MAGMOM), S-041, S-042 (POSCAR order, starting moments)
import type { Structure } from '../../lib/crystal/types';
import { magmomFor } from '../../lib/magnetism/magmom';
import {
  NAMED_LABEL,
  namedOrdering,
  type MagneticConfiguration,
  type NamedKind,
} from '../../lib/magnetism/orderings';
import { BATCH_DEFAULT, buildNamed } from '../tools/magnetic/magneticModel';
import { MagneticError, selectMagneticSites } from '../../lib/magnetism/sublattice';
import { determinant } from '../../lib/crystal/supercell';

export const ORDER_KINDS: readonly NamedKind[] = ['FM', 'A', 'C', 'G', 'RS2'];

export interface OrderingInput {
  kind: NamedKind;
  /** Stacking (A) or chain (C) axis on the magnetic grid; 'auto' lets the grid choose and says why. */
  axis?: 'auto' | 0 | 1 | 2;
  /**
   * 'minimal': the smallest supercell that holds the pattern. 'common': one cell that holds FM, A, C and G (and
   * this kind), so their energies can be compared. 'as-given': keep the cell, or say what it needs.
   */
  cell?: 'minimal' | 'common' | 'as-given';
  /** Magnetic elements; empty means every d- or f-block site. */
  elements?: readonly string[];
  /** Starting magnitude per magnetic element, in Bohr magnetons (entered by the user). */
  magnitudes: Readonly<Record<string, number>>;
}

export type OrderingResult =
  | {
      ok: true;
      label: string;
      /** POSCAR of the ordered cell (sites grouped by species). */
      poscar: string;
      /** One moment per site, in the POSCAR order above. */
      values: number[];
      magmom: string;
      /** Copies of the input cell. */
      det: number;
      up: number;
      down: number;
      notes: string[];
    }
  | { ok: false; error: string };

/** Elements the Builder offers as magnetic by default (d- and f-block), in order of appearance. */
export function magneticCandidates(s: Structure): string[] {
  try {
    return [...new Set(selectMagneticSites(s).map((i) => s.species[i]!))];
  } catch {
    return [];
  }
}

export function buildOrdering(s: Structure, inp: OrderingInput): OrderingResult {
  try {
    const els = inp.elements && inp.elements.length ? inp.elements : magneticCandidates(s);
    if (els.length === 0)
      return { ok: false, error: 'No transition-metal or f-block site found: tick the magnetic element.' };
    const axis = inp.axis ?? 'auto';
    let c: MagneticConfiguration;
    if (inp.cell === 'common') {
      const b = buildNamed(s, BATCH_DEFAULT, inp.kind, axis, els, true);
      if (!b.current) return { ok: false, error: b.error ?? 'Could not build the common cell.' };
      c = b.current;
    } else {
      const req =
        (inp.kind === 'A' || inp.kind === 'C') && axis !== 'auto'
          ? { kind: inp.kind, axis }
          : { kind: inp.kind };
      c = namedOrdering(s, req, { elements: els, cell: inp.cell ?? 'minimal' });
    }
    const m = magmomFor(c, { magnitudes: inp.magnitudes });
    const notes = [...c.notes];
    if (c.axis) notes.push(`Axis: ${c.axis.reason}.`);
    notes.push(...m.notes);
    return {
      ok: true,
      label: NAMED_LABEL[inp.kind],
      poscar: m.poscar,
      values: m.values,
      magmom: m.magmom,
      det: determinant(c.matrix),
      up: c.signs.filter((x) => x > 0).length,
      down: c.signs.filter((x) => x < 0).length,
      notes,
    };
  } catch (e) {
    return { ok: false, error: e instanceof MagneticError || e instanceof Error ? e.message : String(e) };
  }
}
