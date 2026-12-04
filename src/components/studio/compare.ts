// "Compare with a reference structure" card of the Material Builder's Symmetry tab (D-156): open the structure
// before a change (the POSCAR of a relaxation) and see each atom's displacement as an arrow in the view and in a
// table, and step through the frames of an XDATCAR trajectory in the view (D-157). Loaded on the first visit to
// the Symmetry tab.
// @source S-186 (OVITO manual: displacement vectors), S-019 (VASP wiki: XDATCAR)
import { displacements, type DisplacementResult } from '../../lib/crystal/compare';
import { readStructure } from '../../lib/crystal/io';
import { parsePoscar, writePoscar } from '../../lib/crystal/poscar';
import type { Mat3, Structure, Vec3 } from '../../lib/crystal/types';
import { parseXdatcar, type XdatcarFrame } from '../../lib/vasp/xdatcar';

interface Vesta {
  getPOSCAR(): string;
  onChange(fn: () => void): void;
  addSceneOverlay(fn: (group: Group, three: Three) => void): void;
  drawnAtoms(): { i: number; cart: number[] }[];
  poscarToAtomIndex(idxs: number[]): number[];
  redraw(): void;
  toast(msg: string): void;
  log(msg: string, kind?: string): void;
  loadText(text: string, name: string, displayName?: string): void;
  setPositions(lattice: Mat3 | null, fracs: readonly Vec3[], notify?: boolean): boolean;
}
interface Obj {
  position: { set(x: number, y: number, z: number): void };
  scale: { set(x: number, y: number, z: number): void };
  quaternion: { setFromUnitVectors(a: unknown, b: unknown): void };
}
interface Group {
  add(o: unknown): void;
}
interface Three {
  Mesh: new (g: unknown, m: unknown) => Obj;
  CylinderGeometry: new (rt: number, rb: number, h: number, seg: number) => unknown;
  ConeGeometry: new (r: number, h: number, seg: number) => unknown;
  MeshPhongMaterial: new (p: object) => unknown;
  Vector3: new (x: number, y: number, z: number) => unknown;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const ARROW = 0xe11d48;

export function initCompare(): { refresh(): void } | null {
  const found = (window as unknown as { VESTA?: Vesta }).VESTA;
  if (!found || !$('cmp-card')) return null;
  const V: Vesta = found;
  let ref: { s: Structure; name: string } | null = null;
  let cache: { poscar: string; r: DisplacementResult | null; err: string } | null = null;

  /** The displacements of the structure now from the reference, in file (POSCAR) order. */
  function current(): { r: DisplacementResult | null; err: string } {
    if (!ref) return { r: null, err: '' };
    const poscar = V.getPOSCAR();
    if (cache?.poscar === poscar) return cache;
    let r: DisplacementResult | null = null;
    let err = '';
    try {
      r = displacements(ref.s, parsePoscar(poscar).structure);
    } catch (e) {
      err = e instanceof Error ? e.message : String(e);
    }
    cache = { poscar, r, err };
    return cache;
  }

  const scale = () => {
    const x = Number($<HTMLInputElement>('cmp-scale')?.value);
    return x > 0 && x <= 100 ? x : 5;
  };

  V.addSceneOverlay((group, T) => {
    if (!ref || !$<HTMLInputElement>('cmp-arrows')?.checked) return;
    const { r } = current();
    if (!r) return;
    // The view keeps its own atom order; the displacements are in file order.
    const n = r.rows.length;
    const toView = V.poscarToAtomIndex([...Array(n).keys()]);
    const fromView = new Map<number, number>();
    toView.forEach((v, p) => fromView.set(v, p));
    const k = scale();
    const mat = new T.MeshPhongMaterial({ color: ARROW, shininess: 60 });
    const shaft = new T.CylinderGeometry(1, 1, 1, 10);
    const cone = new T.ConeGeometry(1, 1, 14);
    const up = new T.Vector3(0, 1, 0);
    for (const a of V.drawnAtoms()) {
      const p = fromView.get(a.i);
      const row = p === undefined ? undefined : r.rows[p];
      if (!row) continue;
      const len = row.len * k;
      if (len < 0.05) continue;
      const u = row.d.map((x) => x / row.len) as [number, number, number];
      const head = Math.min(0.35, len * 0.4);
      const body = len - head;
      const dir = new T.Vector3(...u);
      const s = new T.Mesh(shaft, mat);
      s.position.set(
        a.cart[0]! + (u[0] * body) / 2,
        a.cart[1]! + (u[1] * body) / 2,
        a.cart[2]! + (u[2] * body) / 2,
      );
      s.scale.set(0.05, body, 0.05);
      s.quaternion.setFromUnitVectors(up, dir);
      group.add(s);
      const c = new T.Mesh(cone, mat);
      const m = body + head / 2;
      c.position.set(a.cart[0]! + u[0] * m, a.cart[1]! + u[1] * m, a.cart[2]! + u[2] * m);
      c.scale.set(0.14, head, 0.14);
      c.quaternion.setFromUnitVectors(up, dir);
      group.add(c);
    }
  });

  function show(): void {
    const out = $('cmp-out');
    const table = $('cmp-table');
    const clear = $<HTMLButtonElement>('cmp-clear');
    if (clear) clear.disabled = !ref;
    if (!out || !table) return;
    if (!ref) {
      out.textContent = '';
      table.innerHTML = '';
      return;
    }
    const { r, err } = current();
    if (!r) {
      out.textContent = `Reference ${ref.name}: ${err}`;
      table.innerHTML = '';
      return;
    }
    const f = (x: number) => x.toFixed(4);
    const cell =
      r.cellChange > 1e-4
        ? ` The cell changed too (largest change of a cell vector component ${f(r.cellChange)} Å); it is mapped onto this one first.`
        : '';
    out.textContent =
      `Displacements from ${ref.name}: largest ${f(r.maxLen)} Å, mean ${f(r.meanLen)} Å, ` +
      `root mean square ${f(r.rmsLen)} Å, over ${r.rows.length} atoms.${cell}`;
    const top = [...r.rows].sort((a, b) => b.len - a.len).slice(0, 12);
    table.innerHTML = `<div class="ed-sites" role="region" aria-label="Largest displacements" tabindex="0"><table class="ed-table"><thead><tr><th scope="col">Atom</th><th scope="col">dx (Å)</th><th scope="col">dy (Å)</th><th scope="col">dz (Å)</th><th scope="col">|d| (Å)</th></tr></thead><tbody>${top
      .map(
        (x) =>
          `<tr><td>${esc(x.el)} ${x.i + 1}</td><td>${f(x.d[0])}</td><td>${f(x.d[1])}</td><td>${f(x.d[2])}</td><td>${f(x.len)}</td></tr>`,
      )
      .join('')}</tbody></table></div>${
      r.rows.length > top.length
        ? `<p class="text-[10px] text-mut m-0">The ${top.length} largest of ${r.rows.length}; atoms are numbered in file order.</p>`
        : ''
    }`;
  }

  $<HTMLInputElement>('cmp-file')?.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      try {
        const s = readStructure(file.name, text).structure;
        ref = { s, name: file.name };
        cache = null;
        V.log(`Reference structure ${file.name} opened for displacements.`, 'accent');
      } catch (err) {
        V.toast(`${file.name} could not be read: ${err instanceof Error ? err.message : String(err)}`);
      }
      input.value = '';
      show();
      V.redraw();
    });
  });
  $('cmp-clear')?.addEventListener('click', () => {
    ref = null;
    cache = null;
    show();
    V.redraw();
  });
  for (const id of ['cmp-arrows', 'cmp-scale'])
    $(id)?.addEventListener('change', () => {
      if (ref) V.redraw();
    });
  // Trajectory (D-157)
  let frames: readonly XdatcarFrame[] = [];
  let trajName = '';
  let at = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const slider = $<HTMLInputElement>('traj-frame');
  const play = $<HTMLButtonElement>('traj-play');
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  function stop(): void {
    if (timer) clearTimeout(timer);
    timer = null;
    if (play) {
      play.textContent = 'Play';
      play.setAttribute('aria-pressed', 'false');
    }
  }
  function goTo(k: number, notify: boolean): boolean {
    const f = frames[k];
    if (!f) return false;
    const variable = frames.some((x) => x.structure.lattice !== frames[0]!.structure.lattice);
    if (!V.setPositions(variable ? f.structure.lattice : null, f.structure.frac, notify)) {
      stop();
      $('traj-out')!.textContent =
        `The structure in the view no longer has the ${f.structure.species.length} atoms of ${trajName}; open the file again.`;
      return false;
    }
    at = k;
    if (slider) slider.value = String(k + 1);
    const pos = $('traj-pos');
    if (pos) pos.textContent = `${k + 1} / ${frames.length}`;
    return true;
  }
  function tick(): void {
    const loop = $<HTMLInputElement>('traj-loop')?.checked;
    let next = at + 1;
    if (next >= frames.length) {
      if (!loop) {
        stop();
        V.redraw();
        goTo(at, true);
        return;
      }
      next = 0;
    }
    if (!goTo(next, false)) return;
    const fps = Math.min(30, Math.max(1, Number($<HTMLInputElement>('traj-fps')?.value) || 8));
    // With reduced motion the frames change at most twice a second.
    timer = setTimeout(tick, 1000 / (reduced() ? Math.min(fps, 2) : fps));
  }

  $<HTMLInputElement>('traj-file')?.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    stop();
    void file.text().then((text) => {
      input.value = '';
      try {
        const t = parseXdatcar(text);
        if (!t.frames.length) throw new Error('it has no frames ("Direct configuration=" lines).');
        frames = t.frames;
        trajName = file.name;
        const first = writePoscar(frames[0]!.structure, { comment: `${file.name}, frame 1` }).text;
        V.loadText(first, file.name, `${file.name} (trajectory)`);
        if (slider) {
          slider.max = String(frames.length);
          slider.disabled = false;
        }
        if (play) play.disabled = frames.length < 2;
        const ref = $<HTMLButtonElement>('traj-ref');
        if (ref) ref.disabled = false;
        goTo(0, true);
        const cell = frames.some((x) => x.structure.lattice !== frames[0]!.structure.lattice)
          ? ' The cell changes between frames.'
          : '';
        $('traj-out')!.textContent =
          `${file.name}: ${frames.length} frames of ${frames[0]!.structure.species.length} atoms.${cell}`;
      } catch (err) {
        V.toast(`${file.name} could not be read: ${err instanceof Error ? err.message : String(err)}`);
      }
    });
  });
  play?.addEventListener('click', () => {
    if (timer) {
      stop();
      goTo(at, true);
      return;
    }
    play.textContent = 'Pause';
    play.setAttribute('aria-pressed', 'true');
    tick();
  });
  slider?.addEventListener('input', () => {
    stop();
    goTo(Number(slider.value) - 1, false);
  });
  slider?.addEventListener('change', () => goTo(Number(slider.value) - 1, true));
  $('traj-ref')?.addEventListener('click', () => {
    const f = frames[0];
    if (!f) return;
    ref = { s: f.structure, name: `${trajName}, frame 1` };
    cache = null;
    show();
    V.redraw();
  });

  V.onChange(show);
  return { refresh: show };
}
