// The Material Builder's Analyze step reads DOSCAR and EIGENVAL and fits E(V) with the site's golden-tested code
// (D-173), handed to the Studio script in the shapes it draws. One reader per file format on the whole site.
// @source S-019 (DOSCAR, EIGENVAL), S-042, S-061 (Birch-Murnaghan equation of state), S-068 (the fit)
import { parseDoscar } from '../../lib/vasp/doscar';
import { computeBandGap, parseEigenval } from '../../lib/vasp/eigenval';
import { eosEnergy, fitEos } from '../../lib/physics/eos';

export interface StudioDos {
  /** Fermi energy, eV. */
  ef: number;
  spin: boolean;
  /** Energies relative to the Fermi energy, eV. */
  e: number[];
  up: number[];
  dn: number[] | null;
}

export function studioDoscar(text: string): StudioDos {
  const d = parseDoscar(text);
  return {
    ef: d.efermi,
    spin: d.ispin === 2,
    e: d.energies.map((x) => x - d.efermi),
    up: [...d.totalUp],
    dn: d.totalDown ? [...d.totalDown] : null,
  };
}

export interface StudioBands {
  ispin: 1 | 2;
  nelect: number;
  nkpts: number;
  nbands: number;
  kpts: [number, number, number][];
  /** E[spin][k][band], eV. */
  E: number[][][];
  /** The gap from the occupations (computeBandGap), or null when the file has none. */
  gap: { gap: number; direct: boolean; vbm: number; cbm: number } | null;
}

export function studioEigenval(text: string): StudioBands {
  const g = parseEigenval(text);
  const haveOcc = g.occupations.some((s) => s.some((k) => k.some((o) => Number.isFinite(o))));
  const bg = haveOcc ? computeBandGap(g) : null;
  return {
    ispin: g.ispin,
    nelect: g.nelect,
    nkpts: g.nkpt,
    nbands: g.nbands,
    kpts: g.kpoints.map((k) => [k[0], k[1], k[2]]),
    E: g.eigenvalues.map((s) => s.map((k) => [...k])),
    gap: bg
      ? {
          gap: bg.gapEv,
          direct: bg.kind === 'direct',
          vbm: bg.vbm?.energyEv ?? NaN,
          cbm: bg.cbm?.energyEv ?? NaN,
        }
      : null,
  };
}

export interface StudioEos {
  v0: number;
  e0: number;
  /** GPa. */
  b0: number;
  b0p: number;
  /** eV per cell. */
  rms: number;
  inRange: boolean;
  volumes: number[];
  energies: number[];
  curve: (v: number) => number;
  warnings: { message: string; heuristic: boolean }[];
}

/** Third-order Birch-Murnaghan fit of volume-energy pairs (Angstrom^3, eV), the same fit as the EOS tool. */
export function studioEos(pairs: readonly (readonly number[])[]): StudioEos {
  const f = fitEos(pairs.map((p) => ({ volume: p[0]!, energy: p[1]! })));
  const vols = f.points.map((p) => p.volume);
  return {
    v0: f.params.v0,
    e0: f.params.e0,
    b0: f.b0GPa,
    b0p: f.params.b1,
    rms: f.rmsResidual,
    inRange: f.params.v0 > vols[0]! && f.params.v0 < vols.at(-1)!,
    volumes: vols,
    energies: f.points.map((p) => p.energy),
    curve: (v) => eosEnergy('birch_murnaghan', v, f.params),
    warnings: f.warnings.map((w) => ({ message: w.message, heuristic: w.heuristic })),
  };
}
