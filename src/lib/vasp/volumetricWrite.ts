// Writing one field of a volumetric file (D-160): as a VASP CHGCAR-style file (the POSCAR, a blank line, the grid
// and the values x-fastest, five to a line; a density is stored times the cell volume as VASP stores it) or as a
// Gaussian cube file (atomic units: Bohr lengths, a density in e/Bohr³, a potential in Hartree; values z-fastest,
// six to a line, a new line after each z column). VESTA and most viewers read both.
// @source S-019 (VASP wiki: CHGCAR layout), S-042 (rho * V_cell), S-187 (Gaussian cube format), S-031 (CODATA
// 2018: Bohr radius, Rydberg energy; 1 Hartree = 2 Ry)
import { atomicNumber } from '../crystal/elements';
import { cellVolume, fracToCart } from '../crystal/lattice';
import { writePoscar } from '../crystal/poscar';
import type { Structure } from '../crystal/types';
import { BOHR_RADIUS_ANGSTROM, RYDBERG_ENERGY_EV } from '../physics/constants';

export interface WritableField {
  label: string;
  /** 'e/Å³', 'μB/Å³' (densities, per Å³), 'eV' (potential) or '' (no unit, such as ELF). */
  unit: string;
  values: ArrayLike<number>;
}

const isDensity = (unit: string) => unit.endsWith('/Å³');
const e = (x: number, d: number) => x.toExponential(d).toUpperCase();

/** A CHGCAR-style file of one field: a density is multiplied by the cell volume, other fields are written as they are. */
export function writeVaspVolumetric(
  structure: Structure,
  grid: readonly [number, number, number],
  field: WritableField,
  comment: string,
): string {
  const V = cellVolume(structure.lattice);
  const k = isDensity(field.unit) ? V : 1;
  const head = writePoscar(structure, { comment, decimals: 10 }).text.replace(/\n+$/, '');
  const out: string[] = [head, '', ` ${grid.join(' ')}`];
  const n = grid[0] * grid[1] * grid[2];
  for (let i = 0; i < n; i += 5) {
    const row: string[] = [];
    for (let j = i; j < Math.min(n, i + 5); j++) row.push(e(field.values[j]! * k, 10));
    out.push(' ' + row.join(' '));
  }
  return out.join('\n') + '\n';
}

/** A Gaussian cube file of one field, in atomic units. */
export function writeCube(
  structure: Structure,
  grid: readonly [number, number, number],
  field: WritableField,
  comment: string,
): string {
  const b = BOHR_RADIUS_ANGSTROM;
  const hartree = 2 * RYDBERG_ENERGY_EV;
  const factor = isDensity(field.unit) ? b ** 3 : field.unit === 'eV' ? 1 / hartree : 1;
  const unit = isDensity(field.unit)
    ? `${field.unit.split('/')[0]}/Bohr^3`
    : field.unit === 'eV'
      ? 'Hartree'
      : 'no unit';
  const f6 = (x: number) => x.toFixed(6).padStart(12);
  const L = structure.lattice;
  const out: string[] = [
    comment.replace(/\s+/g, ' ').slice(0, 80),
    `${field.label}, ${unit}, written by the DFT Handbook Material Builder`,
    `${String(structure.species.length).padStart(5)}${f6(0)}${f6(0)}${f6(0)}`,
  ];
  for (let a = 0; a < 3; a++)
    out.push(`${String(grid[a]).padStart(5)}${[0, 1, 2].map((c) => f6(L[a]![c]! / grid[a]! / b)).join('')}`);
  structure.frac.forEach((f, i) => {
    const z = atomicNumber(structure.species[i]!) ?? 0;
    const x = fracToCart(f, L);
    out.push(`${String(z).padStart(5)}${f6(z)}${x.map((c) => f6(c / b)).join('')}`);
  });
  const [nx, ny, nz] = grid;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const col: string[] = [];
      for (let k = 0; k < nz; k++) col.push(e(field.values[i + nx * (j + ny * k)]! * factor, 5).padStart(13));
      for (let s = 0; s < col.length; s += 6) out.push(col.slice(s, s + 6).join(''));
    }
  return out.join('\n') + '\n';
}
