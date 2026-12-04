// Magnetic CIF (.mcif) writer, so a structure with its moments opens in VESTA with arrows (D-134).
// @source S-179 (magCIF: _space_group_symop_magn_operation.xyz with a time-reversal flag, _atom_site_moment.label and
// _atom_site_moment.crystalaxis_x/y/z, the moment components in Bohr magnetons along unit vectors parallel to a, b, c).
// The underscore spellings used here are the ones VESTA 3.5.8 recognises (read from its program, see S-179 notes).
// The cell is written in P1 (identity only), one site per atom, so every moment is kept exactly as given.
import { latticeParameters } from '../crystal/lattice';
import { inv3 } from '../crystal/linalg';
import type { Mat3, Structure, Vec3 } from '../crystal/types';

export interface McifInput {
  structure: Structure;
  /**
   * One entry per atom. A number is a collinear moment (VASP ISPIN = 2): collinear moments have no direction in
   * real space (S-065), so it is drawn along c. A vector is a non-collinear moment in Cartesian components.
   */
  moments: readonly (number | Vec3)[];
  title?: string;
  /** One comment line on how the arrows were made; replaces the default note on collinear moments. */
  note?: string;
}

const f = (x: number, d = 6) => (Math.abs(x) < 10 ** -d ? 0 : x).toFixed(d);

/** Cartesian vector to components along unit vectors parallel to a, b and c. */
function toCrystalAxis(v: Vec3, L: Mat3): Vec3 {
  const unit = L.map((r) => {
    const n = Math.hypot(r[0], r[1], r[2]);
    return [r[0] / n, r[1] / n, r[2] / n] as Vec3;
  });
  // v = cx * a^ + cy * b^ + cz * c^, so (cx, cy, cz) = v * U^-1 with the unit vectors as rows of U
  const U = unit as unknown as Mat3;
  const Ui = inv3(U);
  return [0, 1, 2].map((j) => v[0] * Ui[0]![j]! + v[1] * Ui[1]![j]! + v[2] * Ui[2]![j]!) as unknown as Vec3;
}

export function writeMcif(inp: McifInput): string {
  const s = inp.structure;
  if (inp.moments.length !== s.species.length)
    throw new Error(`Give one moment per atom: ${s.species.length} values, not ${inp.moments.length}.`);
  const p = latticeParameters(s.lattice);
  const counts = new Map<string, number>();
  const labels = s.species.map((el) => {
    const n = (counts.get(el) ?? 0) + 1;
    counts.set(el, n);
    return `${el}${n}`;
  });
  const title = (inp.title ?? s.comment ?? 'structure').replace(/[\r\n]+/g, ' ').trim() || 'structure';
  const out: string[] = [
    '# Magnetic CIF written by the DFT Handbook Material Builder (P1 cell, moments in Bohr magnetons).',
    `# ${(inp.note ?? 'Collinear moments are drawn along c; VASP collinear moments have no direction in space.').replace(/[\r\n]+/g, ' ')}`,
    `data_${title.replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 60) || 'structure'}`,
    `_chemical_name_common '${title.replace(/'/g, '')}'`,
    `_cell_length_a ${f(p.a)}`,
    `_cell_length_b ${f(p.b)}`,
    `_cell_length_c ${f(p.c)}`,
    `_cell_angle_alpha ${f(p.alpha)}`,
    `_cell_angle_beta ${f(p.beta)}`,
    `_cell_angle_gamma ${f(p.gamma)}`,
    '_space_group_magn_name_BNS "P1"',
    '',
    'loop_',
    '_space_group_symop_magn_operation_id',
    '_space_group_symop_magn_operation_xyz',
    '1 x,y,z,+1',
    '',
    'loop_',
    '_space_group_symop_magn_centering_id',
    '_space_group_symop_magn_centering_xyz',
    '1 x,y,z,+1',
    '',
    'loop_',
    '_atom_site_label',
    '_atom_site_type_symbol',
    '_atom_site_fract_x',
    '_atom_site_fract_y',
    '_atom_site_fract_z',
    '_atom_site_occupancy',
    ...s.frac.map((x, i) => `${labels[i]} ${s.species[i]} ${f(x[0])} ${f(x[1])} ${f(x[2])} 1`),
  ];
  const rows: string[] = [];
  inp.moments.forEach((m, i) => {
    const c: Vec3 = typeof m === 'number' ? [0, 0, m] : toCrystalAxis(m, s.lattice);
    if (Math.hypot(c[0], c[1], c[2]) < 1e-6) return;
    rows.push(`${labels[i]} ${f(c[0], 4)} ${f(c[1], 4)} ${f(c[2], 4)}`);
  });
  if (rows.length)
    out.push(
      '',
      'loop_',
      '_atom_site_moment_label',
      '_atom_site_moment_crystalaxis_x',
      '_atom_site_moment_crystalaxis_y',
      '_atom_site_moment_crystalaxis_z',
      ...rows,
    );
  return out.join('\n') + '\n';
}
