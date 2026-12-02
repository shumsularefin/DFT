// Named collinear orderings (FM, A, C, G, rock-salt type II) for the Material Builder's Magnetic tab (D-127).
// A thin wrapper over the site's ordering and MAGMOM code (src/lib/magnetism, golden-tested in M13.1), so the
// Builder and the Magnetic tool give the same cell, the same signs and the same MAGMOM for the same input.
// @source S-065 (VASP wiki MAGMOM), S-041, S-042 (POSCAR order, starting moments)
import type { Structure, Vec3 } from '../../lib/crystal/types';
import { magmomFor } from '../../lib/magnetism/magmom';
import {
  NAMED_LABEL,
  customOrdering,
  namedOrdering,
  requiredK,
  type MagneticConfiguration,
  type NamedKind,
  type OrderingRequest,
} from '../../lib/magnetism/orderings';
import { BATCH_DEFAULT, buildNamed } from '../tools/magnetic/magneticModel';
import { MagneticError, selectMagneticSites } from '../../lib/magnetism/sublattice';
import { IDENTITY, determinant, minimalCommonSupercell } from '../../lib/crystal/supercell';
import type { IntMat3 } from '../../lib/crystal/reduction';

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

/** One magnetic element and the ordering of its own sublattice (D-128). */
export interface SublatticeOrder {
  element: string;
  kind: NamedKind;
  axis?: 'auto' | 0 | 1 | 2;
  /** Starting magnitude in Bohr magnetons, entered by the user. A negative value flips the whole sublattice. */
  moment: number;
}

export interface CompositeInput {
  sublattices: readonly SublatticeOrder[];
  cell?: 'minimal' | 'common' | 'as-given';
}

const fmtK = (k: Vec3) => `(${k.map((x) => (x === 0 ? '0' : x === 0.5 ? '1/2' : String(x))).join(', ')})`;

function request(kind: NamedKind, axis: 'auto' | 0 | 1 | 2 | undefined): OrderingRequest {
  return (kind === 'A' || kind === 'C') && axis !== undefined && axis !== 'auto' ? { kind, axis } : { kind };
}

/**
 * Several magnetic sublattices, each with its own named ordering (for example G-type on the B site and C-type on the
 * rare-earth A site of an RMO3 perovskite), built in one cell that holds every pattern. Each sublattice uses the same
 * definitions as `buildOrdering` (S-058); the first site of each sublattice is up unless its moment is negative.
 */
export function buildComposite(s: Structure, inp: CompositeInput): OrderingResult {
  try {
    const subs = inp.sublattices;
    if (subs.length === 0)
      return { ok: false, error: 'Choose an ordering for at least one magnetic element.' };
    for (const x of subs) {
      if (!s.species.includes(x.element))
        return { ok: false, error: `No ${x.element} site in this structure.` };
      if (!Number.isFinite(x.moment) || x.moment === 0)
        return { ok: false, error: `Enter a starting magnitude for ${x.element} (in Bohr magnetons).` };
    }
    if (new Set(subs.map((x) => x.element)).size !== subs.length)
      return { ok: false, error: 'Each element can have only one ordering.' };
    const ks: Vec3[] = [];
    const reqs = subs.map((x) => {
      const r = request(x.kind, x.axis);
      try {
        ks.push(requiredK(s, r, { elements: [x.element] }));
      } catch (e) {
        throw new Error(`${x.element}: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
      }
      if (inp.cell === 'common' && x.kind !== 'RS2')
        for (const kind of ['FM', 'A', 'C', 'G'] as const)
          ks.push(requiredK(s, request(kind, x.axis), { elements: [x.element] }));
      return r;
    });
    let M: IntMat3;
    if (inp.cell === 'as-given') {
      const need = ks.filter((k) => k.some((v) => v !== 0));
      if (need.length) {
        const n = determinant(minimalCommonSupercell(s, ks, { maxDet: 16 }).matrix);
        return {
          ok: false,
          error: `This ordering does not fit the current cell (it needs k = ${need.map(fmtK).join(', ')}). The smallest cell that holds it has ${n} copies of the current one.`,
        };
      }
      M = IDENTITY;
    } else M = minimalCommonSupercell(s, ks, { maxDet: 16 }).matrix;
    const cfgs = subs.map((x, i) =>
      namedOrdering(s, reqs[i] as Extract<OrderingRequest, { kind: NamedKind }>, {
        elements: [x.element],
        cell: M,
      }),
    );
    const big = cfgs[0]!.structure;
    const signs = big.species.map(() => 0);
    const mags = big.species.map(() => 0);
    subs.forEach((x, i) => {
      const c = cfgs[i]!;
      const flip = x.moment < 0 ? -1 : 1;
      for (const j of c.magneticSites) {
        signs[j] = c.signs[j]! * flip;
        mags[j] = Math.abs(x.moment);
      }
    });
    const c: MagneticConfiguration = { ...customOrdering(big, signs, mags), matrix: M };
    const m = magmomFor(c);
    const notes: string[] = [];
    subs.forEach((x, i) => {
      const ci = cfgs[i]!;
      const own = ci.notes.filter((n) => !n.startsWith('Built in a supercell'));
      if (ci.axis) own.push(`Axis: ${ci.axis.reason}.`);
      for (const n of own) notes.push(`${x.element}: ${n}`);
    });
    if (determinant(M) > 1)
      notes.unshift(`Built in a supercell of ${determinant(M)} copies of the input cell.`);
    notes.push(...m.notes);
    return {
      ok: true,
      label: subs.map((x) => `${x.element} ${NAMED_LABEL[x.kind]}`).join(', '),
      poscar: m.poscar,
      values: m.values,
      magmom: m.magmom,
      det: determinant(M),
      up: signs.filter((v) => v > 0).length,
      down: signs.filter((v) => v < 0).length,
      notes,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
