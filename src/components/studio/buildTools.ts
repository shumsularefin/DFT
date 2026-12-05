// The Material Builder's building and editing tools (D-176), for working the way a desktop crystal editor does: a
// right-click menu on the view, keyboard shortcuts (select all, copy, paste, duplicate, nudge), and a Build and
// transform card in the Atoms tab (add an atom bonded to the selected one, rotate, mirror, snap to a grid). Every
// change is one undo step. The tools act on the selected atoms only, as in P1, also with Linked on.
// @source S-021 (Cordero covalent radii: default bond length and the neighbour test), S-052 (ASE transcription)
import { covalentRadius } from '../../lib/chem/elements';
import { elementFromLabel } from '../../lib/crystal/elements';
import { cartToFrac, fracToCart } from '../../lib/crystal/lattice';
import {
  centroid,
  clashes,
  defaultBondLength,
  mirrorThrough,
  openDirection,
  placeBonded,
  rotateAbout,
  snapFrac,
  translate,
} from '../../lib/crystal/buildOps';
import type { Mat3, Vec3 } from '../../lib/crystal/types';
import { isTextEntry } from './shortcuts';

interface Atom {
  el: string;
  frac: number[];
  [k: string]: unknown;
}
interface Structure {
  lattice: number[][];
  atoms: Atom[];
  cifSG?: string | null;
}
interface Vesta {
  getStructure(): Structure | null;
  getSelection(): number[];
  selectAtoms(idx: number[]): void;
  edit(fn: (s: Structure) => void, note?: string): void;
  isLinked(): boolean;
  toast(msg: string): void;
  log(msg: string, kind?: string): void;
  openRightTab?(tab: string): void;
  viewport(): HTMLCanvasElement;
  pickAt(x: number, y: number): { atom: number | null; plane: number[] };
  cameraAxes(): { right: number[]; up: number[]; toViewer: number[] };
}

/** Two atoms closer than this are reported after an edit (Heuristic: well below any bond length). */
const CLASH_A = 0.5;
/** Nudge steps of the keyboard, Angstrom. */
const NUDGE = 0.1;
const NUDGE_BIG = 0.5;
/** Neighbours for the open-side direction: closer than this times the sum of covalent radii (Heuristic). */
const BONDED_FACTOR = 1.25;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const v3 = (a: readonly number[]): Vec3 => [a[0]!, a[1]!, a[2]!];
const wrap = (x: number) => {
  const y = x - Math.floor(x);
  return y >= 1 - 1e-12 ? 0 : y;
};
const lat = (s: Structure) => s.lattice as unknown as Mat3;
const toCart = (s: Structure, i: number) => fracToCart(v3(s.atoms[i]!.frac), lat(s));
const setCart = (s: Structure, i: number, c: Vec3) => {
  s.atoms[i]!.frac = [...cartToFrac(c, lat(s))].map(wrap);
};
const clone = (a: Atom): Atom => JSON.parse(JSON.stringify(a)) as Atom;

export interface BuildTools {
  /** Run a named action (also used by the menu and the shortcuts). */
  run(action: string): void;
}

export function initBuildTools(): BuildTools | null {
  const found = (window as unknown as { VESTA?: Vesta }).VESTA;
  if (!found || typeof found.pickAt !== 'function' || typeof found.edit !== 'function') return null;
  const V: Vesta = found;
  const view = V.viewport();
  view.setAttribute(
    'aria-label',
    `${view.getAttribute('aria-label') ?? 'Structure view.'} The Menu key or Shift+F10 opens the atom actions; Ctrl with the arrows moves the selected atoms.`,
  );
  /** Copied atoms, Cartesian, with the lattice they came from. */
  let clipboard: { atoms: Atom[]; cart: Vec3[]; lattice: number[][] } | null = null;

  const selection = (): number[] => {
    const s = V.getStructure();
    if (!s) return [];
    return V.getSelection().filter((i) => i >= 0 && i < s.atoms.length);
  };
  const need = (n = 1): number[] | null => {
    const sel = selection();
    if (sel.length < n) {
      V.toast(n === 1 ? 'Select an atom first (click it in the view).' : `Select at least ${n} atoms first.`);
      return null;
    }
    return sel;
  };

  /** Warn about new atoms that sit on top of others, through the periodic boundary. */
  function warnClashes(s: Structure, added: number[]) {
    const others = s.atoms.map((_, i) => i).filter((i) => !added.includes(i));
    const hits = clashes(
      added.map((i) => v3(s.atoms[i]!.frac)),
      others.map((i) => v3(s.atoms[i]!.frac)),
      lat(s),
      CLASH_A,
    );
    if (hits.length)
      V.log(
        `Heuristic: ${hits.length} new atom pair${hits.length > 1 ? 's are' : ' is'} closer than ${CLASH_A} Å (the closest ${hits
          .reduce((m, h) => Math.min(m, h.distance), Infinity)
          .toFixed(2)} Å). Move them apart or undo (Ctrl+Z).`,
        'warn',
      );
  }

  /** Copies of the given atoms, shifted by d (Cartesian), appended and selected. */
  function addCopies(src: Atom[], cart: Vec3[], d: Vec3, note: string) {
    let added: number[] = [];
    V.edit((s) => {
      const start = s.atoms.length;
      translate(cart, d).forEach((c, k) => {
        const a = clone(src[k]!);
        a.frac = [...cartToFrac(c, lat(s))].map(wrap);
        s.atoms.push(a);
      });
      s.cifSG = null;
      added = src.map((_, k) => start + k);
    }, note);
    V.selectAtoms(added);
    const s = V.getStructure();
    if (s) warnClashes(s, added);
  }

  /** A shift along the view's right that clears the selection's own width, so copies sit beside the originals. */
  function besideShift(cart: Vec3[]): Vec3 {
    const r = v3(V.cameraAxes().right);
    const proj = cart.map((c) => c[0] * r[0] + c[1] * r[1] + c[2] * r[2]);
    const width = Math.max(...proj) - Math.min(...proj);
    const k = width + 1.5;
    return [r[0] * k, r[1] * k, r[2] * k];
  }

  function duplicate() {
    const sel = need();
    const s = V.getStructure();
    if (!sel || !s) return;
    const cart = sel.map((i) => toCart(s, i));
    addCopies(
      sel.map((i) => s.atoms[i]!),
      cart,
      besideShift(cart),
      'Duplicate',
    );
    V.toast(`Duplicated ${sel.length} atom${sel.length > 1 ? 's' : ''} beside the originals`);
  }

  function copy() {
    const sel = need();
    const s = V.getStructure();
    if (!sel || !s) return;
    clipboard = {
      atoms: sel.map((i) => clone(s.atoms[i]!)),
      cart: sel.map((i) => toCart(s, i)),
      lattice: s.lattice.map((r) => [...r]),
    };
    V.toast(`Copied ${sel.length} atom${sel.length > 1 ? 's' : ''}`);
  }

  function paste() {
    const s = V.getStructure();
    if (!clipboard || !s) {
      V.toast('Nothing copied yet: select atoms and press Ctrl+C.');
      return;
    }
    const same = clipboard.lattice.every((r, i) =>
      r.every((x, j) => Math.abs(x - (s.lattice[i]?.[j] ?? NaN)) < 1e-6),
    );
    // Into the same cell, beside the originals; into another structure, centred in the view.
    let d: Vec3;
    if (same) d = besideShift(clipboard.cart);
    else {
      const rect = view.getBoundingClientRect();
      const mid = v3(V.pickAt(rect.left + rect.width / 2, rect.top + rect.height / 2).plane);
      const c = centroid(clipboard.cart);
      d = [mid[0] - c[0], mid[1] - c[1], mid[2] - c[2]];
    }
    addCopies(clipboard.atoms, clipboard.cart, d, 'Paste');
    V.toast(`Pasted ${clipboard.atoms.length} atom${clipboard.atoms.length > 1 ? 's' : ''}`);
  }

  function selectAll() {
    const s = V.getStructure();
    if (s) V.selectAtoms(s.atoms.map((_, i) => i));
  }

  function selectElement(el: string) {
    const s = V.getStructure();
    if (s) V.selectAtoms(s.atoms.flatMap((a, i) => (a.el === el ? [i] : [])));
  }

  function nudge(dir: Vec3, step: number) {
    const sel = need();
    if (!sel) return;
    V.edit(
      (s) =>
        sel.forEach((i) =>
          setCart(s, i, translate([toCart(s, i)], [dir[0] * step, dir[1] * step, dir[2] * step])[0]!),
        ),
      'Nudge',
    );
  }

  /** An axis from the card's menus: x, y, z, the view direction, or a lattice vector a, b, c. */
  function axisOf(key: string, s: Structure): Vec3 {
    if (key === 'view') return v3(V.cameraAxes().toViewer);
    if (key === 'a' || key === 'b' || key === 'c') return v3(s.lattice['abc'.indexOf(key)]!);
    return key === 'x' ? [1, 0, 0] : key === 'y' ? [0, 1, 0] : [0, 0, 1];
  }

  function rotate() {
    const sel = need();
    const s = V.getStructure();
    if (!sel || !s) return;
    const angle = Number($<HTMLInputElement>('bt-rot-angle')?.value);
    if (!Number.isFinite(angle) || angle === 0) {
      V.toast('Give an angle in degrees.');
      return;
    }
    const axis = axisOf($<HTMLSelectElement>('bt-rot-axis')?.value ?? 'z', s);
    V.edit((st) => {
      const cart = sel.map((i) => toCart(st, i));
      rotateAbout(cart, centroid(cart), axis, angle).forEach((c, k) => setCart(st, sel[k]!, c));
      st.cifSG = null;
    }, 'Rotate');
    V.toast(`Rotated ${sel.length} atom${sel.length > 1 ? 's' : ''} by ${angle}° about their centre`);
  }

  function mirror() {
    const sel = need();
    const s = V.getStructure();
    if (!sel || !s) return;
    const normal = axisOf($<HTMLSelectElement>('bt-mir-axis')?.value ?? 'z', s);
    V.edit((st) => {
      const cart = sel.map((i) => toCart(st, i));
      mirrorThrough(cart, centroid(cart), normal).forEach((c, k) => setCart(st, sel[k]!, c));
      st.cifSG = null;
    }, 'Mirror');
    V.toast(`Mirrored ${sel.length} atom${sel.length > 1 ? 's' : ''} through a plane through their centre`);
  }

  function snap() {
    const sel = need();
    if (!sel) return;
    const n = Number($<HTMLSelectElement>('bt-snap')?.value ?? 12);
    V.edit((s) => {
      sel.forEach((i) => {
        s.atoms[i]!.frac = [...snapFrac(v3(s.atoms[i]!.frac), n)];
      });
    }, 'Snap to grid');
    V.toast(`Snapped ${sel.length} atom${sel.length > 1 ? 's' : ''} to the 1/${n} grid`);
  }

  /** Neighbours of atom i (Cartesian, nearest periodic image) within BONDED_FACTOR times the covalent radii sum. */
  function neighbours(s: Structure, i: number): Vec3[] {
    const at = toCart(s, i);
    const ri = covalentRadius(s.atoms[i]!.el) ?? 1;
    const out: Vec3[] = [];
    s.atoms.forEach((a, j) => {
      if (j === i) return;
      const df = a.frac.map((x, k) => {
        const d = x - s.atoms[i]!.frac[k]!;
        return d - Math.round(d);
      });
      const c = fracToCart(v3(df), lat(s));
      const d = Math.hypot(c[0], c[1], c[2]);
      if (d > 1e-6 && d < BONDED_FACTOR * (ri + (covalentRadius(a.el) ?? 1)))
        out.push([at[0] + c[0], at[1] + c[1], at[2] + c[2]]);
    });
    return out;
  }

  function bondedElement(): string | null {
    const raw = $<HTMLInputElement>('bt-bond-el')?.value ?? '';
    const el = elementFromLabel(raw);
    if (!el || el.toLowerCase() !== raw.trim().toLowerCase()) {
      V.toast('Type an element symbol for the new atom (for example O).');
      $('bt-bond-el')?.focus();
      return null;
    }
    return el;
  }

  /** Fill the bond length from the covalent radii when the selection or the element changes. */
  function suggestLength() {
    const s = V.getStructure();
    const sel = selection();
    const lenInput = $<HTMLInputElement>('bt-bond-len');
    const raw = $<HTMLInputElement>('bt-bond-el')?.value ?? '';
    const el = elementFromLabel(raw);
    if (!s || sel.length !== 1 || !el || !lenInput || lenInput.dataset.user === '1') return;
    const d = defaultBondLength(s.atoms[sel[0]!]!.el, el);
    if (d !== null) lenInput.value = d.toFixed(2);
  }

  function addBonded() {
    const sel = need();
    const s = V.getStructure();
    if (!sel || !s) return;
    if (sel.length !== 1) {
      V.toast('Select one atom to bond the new atom to.');
      return;
    }
    const el = bondedElement();
    if (!el) return;
    const len = Number($<HTMLInputElement>('bt-bond-len')?.value);
    if (!(len > 0 && len < 10)) {
      V.toast('Give a bond length in Å, above 0 and below 10.');
      return;
    }
    const i = sel[0]!;
    const at = toCart(s, i);
    const dir = openDirection(at, neighbours(s, i), v3(V.cameraAxes().right));
    const p = placeBonded(at, dir, len);
    let added = -1;
    V.edit((st) => {
      const a = clone(st.atoms[i]!);
      for (const k of ['label', 'occ', 'adp', 'style']) delete a[k];
      a.el = el;
      a.frac = [...cartToFrac(p, lat(st))].map(wrap);
      if (Array.isArray(a.mag)) a.mag = [0, 0, 0];
      st.atoms.push(a);
      st.cifSG = null;
      added = st.atoms.length - 1;
    }, 'Add bonded atom');
    V.selectAtoms([added]);
    const after = V.getStructure();
    if (after) warnClashes(after, [added]);
    V.toast(`Added ${el} ${len.toFixed(2)} Å from ${s.atoms[i]!.el}${i + 1}, on its open side`);
  }

  /** "Add atom here": the point on the plane through the view centre, put into the Add atom fields. */
  function addHere(plane: number[]) {
    const s = V.getStructure();
    if (!s) return;
    const f = cartToFrac(v3(plane), lat(s)).map(wrap);
    (['add-fx', 'add-fy', 'add-fz'] as const).forEach((id, k) => {
      const inp = $<HTMLInputElement>(id);
      if (inp) inp.value = f[k]!.toFixed(4);
    });
    V.openRightTab?.('atoms');
    const el = $<HTMLInputElement>('add-el');
    el?.scrollIntoView({ block: 'center' });
    el?.focus();
    V.toast('Type the element and press Add (the point is on the plane through the view centre).');
  }

  function focusBonded() {
    V.openRightTab?.('atoms');
    const el = $<HTMLInputElement>('bt-bond-el');
    el?.scrollIntoView({ block: 'center' });
    el?.focus();
    suggestLength();
  }

  const actions: Record<string, () => void> = {
    duplicate,
    copy,
    paste,
    selectAll,
    rotate,
    mirror,
    snap,
    addBonded,
    focusBonded,
    delete: () => $('btn-delete-selected')?.click(),
    substitute: () => {
      V.openRightTab?.('atoms');
      $('edit-el-input')?.focus();
    },
    clear: () => V.selectAtoms([]),
  };
  const run = (a: string) => actions[a]?.();

  // ------------------------------------------------------------------ the card
  $('bt-rotate')?.addEventListener('click', rotate);
  $('bt-mirror')?.addEventListener('click', mirror);
  $('bt-snap-run')?.addEventListener('click', snap);
  $('bt-duplicate')?.addEventListener('click', duplicate);
  $('bt-bond-add')?.addEventListener('click', addBonded);
  $('bt-bond-el')?.addEventListener('input', suggestLength);
  $('bt-bond-el')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addBonded();
  });
  $('bt-bond-len')?.addEventListener('input', (e) => {
    (e.target as HTMLInputElement).dataset.user = '1';
  });
  $('bt-bond-auto')?.addEventListener('click', () => {
    const inp = $<HTMLInputElement>('bt-bond-len');
    if (inp) delete inp.dataset.user;
    suggestLength();
  });

  // ------------------------------------------------------------------ the right-click menu
  const menu = document.createElement('div');
  menu.className = 'ctx-menu hidden';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', 'Atom actions');
  (view.closest('.studio-root') ?? document.body).appendChild(menu);
  let lastFocus: HTMLElement | null = null;

  const item = (action: string, label: string, keys = '', disabled = false) =>
    `<button type="button" role="menuitem" class="ctx-item" data-ctx="${action}"${disabled ? ' disabled aria-disabled="true"' : ''}><span>${label}</span>${keys ? `<kbd>${keys}</kbd>` : ''}</button>`;
  const sep = '<div class="ctx-sep" role="separator"></div>';

  function closeMenu(refocus = true) {
    if (menu.classList.contains('hidden')) return;
    menu.classList.add('hidden');
    if (refocus) (lastFocus ?? view).focus();
  }

  function openMenu(x: number, y: number, atom: number | null, plane: number[]) {
    const s = V.getStructure();
    if (!s) return;
    lastFocus = document.activeElement as HTMLElement | null;
    let sel = selection();
    if (atom !== null && !sel.includes(atom)) {
      V.selectAtoms([atom]);
      sel = [atom];
    }
    const n = sel.length;
    const what = n === 1 ? `${s.atoms[sel[0]!]!.el}${sel[0]! + 1}` : `${n} atoms`;
    const parts: string[] = [];
    if (n > 0) {
      parts.push(`<div class="ctx-head">${what}</div>`);
      parts.push(item('substitute', 'Change element...'));
      if (n === 1) parts.push(item('focusBonded', 'Add bonded atom...'));
      parts.push(item('duplicate', 'Duplicate', 'Ctrl+D'), item('copy', 'Copy', 'Ctrl+C'));
      parts.push(item('delete', 'Delete (vacancy)', 'Del'));
      if (n === 1)
        parts.push(item(`selectEl:${s.atoms[sel[0]!]!.el}`, `Select every ${s.atoms[sel[0]!]!.el}`));
      parts.push(sep);
    }
    parts.push(item('addHere', 'Add atom here...'));
    parts.push(item('paste', 'Paste', 'Ctrl+V', !clipboard));
    parts.push(item('selectAll', 'Select all', 'Ctrl+A'));
    if (n > 0) parts.push(item('clear', 'Clear selection', 'Esc'));
    menu.innerHTML = parts.join('');
    menu.classList.remove('hidden');
    const r = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(4, Math.min(x, window.innerWidth - r.width - 4))}px`;
    menu.style.top = `${Math.max(4, Math.min(y, window.innerHeight - r.height - 4))}px`;
    menu.dataset.plane = JSON.stringify(plane);
    menu.querySelector<HTMLButtonElement>('[role="menuitem"]:not([disabled])')?.focus();
  }

  menu.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-ctx]');
    if (!b || b.disabled) return;
    const a = b.dataset.ctx!;
    const plane = JSON.parse(menu.dataset.plane ?? '[0,0,0]') as number[];
    // Actions that move focus into a form keep it there; the rest return it to the view.
    const keepFocus = a === 'addHere' || a === 'focusBonded' || a === 'substitute';
    closeMenu(!keepFocus);
    if (a === 'addHere') addHere(plane);
    else if (a.startsWith('selectEl:')) selectElement(a.slice(9));
    else run(a);
  });
  menu.addEventListener('keydown', (e) => {
    const its = [...menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])')];
    const i = its.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeMenu();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      its[(i + 1) % its.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      its[(i - 1 + its.length) % its.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      its[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      its.at(-1)?.focus();
    } else if (e.key === 'Tab') closeMenu(false);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!menu.contains(e.target as Node)) closeMenu(false);
  });
  window.addEventListener('blur', () => closeMenu(false));

  // A right-button drag turns or pans the view; only a click without movement opens the menu.
  let down: { x: number; y: number } | null = null;
  view.addEventListener('pointerdown', (e) => {
    if (e.button === 2) down = { x: e.clientX, y: e.clientY };
  });
  view.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) {
      down = null;
      return;
    }
    down = null;
    const hit = V.pickAt(e.clientX, e.clientY);
    openMenu(e.clientX, e.clientY, hit.atom, hit.plane);
  });
  // The keyboard way in: the Menu key or Shift+F10 on the focused view, for the selection.
  view.addEventListener('keydown', (e) => {
    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
      e.preventDefault();
      const r = view.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      openMenu(cx, cy, null, V.pickAt(cx, cy).plane);
    }
  });

  // ------------------------------------------------------------------ keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || isTextEntry(e.target as HTMLElement | null)) return;
    if (!view.closest('.studio-root') || document.querySelector('.studio-root [role="dialog"]:not(.hidden)'))
      return;
    const mod = e.ctrlKey || e.metaKey;
    if (!mod || e.altKey) return;
    const k = e.key.toLowerCase();
    const code = e.code;
    const hit = (letter: string) => k === letter || code === `Key${letter.toUpperCase()}`;
    // Ctrl+A, C, V and D only while focus is in the workspace, so the page's own text keys still work elsewhere.
    const inWorkspace = !!(
      document.activeElement && view.closest('.studio-root')?.contains(document.activeElement)
    );
    if (inWorkspace && !e.shiftKey && hit('a')) {
      e.preventDefault();
      selectAll();
    } else if (
      inWorkspace &&
      !e.shiftKey &&
      hit('c') &&
      selection().length &&
      !window.getSelection()?.toString()
    ) {
      e.preventDefault();
      copy();
    } else if (inWorkspace && !e.shiftKey && hit('v') && clipboard) {
      e.preventDefault();
      paste();
    } else if (inWorkspace && !e.shiftKey && hit('d')) {
      e.preventDefault();
      duplicate();
    } else if (document.activeElement === view && selection().length && e.key.startsWith('Arrow')) {
      // Ctrl+arrows move the selected atoms in the plane of the screen (Shift: bigger steps).
      e.preventDefault();
      const ax = V.cameraAxes();
      const dir = v3(
        e.key === 'ArrowLeft'
          ? ax.right.map((x) => -x)
          : e.key === 'ArrowRight'
            ? ax.right
            : e.key === 'ArrowUp'
              ? ax.up
              : ax.up.map((x) => -x),
      );
      nudge(dir, e.shiftKey ? NUDGE_BIG : NUDGE);
    }
  });

  return { run };
}
