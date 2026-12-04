// The asymmetric unit of a structure for the Material Builder (D-146): one atom per symmetry orbit, with its Wyckoff
// position (multiplicity in the conventional cell and letter) and site symmetry, from the moyo analysis.
// @source S-032 (moyo and spglib: orbits, Wyckoff letters and site symmetry of each atom), S-105 (International
// Tables A: a Wyckoff position's multiplicity counts its points in the conventional cell)
import { cellVolume } from './lattice';
import type { SymmetryResult } from './symmetry';
import type { Structure, Vec3 } from './types';

export interface AsuRow {
  /** Atom (index into the analysed structure) that stands for the orbit: its first atom. */
  rep: number;
  /** Every atom of the orbit, ascending. */
  members: number[];
  el: string;
  /** Element and a running number per element (Na1, Cl1). */
  label: string;
  /** Multiplicity in the conventional cell and the Wyckoff letter, such as 4a. */
  wyckoff: string;
  siteSymmetry: string;
  frac: Vec3;
}

type Analysis = Pick<SymmetryResult, 'orbits' | 'wyckoffs' | 'siteSymmetries' | 'stdCell'>;

/** One row per orbit, in the order of each orbit's first atom. */
export function asymmetricUnit(s: Structure, r: Analysis): AsuRow[] {
  const groups = new Map<number, number[]>();
  r.orbits.forEach((o, i) => {
    const g = groups.get(o);
    if (g) g.push(i);
    else groups.set(o, [i]);
  });
  // Points per orbit in the conventional cell: the count in this cell scaled by the volume ratio (the conventional
  // cell holds the same crystal, so it has V_conv / V atoms for every atom here).
  const ratio = cellVolume(r.stdCell.lattice) / cellVolume(s.lattice);
  const count = new Map<string, number>();
  return [...groups.values()]
    .sort((a, b) => a[0]! - b[0]!)
    .map((members) => {
      const rep = members[0]!;
      const el = s.species[rep]!;
      const n = (count.get(el) ?? 0) + 1;
      count.set(el, n);
      const mult = Math.round(members.length * ratio);
      return {
        rep,
        members,
        el,
        label: `${el}${n}`,
        wyckoff: `${mult}${r.wyckoffs[rep] ?? ''}`,
        siteSymmetry: r.siteSymmetries[rep] ?? '',
        frac: s.frac[rep]!,
      };
    });
}
