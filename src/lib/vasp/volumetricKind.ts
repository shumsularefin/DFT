// Which kind of VASP volumetric file a name stands for, kept apart from the readers so the Builder's start-up
// code can route a file to the Volume tab without loading them (D-144). @source S-019 (VASP wiki: file names)
export type VolumetricKind = 'charge' | 'elf' | 'potential';

/** The kind of file a name stands for (VASP's own file names, with any extension or prefix), or null. */
export function kindFromName(name: string): VolumetricKind | null {
  const n = name.toUpperCase();
  if (n.includes('LOCPOT')) return 'potential';
  if (n.includes('ELFCAR')) return 'elf';
  if (/CHGCAR|PARCHG|AECCAR|(^|[^A-Z])CHG([^A-Z]|$)/.test(n)) return 'charge';
  return null;
}
