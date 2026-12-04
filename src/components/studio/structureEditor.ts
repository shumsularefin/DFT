// The Material Builder's structure parameters table (VESTA's Edit Data, D-145): the cell as a, b, c, alpha, beta,
// gamma, and the sites as rows with a label, element, fractional x, y, z, occupancy, multiplicity and the list of
// equivalent positions. With Linked on, a row is a whole symmetry site: changing its position moves every
// equivalent atom with it (symmetricShift), and its element, label or occupancy changes on all of them. With P1 a
// row is one atom. Every change is one undo step. Loaded on the first visit to the Atoms tab.
// @source S-032 and S-105 (sites, multiplicity, equivalent positions; siteOrbits.ts), S-181 (CIF core: site
// labels and occupancy), S-019 (VASP wiki, POSCAR: one fully present atom per line, no occupancy)
import {
  coordinateValue,
  elementSymbol,
  labelValue,
  occupancyValue,
  partialSites,
  siteRows,
  validParameters,
  withParameters,
  type SiteRow,
} from '../../lib/crystal/editData';
import { latticeParameters } from '../../lib/crystal/lattice';
import type { Mat3, Vec3 } from '../../lib/crystal/types';

interface Atom {
  el: string;
  frac: number[];
  label?: string;
  occ?: number;
}
interface Structure {
  lattice: number[][];
  atoms: Atom[];
}
interface Vesta {
  getStructure(): Structure | null;
  getSelection(): number[];
  onSelect(fn: (sel: number[]) => void): void;
  onChange(fn: () => void): void;
  selectAtoms(idx: number[]): void;
  edit(fn: (s: Structure) => void, note?: string): void;
  isLinked(): boolean;
  siteGroups(): { orbit: number[]; nOps: number; labels: string[] } | null;
  toast(msg: string): void;
}
interface Bridge {
  symmetricShift(
    lattice: Mat3,
    frac: Vec3[],
    labels: string[],
    rep: number,
    members: number[],
    d: Vec3,
  ): Vec3[];
}

const MAX_ROWS = 300;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const f5 = (x: number) => x.toFixed(5);
const wrap = (x: number) => {
  const y = x - Math.floor(x);
  return y > 1 - 1e-9 ? 0 : y;
};
type Field = 'label' | 'el' | 'x' | 'y' | 'z' | 'occ';

export function initStructureEditor(): { render(): void } | null {
  const found = (window as unknown as { VESTA?: Vesta }).VESTA;
  const card = $('ed-card');
  const host = $('ed-sites');
  if (!found || !card || !host || typeof found.edit !== 'function') return null;
  const V: Vesta = found;
  const SB = () => (window as unknown as { SiteBridge?: Bridge }).SiteBridge ?? null;
  const open = new Set<number>();
  let rows: SiteRow[] = [];
  let dirty = true;

  const visible = () => card.offsetParent !== null;
  const groups = () => (V.isLinked() ? V.siteGroups() : null);

  function fillCell(s: Structure) {
    const p = latticeParameters(s.lattice as unknown as Mat3);
    const set = (id: string, v: number, d: number) => {
      const el = $<HTMLInputElement>(id);
      if (el && document.activeElement !== el) el.value = v.toFixed(d);
    };
    set('ed-a', p.a, 5);
    set('ed-b', p.b, 5);
    set('ed-c', p.c, 5);
    set('ed-alpha', p.alpha, 3);
    set('ed-beta', p.beta, 3);
    set('ed-gamma', p.gamma, 3);
  }

  function markPicked() {
    const sel = new Set(V.getSelection());
    host!.querySelectorAll<HTMLTableRowElement>('tr[data-rep]').forEach((tr) => {
      const r = rows.find((x) => x.rep === Number(tr.dataset.rep));
      tr.classList.toggle('ed-picked', !!r && r.members.some((i) => sel.has(i)));
    });
  }

  function render() {
    const s = V.getStructure();
    if (!s) return;
    if (!visible()) {
      dirty = true;
      return;
    }
    dirty = false;
    // keep the field being typed in focused across the redraw
    const act = document.activeElement as HTMLElement | null;
    const keep = act && host!.contains(act) ? { rep: act.dataset.rep, f: act.dataset.f } : null;
    fillCell(s);
    const g = groups();
    rows = siteRows(s.atoms, g ? g.orbit : null);
    const mode = $('ed-mode');
    if (mode)
      mode.textContent = g
        ? `Linked: ${rows.length} site${rows.length === 1 ? '' : 's'}, ${g.nOps} operations`
        : `P1: ${rows.length} atom${rows.length === 1 ? '' : 's'}`;
    const q = ($<HTMLInputElement>('ed-filter')?.value ?? '').trim().toLowerCase();
    const shown = rows.filter((r) => !q || r.el.toLowerCase() === q || r.label.toLowerCase().includes(q));
    const inp = (r: SiteRow, f: Field, v: string, aria: string, w = '') =>
      `<input class="v-input font-mono-code${w}" data-rep="${r.rep}" data-f="${f}" value="${esc(v)}" aria-label="${esc(aria)}" spellcheck="false" autocomplete="off" />`;
    const body = shown
      .slice(0, MAX_ROWS)
      .map((r) => {
        const n = r.members.length;
        const main = `<tr data-rep="${r.rep}">
          <td><button type="button" class="ed-mult" data-pick="${r.rep}" aria-label="${r.rep + 1}: select ${esc(r.label)} in the view">${r.rep + 1}</button></td>
          <td>${inp(r, 'label', r.label, `Label of site ${r.label}`)}</td>
          <td>${inp(r, 'el', r.el, `Element of site ${r.label}`)}</td>
          <td>${inp(r, 'x', f5(r.frac[0]), `x of site ${r.label}`)}</td>
          <td>${inp(r, 'y', f5(r.frac[1]), `y of site ${r.label}`)}</td>
          <td>${inp(r, 'z', f5(r.frac[2]), `z of site ${r.label}`)}</td>
          <td>${inp(r, 'occ', String(Number(r.occ.toFixed(4))), `Occupancy of site ${r.label}`)}</td>
          <td>${
            n > 1
              ? `<button type="button" class="ed-mult" data-eq="${r.rep}" aria-expanded="${open.has(r.rep)}" aria-label="${n} equivalent positions of ${esc(r.label)}: show or hide">${n}</button>`
              : '1'
          }</td></tr>`;
        if (!open.has(r.rep) || n < 2) return main;
        const list = r.members
          .map((i) => {
            const fr = s.atoms[i]!.frac;
            return `#${String(i + 1).padEnd(5)} ${fr.map((x) => f5(x).padStart(9)).join('')}`;
          })
          .join('\n');
        return `${main}<tr class="ed-eq"><td></td><td colspan="7" class="font-mono-code">${esc(list)}</td></tr>`;
      })
      .join('');
    host!.innerHTML = `<table class="ed-table"><thead><tr>
        <th scope="col" title="Atom number">#</th><th scope="col">Label</th><th scope="col">El</th>
        <th scope="col">x</th><th scope="col">y</th><th scope="col">z</th>
        <th scope="col" title="Occupancy (1 = always there)">Occ</th>
        <th scope="col" title="Multiplicity: equivalent atoms in this cell">Mult</th>
      </tr></thead><tbody>${body}</tbody></table>${
        shown.length > MAX_ROWS
          ? `<p class="text-[10px] text-mut px-1 m-0">Showing ${MAX_ROWS} of ${shown.length} rows. Filter by element or label to see the rest.</p>`
          : ''
      }`;
    const note = $('ed-occ-note');
    const part = partialSites(rows);
    if (note) {
      note.classList.toggle('hidden', part.length === 0);
      note.textContent = part.length
        ? `${part.length} site${part.length === 1 ? ' is' : 's are'} partly occupied (${part
            .slice(0, 4)
            .map((r) => r.label)
            .join(
              ', ',
            )}${part.length > 4 ? ', ...' : ''}). The CIF export keeps the occupancy; a POSCAR cannot: VASP counts every atom as fully there. For a calculation, make a supercell (Cell tab) and place whole atoms (Design: dope).`
        : '';
    }
    markPicked();
    if (keep) {
      const back = host!.querySelector<HTMLInputElement>(`[data-rep="${keep.rep}"][data-f="${keep.f}"]`);
      back?.focus();
    }
  }

  function commit(input: HTMLInputElement) {
    const rep = Number(input.dataset.rep);
    const f = input.dataset.f as Field;
    const r = rows.find((x) => x.rep === rep);
    const s = V.getStructure();
    if (!r || !s) return;
    const bad = (msg: string) => {
      input.setAttribute('aria-invalid', 'true');
      V.toast(msg);
    };
    input.removeAttribute('aria-invalid');
    const members = r.members;
    if (f === 'label') {
      const v = labelValue(input.value);
      if (!v) return bad("A label starts with a letter and uses letters, digits and _ ( ) ' + - (up to 16).");
      if (v === r.label) return;
      V.edit((st) => members.forEach((i) => (st.atoms[i]!.label = v)), `Site ${r.label} renamed ${v}`);
    } else if (f === 'el') {
      const v = elementSymbol(input.value);
      if (!v) return bad(`"${input.value.trim()}" is not an element symbol.`);
      if (v === r.el) return;
      V.edit(
        (st) => {
          members.forEach((i) => {
            const a = st.atoms[i]!;
            a.el = v;
            delete a.label;
          });
        },
        `Site ${r.label}: ${r.el} changed to ${v} on ${members.length} atom${members.length === 1 ? '' : 's'}`,
      );
    } else if (f === 'occ') {
      const v = occupancyValue(input.value);
      if (v === null) return bad('Occupancy is a number above 0 and at most 1.');
      if (Math.abs(v - r.occ) < 1e-9) return;
      V.edit((st) => {
        members.forEach((i) => {
          const a = st.atoms[i]!;
          if (v < 1) a.occ = v;
          else delete a.occ;
        });
      }, `Site ${r.label}: occupancy ${v}`);
    } else {
      const v = coordinateValue(input.value);
      if (v === null) return bad('A coordinate is a number such as 0.25 or a fraction such as 1/3.');
      const k = f === 'x' ? 0 : f === 'y' ? 1 : 2;
      const old = s.atoms[rep]!.frac[k]!;
      if (Math.abs(v - old) < 1e-9) return;
      const d = [0, 1, 2].map((j) => (j === k ? v - old : 0)) as unknown as Vec3;
      const g = groups();
      const b = SB();
      let moved: Vec3[];
      if (g && b && members.length > 1) {
        moved = b.symmetricShift(
          s.lattice as unknown as Mat3,
          s.atoms.map((a) => a.frac as unknown as Vec3),
          g.labels,
          rep,
          members,
          d,
        );
      } else {
        moved = members.map((i) => {
          const fr = s.atoms[i]!.frac;
          return [fr[0]! + d[0], fr[1]! + d[1], fr[2]! + d[2]] as Vec3;
        });
      }
      V.edit(
        (st) => {
          members.forEach((i, n) => {
            st.atoms[i]!.frac = moved[n]!.map(wrap);
          });
        },
        `Site ${r.label}: ${f} = ${f5(wrap(v))}${members.length > 1 ? `, ${members.length} equivalent atoms moved with it` : ''}`,
      );
    }
  }

  host.addEventListener('change', (e) => {
    const t = e.target as HTMLElement;
    if (t instanceof HTMLInputElement && t.dataset.f) commit(t);
  });
  host.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (e.key === 'Escape' && t instanceof HTMLInputElement && t.dataset.f) {
      // put the shown value back and leave the field
      dirty = true;
      t.blur();
      render();
    }
  });
  host.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.dataset.eq) {
      const rep = Number(b.dataset.eq);
      if (open.has(rep)) open.delete(rep);
      else open.add(rep);
      render();
      host.querySelector<HTMLButtonElement>(`[data-eq="${rep}"]`)?.focus();
    } else if (b.dataset.pick) {
      const r = rows.find((x) => x.rep === Number(b.dataset.pick));
      if (r) V.selectAtoms(r.members);
    }
  });

  $('ed-cell-apply')?.addEventListener('click', () => {
    const s = V.getStructure();
    if (!s) return;
    const num = (id: string) => Number($<HTMLInputElement>(id)?.value);
    const p = {
      a: num('ed-a'),
      b: num('ed-b'),
      c: num('ed-c'),
      alpha: num('ed-alpha'),
      beta: num('ed-beta'),
      gamma: num('ed-gamma'),
    };
    if (!validParameters(p)) {
      V.toast(
        'These six numbers do not make a cell: lengths above 0, angles between 0 and 180 with a volume.',
      );
      return;
    }
    const L = s.lattice as unknown as Mat3;
    const q = latticeParameters(L);
    const keys = ['a', 'b', 'c', 'alpha', 'beta', 'gamma'] as const;
    if (keys.every((k) => Math.abs(p[k] - q[k]) < 5e-6)) return;
    const next = withParameters(L, p, 1e-3);
    V.edit(
      (st) => {
        st.lattice = next.map((row) => [...row]);
      },
      `Cell set to a ${p.a.toFixed(4)}, b ${p.b.toFixed(4)}, c ${p.c.toFixed(4)} Å, α ${p.alpha.toFixed(2)}, β ${p.beta.toFixed(2)}, γ ${p.gamma.toFixed(2)}°; atoms kept their fractional positions`,
    );
  });
  $('ed-filter')?.addEventListener('input', () => render());

  V.onChange(render);
  V.onSelect(() => markPicked());
  // Linked or P1 changes what a row is
  for (const id of ['btn-sym-linked', 'btn-sym-p1'])
    $(id)?.addEventListener('click', () => setTimeout(render, 0));
  document.querySelector('[data-right-tab="atoms"]')?.addEventListener('click', () => {
    if (dirty) setTimeout(render, 0);
  });
  setTimeout(render, 0);
  return { render };
}
