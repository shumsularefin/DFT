// Space-group tools of the Material Builder's Symmetry tab that need the moyo symmetry library (D-146): the
// asymmetric unit with Wyckoff positions and site symmetry, a view of only those atoms, and a CIF written with its
// symmetry. moyo runs in a Web Worker (symmetry-client.ts), started on the first request, so the page never loads
// it unless asked. Loaded on the first visit to the Symmetry tab.
// @source S-032 (moyo: space group, orbits, Wyckoff letters, site symmetry, standardized cells), S-105 (Wyckoff
// positions), S-034 (CIF with symmetry as written by pymatgen's CifWriter; export.ts)
import { asymmetricUnit, type AsuRow } from '../../lib/crystal/asymmetricUnit';
import { cifFromStandardCell } from '../../lib/crystal/export';
import { parsePoscar, writePoscar } from '../../lib/crystal/poscar';
import { describeConventional, describeStandardization } from '../../lib/crystal/standardize';
import { SymmetryClient } from '../../lib/crystal/symmetry-client';
import type { SymmetryResult } from '../../lib/crystal/symmetry';
import type { Structure } from '../../lib/crystal/types';

interface Vesta {
  getPOSCAR(): string;
  getStructure(): { name?: string } | null;
  onChange(fn: () => void): void;
  poscarToAtomIndex(idx: number[]): number[];
  applyPOSCAR(text: string, note?: string): void;
  setMomentsByIndex(vals: number[]): boolean;
  fit(): void;
  selectAtoms(idx: number[]): void;
  setAtomFilter(idx: number[] | null): void;
  hasMagnetism(): boolean;
  toast(msg: string): void;
  log(msg: string, kind?: string): void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const f4 = (x: number) => x.toFixed(4);

interface Done {
  poscar: string;
  structure: Structure;
  result: SymmetryResult;
  rows: AsuRow[];
  symprec: number;
}

export function initSymmetryTools(): { analyze(): Promise<void> } | null {
  const found = (window as unknown as { VESTA?: Vesta }).VESTA;
  if (!found || !$('asu-card') || typeof found.setAtomFilter !== 'function') return null;
  const V: Vesta = found;
  const client = new SymmetryClient();
  let done: Done | null = null;
  let busy = false;
  const out = $('asu-out')!;
  const table = $('asu-table')!;
  const actions = $('asu-actions')!;
  const only = $<HTMLInputElement>('asu-only')!;

  /** Builder atom indices of a list of POSCAR indices. */
  const toAtoms = (idx: number[]) => V.poscarToAtomIndex(idx);

  function clearView() {
    if (only.checked) {
      only.checked = false;
      V.setAtomFilter(null);
    }
  }

  function render(d: Done) {
    const r = d.result;
    out.textContent = `${r.hmSymbol} (No. ${r.number}), ${r.operations.length} operations in this cell: ${d.rows.length} unique atom${d.rows.length === 1 ? '' : 's'} of ${d.structure.species.length}.${V.hasMagnetism() ? ' Moments are not used: this is the symmetry of the atoms alone.' : ''}`;
    table.innerHTML = `<table class="ed-table"><thead><tr>
        <th scope="col">Label</th><th scope="col" title="Multiplicity in the conventional cell and Wyckoff letter">Wyckoff</th>
        <th scope="col">Site sym.</th><th scope="col">x</th><th scope="col">y</th><th scope="col">z</th>
        <th scope="col" title="Atoms of this orbit in the cell on screen">In cell</th>
      </tr></thead><tbody>${d.rows
        .map(
          (x, k) => `<tr>
          <td><button type="button" class="ed-mult" data-asu="${k}" aria-label="Select the ${x.members.length} atoms of ${esc(x.label)} in the view">${esc(x.label)}</button></td>
          <td class="font-mono-code">${esc(x.wyckoff)}</td><td class="font-mono-code">${esc(x.siteSymmetry)}</td>
          <td class="font-mono-code">${f4(x.frac[0])}</td><td class="font-mono-code">${f4(x.frac[1])}</td><td class="font-mono-code">${f4(x.frac[2])}</td>
          <td class="font-mono-code">${x.members.length}</td></tr>`,
        )
        .join('')}</tbody></table>`;
    table.hidden = false;
    actions.hidden = false;
  }

  async function analyze() {
    if (busy) return;
    const symprec = Number($<HTMLInputElement>('asu-prec')?.value);
    if (!(symprec > 0 && symprec <= 0.5)) {
      V.toast('The tolerance is a length in Å above 0 and at most 0.5.');
      return;
    }
    const poscar = V.getPOSCAR();
    let structure: Structure;
    try {
      structure = parsePoscar(poscar).structure;
    } catch (e) {
      out.textContent = `The structure could not be read: ${e instanceof Error ? e.message : String(e)}`;
      return;
    }
    busy = true;
    const btn = $<HTMLButtonElement>('asu-run');
    if (btn) btn.disabled = true;
    out.textContent = 'Finding the space group...';
    const box = $('std-out');
    if (box) box.textContent = '';
    try {
      const result = await client.analyze(structure, { symprec });
      done = { poscar, structure, result, rows: asymmetricUnit(structure, result), symprec };
      clearView();
      render(done);
    } catch (e) {
      done = null;
      table.hidden = true;
      actions.hidden = true;
      out.textContent = `No space group found: ${e instanceof Error ? e.message : String(e)}. A larger tolerance may help for a relaxed structure.`;
    } finally {
      busy = false;
      if (btn) btn.disabled = false;
    }
  }

  $('asu-run')?.addEventListener('click', () => void analyze());
  table.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-asu]');
    const row = b && done ? done.rows[Number(b.dataset.asu)] : null;
    if (row) V.selectAtoms(toAtoms(row.members));
  });
  only.addEventListener('change', () => {
    if (!done) return;
    V.setAtomFilter(only.checked ? toAtoms(done.rows.map((x) => x.rep)) : null);
  });
  $('asu-cif')?.addEventListener('click', async () => {
    if (!done) return;
    try {
      const conv = done.result.stdCell;
      const r2 = await client.analyze(conv, { symprec: done.symprec });
      const res = cifFromStandardCell(conv, r2);
      const name = (V.getStructure()?.name || 'structure').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 40);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([res.text], { type: 'chemical/x-cif' }));
      a.download = `${name}_symmetrized.cif`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      res.notes.forEach((n) => V.log(n, 'accent'));
      V.toast('CIF with symmetry downloaded');
    } catch (e) {
      V.toast(`Could not write the CIF: ${e instanceof Error ? e.message : String(e)}`);
    }
  });
  // Standardize (D-147): replace the cell by moyo's standard conventional or primitive cell. One undo step.
  function standardize(kind: 'conventional' | 'primitive') {
    if (!done) return;
    const r = done.result;
    const cell = kind === 'conventional' ? r.stdCell : r.primStdCell;
    const rep =
      kind === 'conventional'
        ? describeConventional(done.structure, r)
        : describeStandardization(done.structure, r);
    const box = $('std-out');
    const say = (lines: string[]) => {
      if (box) box.innerHTML = lines.map((l) => `<p class="m-0">${esc(l)}</p>`).join('');
    };
    if (!rep.changed) {
      say([rep.headline]);
      V.toast(rep.headline);
      return;
    }
    const magnetic = V.hasMagnetism();
    V.applyPOSCAR(
      writePoscar({ ...cell, comment: done.structure.comment ?? 'standardized' }).text,
      rep.headline,
    );
    // The atoms are re-ordered and may be more or fewer, so the old moments cannot be carried over by position.
    if (magnetic) V.setMomentsByIndex(new Array<number>(cell.species.length).fill(0));
    V.fit();
    say([
      rep.headline,
      ...rep.details,
      ...(magnetic
        ? [
            'The magnetic moments were cleared, because the atoms were re-ordered. Set them again in the Magnetic tab.',
          ]
        : []),
      'Ctrl+Z brings your cell back.',
    ]);
  }
  $('std-conv')?.addEventListener('click', () => standardize('conventional'));
  $('std-prim')?.addEventListener('click', () => standardize('primitive'));

  // An edit makes the result stale: say so and show every atom again.
  V.onChange(() => {
    if (!done || V.getPOSCAR() === done.poscar) return;
    done = null;
    clearView();
    table.hidden = true;
    actions.hidden = true;
    out.textContent = 'The structure changed. Press Find the asymmetric unit again.';
  });
  return { analyze };
}
