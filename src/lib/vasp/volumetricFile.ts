// One reader for the volumetric files the Material Builder's Volume tab opens (D-144): CHGCAR, CHG, PARCHG and
// AECCAR (charge, stored as rho * V_cell), ELFCAR (the electron localization function, 0 to 1) and LOCPOT (the
// local potential in eV). Each becomes a list of named fields in real units, on the grid of the file.
// @source S-019 (VASP wiki: CHGCAR, LOCPOT, ELFCAR, LELF), S-042 (charge stored as rho * V_cell; AECCAR0 and
// AECCAR2), S-173 (ELF ranges from 0 to 1)
import { cellVolume } from '../crystal/lattice';
import type { Structure } from '../crystal/types';
import { parseChgcar } from './chgcar';
import { parseLocpot } from './locpot';

export type VolumetricKind = 'charge' | 'elf' | 'potential';

export interface VolumetricField {
  key: string;
  label: string;
  /** Unit of the values, '' when they have none. */
  unit: string;
  values: Float64Array;
  /** True when the field is a density whose cell integral means something (electrons, moment). */
  density: boolean;
  /** True when the field takes both signs in a meaningful way (spin density). */
  signed: boolean;
}

export interface VolumetricFile {
  kind: VolumetricKind;
  structure: Structure;
  grid: readonly [number, number, number];
  volumeA3: number;
  fields: VolumetricField[];
}

/** The kind of file a name stands for (VASP's own file names, with any extension or prefix), or null. */
export function kindFromName(name: string): VolumetricKind | null {
  const n = name.toUpperCase();
  if (n.includes('LOCPOT')) return 'potential';
  if (n.includes('ELFCAR')) return 'elf';
  if (/CHGCAR|PARCHG|AECCAR|(^|[^A-Z])CHG([^A-Z]|$)/.test(n)) return 'charge';
  return null;
}

/** Read a volumetric file of the given kind. Throws with a reason a reader can act on when it does not parse. */
export function readVolumetric(text: string, kind: VolumetricKind): VolumetricFile {
  if (kind === 'charge') {
    const c = parseChgcar(text);
    const V = c.volumeA3;
    const scale = (raw: Float64Array) => raw.map((x) => x / V);
    const fields: VolumetricField[] = [
      {
        key: 'total',
        label: 'Charge density',
        unit: 'e/Å³',
        values: scale(c.totalRaw),
        density: true,
        signed: false,
      },
    ];
    if (c.diffRaw)
      fields.push({
        key: 'spin',
        label: 'Spin density (second block: up minus down for ISPIN = 2)',
        unit: 'μB/Å³',
        values: scale(c.diffRaw),
        density: true,
        signed: true,
      });
    return { kind, structure: c.structure, grid: c.grid, volumeA3: V, fields };
  }
  // ELFCAR and LOCPOT share the layout and are not multiplied by the cell volume.
  const l = parseLocpot(text);
  const elf = kind === 'elf';
  const fields: VolumetricField[] = [
    {
      key: 'first',
      label: elf ? 'ELF' : 'Local potential',
      unit: elf ? '' : 'eV',
      values: l.potentialEv,
      density: false,
      signed: false,
    },
  ];
  if (l.potentialDownEv)
    fields.push({
      key: 'second',
      label: elf ? 'ELF, second block (second spin)' : 'Local potential, second block',
      unit: elf ? '' : 'eV',
      values: l.potentialDownEv,
      density: false,
      signed: false,
    });
  return {
    kind,
    structure: l.structure,
    grid: l.grid,
    volumeA3: Math.abs(cellVolume(l.structure.lattice)),
    fields,
  };
}

/** The structure part of the file as POSCAR text (the lines before the blank line ahead of the grid). */
export function poscarHeader(text: string): string {
  const lines = text.split(/\r?\n/);
  for (let i = 7; i < lines.length; i++)
    if (lines[i]!.trim() === '') return lines.slice(0, i).join('\n') + '\n';
  throw new Error('This file has no blank line after its structure, so it is not a VASP volumetric file.');
}
