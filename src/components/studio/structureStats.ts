// Structure statistics in the Material Builder's Symmetry tab: the distortion of coordination polyhedra (D-161)
// the distributions of distances and angles (D-162) and the local structure of each atom (D-163).
// Loaded on the first visit to the Symmetry tab.
// @source S-188 (quadratic elongation, bond-angle variance), S-189 (Baur's distortion index), S-190 (g(r)), S-191 (adaptive
// common neighbour analysis)
import { cnaAll, type LocalStructure } from '../../lib/crystal/cna';
import { distortion, polyhedronOf } from '../../lib/crystal/distortion';
import { bondAngles, bondLengths, rdf } from '../../lib/crystal/distributions';
import { parsePoscar } from '../../lib/crystal/poscar';
import type { Structure } from '../../lib/crystal/types';

import { MiniPlotly } from './miniPlot';

interface Vesta {
  getPOSCAR(): string;
  onChange(fn: () => void): void;
  toast(msg: string): void;
  selectAtoms(idxs: number[]): void;
  poscarToAtomIndex(idxs: number[]): number[];
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function initStructureStats(): { refresh(): void } | null {
  const found = (window as unknown as { VESTA?: Vesta }).VESTA;
  if (!found || !$('pd-card')) return null;
  const V: Vesta = found;

  const read = (): Structure | null => {
    try {
      return parsePoscar(V.getPOSCAR()).structure;
    } catch {
      return null;
    }
  };

  /** Element choices follow the structure; a choice that is still there is kept. */
  function syncElements(): void {
    const s = read();
    const els = s ? [...new Set(s.species)] : [];
    const fill = (id: string, any: boolean) => {
      const sel = $<HTMLSelectElement>(id);
      if (!sel) return;
      const keep = sel.value;
      sel.innerHTML =
        (any ? '<option value="">Any element</option>' : '') +
        els.map((e) => `<option value="${esc(e)}">${esc(e)}</option>`).join('');
      if ([...sel.options].some((o) => o.value === keep)) sel.value = keep;
    };
    fill('pd-centre', false);
    fill('pd-ligand', true);
    fill('ds-a', true);
    fill('ds-b', true);
  }

  $('pd-go')?.addEventListener('click', () => {
    const s = read();
    const out = $('pd-out');
    if (!s || !out) return;
    const el = $<HTMLSelectElement>('pd-centre')?.value;
    const lig = $<HTMLSelectElement>('pd-ligand')?.value || undefined;
    const tol = Number($<HTMLInputElement>('pd-tol')?.value);
    if (!(tol >= 0 && tol <= 1)) {
      V.toast('The tolerance is a fraction from 0 to 1.');
      return;
    }
    const seen = new Map<string, number>();
    const rows: string[] = [];
    s.species.forEach((e, i) => {
      const n = (seen.get(e) ?? 0) + 1;
      seen.set(e, n);
      if (e !== el) return;
      const d = distortion(polyhedronOf(s, i, tol, lig));
      const f = (x: number | null, k: number) => (x === null ? 'n/a' : x.toFixed(k));
      rows.push(
        `<tr><td>${esc(e)}${n}</td><td>${d.n}</td><td>${d.meanBond.toFixed(4)}</td><td>${d.baur.toFixed(5)}</td><td>${f(d.elongation, 5)}</td><td>${f(d.angleVariance, 3)}</td><td>${f(d.volume, 4)}</td></tr>`,
      );
    });
    if (!rows.length) {
      out.textContent = 'Pick a centre element.';
      return;
    }
    out.innerHTML = `<div class="ed-sites" role="region" aria-label="Polyhedron distortion table" tabindex="0"><table class="ed-table"><thead><tr><th scope="col">Atom</th><th scope="col">Ligands</th><th scope="col">Mean bond (Å)</th><th scope="col">D</th><th scope="col">λ</th><th scope="col">σ² (deg²)</th><th scope="col">V (Å³)</th></tr></thead><tbody>${rows.join('')}</tbody></table></div><p class="text-[10px] text-mut m-0">n/a: λ and σ² are defined for 4 or 6 ligands; V needs the ligands to enclose the centre.</p>`;
  });

  // Distributions (D-162)
  const kind = () => $<HTMLSelectElement>('ds-kind')?.value ?? 'rdf';
  $('ds-kind')?.addEventListener('change', () => {
    const ang = kind() === 'ang';
    const a = $('ds-a-label');
    const b = $('ds-b-label');
    if (a) a.textContent = ang ? 'Centre' : 'From';
    if (b) b.textContent = ang ? 'neighbours' : 'to';
    const rmax = $<HTMLInputElement>('ds-rmax');
    const bin = $<HTMLInputElement>('ds-bin');
    if (rmax) rmax.value = kind() === 'rdf' ? '8' : '3';
    if (bin) bin.value = ang ? '2' : '0.05';
  });
  $('ds-go')?.addEventListener('click', () => {
    const s = read();
    const out = $('ds-out');
    if (!s || !out) return;
    const a = $<HTMLSelectElement>('ds-a')?.value || undefined;
    const b = $<HTMLSelectElement>('ds-b')?.value || undefined;
    const rMax = Number($<HTMLInputElement>('ds-rmax')?.value);
    const bin = Number($<HTMLInputElement>('ds-bin')?.value);
    const k = kind();
    if (!(rMax > 0 && rMax <= 20) || !(bin > 0) || (k !== 'ang' && bin >= rMax)) {
      V.toast('The distance is up to 20 Å and the bin is smaller than it.');
      return;
    }
    const pair = `${a ?? 'any'}-${b ?? 'any'}`;
    if (k === 'rdf') {
      const h = rdf(s, rMax, bin, a, b);
      const top = h.y.reduce((m, y, i) => (y > h.y[m]! ? i : m), 0);
      out.textContent = `g(r) of ${pair} up to ${rMax} Å; the highest peak is at ${h.x[top]!.toFixed(2)} Å.`;
      MiniPlotly.newPlot($('ds-plot')!, [{ x: h.x, y: h.y, mode: 'lines', name: 'g(r)' }], {
        title: `g(r), ${pair}`,
        xaxis: { title: 'r (Å)' },
        yaxis: { title: 'g(r)' },
      });
    } else if (k === 'len') {
      const h = bondLengths(s, rMax, bin, a, b);
      const first = h.y.findIndex((y) => y > 0);
      out.textContent = h.n
        ? `${h.n} ${pair} pairs up to ${rMax} Å; the shortest are near ${h.x[first]!.toFixed(2)} Å.`
        : `No ${pair} pairs up to ${rMax} Å.`;
      MiniPlotly.newPlot($('ds-plot')!, [{ x: h.x, y: h.y, mode: 'lines', name: 'count' }], {
        title: `Bond lengths, ${pair}`,
        xaxis: { title: 'Length (Å)' },
        yaxis: { title: 'Pairs' },
      });
    } else {
      const h = bondAngles(s, rMax, bin, a, b);
      out.textContent = h.n
        ? `${h.n} angles at ${a ?? 'every atom'} between neighbours up to ${rMax} Å.`
        : `No angles: fewer than two neighbours within ${rMax} Å.`;
      MiniPlotly.newPlot($('ds-plot')!, [{ x: h.x, y: h.y, mode: 'lines', name: 'count' }], {
        title: `Bond angles at ${a ?? 'every atom'}`,
        xaxis: { title: 'Angle (degrees)' },
        yaxis: { title: 'Angles' },
      });
    }
  });

  // Local structure (D-163)
  let lastTypes: LocalStructure[] = [];
  $('cna-go')?.addEventListener('click', () => {
    const s = read();
    const out = $('cna-out');
    if (!s || !out) return;
    const { types, counts } = cnaAll(s);
    lastTypes = types;
    const kinds = (Object.keys(counts) as LocalStructure[]).filter((k) => counts[k] > 0);
    out.innerHTML = `<p class="m-0">${kinds.map((k) => `${k} ${counts[k]}`).join(', ')} of ${types.length} atoms.</p><div class="flex flex-wrap gap-1 mt-1">${kinds
      .map(
        (k) =>
          `<button type="button" class="v-btn text-[11px] py-0.5 px-2" data-cna-select="${k}">Select the ${k} atoms</button>`,
      )
      .join('')}</div>`;
  });
  $('cna-out')?.addEventListener('click', (e) => {
    const k = (e.target as HTMLElement).closest<HTMLElement>('[data-cna-select]')?.dataset.cnaSelect;
    if (!k) return;
    const idx = lastTypes.flatMap((t, i) => (t === k ? [i] : []));
    V.selectAtoms(V.poscarToAtomIndex(idx));
  });
  V.onChange(() => {
    lastTypes = [];
    const out = $('cna-out');
    if (out?.innerHTML) out.textContent = 'The structure changed: classify again.';
  });

  syncElements();
  V.onChange(syncElements);
  return { refresh: syncElements };
}
