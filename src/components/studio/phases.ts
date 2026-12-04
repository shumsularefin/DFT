// A second phase in the Material Builder (VESTA's phases, D-148): a second structure read in this browser, drawn
// above the first one in the 3D view where it would sit in an interface (strained in-plane to the first cell), and
// stacked into one cell on request. The strain it takes and the gap are reported. Loaded when a file is chosen.
// @source S-182 (stacking two cells for an interface, as ASE's build.stack), S-036 (lattice geometry)
import { readStructure } from '../../lib/crystal/io';
import { fracToCart } from '../../lib/crystal/lattice';
import { add, scale } from '../../lib/crystal/linalg';
import { parsePoscar, writePoscar } from '../../lib/crystal/poscar';
import { planeNormal, stackPhases, type StackResult } from '../../lib/crystal/stack';
import type { Mat3, Structure, Vec3 } from '../../lib/crystal/types';

interface Group {
  add(o: unknown): void;
}
interface Geometry {
  setFromPoints(p: unknown[]): Geometry;
}
interface Three {
  BufferGeometry: new () => Geometry;
  SphereGeometry: new (r: number, w: number, h: number) => unknown;
  Mesh: new (g: unknown, m: unknown) => { position: { set(x: number, y: number, z: number): void } };
  LineSegments: new (g: Geometry, m: unknown) => unknown;
  MeshPhongMaterial: new (p: object) => unknown;
  LineBasicMaterial: new (p: object) => unknown;
  Vector3: new (x: number, y: number, z: number) => unknown;
}
interface Vesta {
  getPOSCAR(): string;
  getStructure(): { name?: string } | null;
  onChange(fn: () => void): void;
  applyPOSCAR(text: string, note?: string): void;
  setMomentsByIndex(vals: number[]): boolean;
  hasMagnetism(): boolean;
  getElementInfo(el: string): { r: number; color: string };
  addSceneOverlay(fn: (group: Group, three: Three, lattice: Mat3) => void): void;
  redraw(): void;
  fit(): void;
  toast(msg: string): void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const pct = (x: number) => `${x >= 0 ? '+' : ''}${(100 * x).toFixed(2)}%`;
/** Rule of thumb for the in-plane strain beyond which the second phase is no longer itself (Heuristic). */
const STRAIN_WARN = 0.05;
const CELL_COLOUR = 0xa855f7;

export function initPhases(): { open(f: File): Promise<void> } | null {
  const found = (window as unknown as { VESTA?: Vesta }).VESTA;
  if (!found || !$('ph-card') || typeof found.addSceneOverlay !== 'function') return null;
  const V: Vesta = found;
  let second: { s: Structure; name: string } | null = null;
  let cache: { key: string; r: StackResult | null; err: string } = { key: '', r: null, err: '' };
  const info = $('ph-info')!;
  const controls = $('ph-controls')!;

  const opts = () => {
    const gap = Number($<HTMLInputElement>('ph-gap')?.value);
    const vac = Number($<HTMLInputElement>('ph-vac')?.value);
    return { gap, vacuum: $<HTMLInputElement>('ph-periodic')?.checked ? null : vac };
  };

  /** The stack of the current structure and the second phase (cached on the POSCAR and the options). */
  function current(): { r: StackResult | null; err: string } {
    if (!second) return { r: null, err: '' };
    const poscar = V.getPOSCAR();
    const o = opts();
    const key = `${poscar}|${o.gap}|${o.vacuum}`;
    if (cache.key === key) return cache;
    try {
      cache = { key, r: stackPhases(parsePoscar(poscar).structure, second.s, o), err: '' };
    } catch (e) {
      cache = { key, r: null, err: e instanceof Error ? e.message : String(e) };
    }
    return cache;
  }

  function report() {
    if (!second) return;
    const { r, err } = current();
    if (!r) {
      info.textContent = `${second.name}: ${err}`;
      return;
    }
    const m = r.match;
    const big = Math.max(Math.abs(m.strainA), Math.abs(m.strainB)) > STRAIN_WARN;
    info.innerHTML = '';
    const p = document.createElement('span');
    p.textContent = `${second.name}, ${second.s.species.length} atoms. Strain it takes in-plane: a ${pct(m.strainA)}, b ${pct(m.strainB)}, area ${pct(m.areaStrain)}${Math.abs(m.shearDeg) > 0.01 ? `, angle between a and b ${m.shearDeg > 0 ? '+' : ''}${m.shearDeg.toFixed(2)}°` : ''}. Thickness ${r.thickness1.toFixed(2)} Å below, ${r.thickness2.toFixed(2)} Å above; the stacked cell would have ${r.structure.species.length} atoms and c = ${Math.hypot(...r.structure.lattice[2]).toFixed(2)} Å.`;
    info.appendChild(p);
    if (big) {
      const w = document.createElement('span');
      w.className = 'block text-amber-600';
      w.innerHTML =
        '<span class="heur-badge">Heuristic</span> More than 5% strain changes the second phase itself. A larger in-plane supercell of one or both phases (Cell tab) usually matches better.';
      info.appendChild(w);
    }
  }

  // Draw the second phase where the stack would put it, over the first one, with the stacked cell's outline.
  V.addSceneOverlay((group, THREE) => {
    if (!second || !$<HTMLInputElement>('ph-show')?.checked) return;
    const { r } = current();
    if (!r) return;
    const L = r.structure.lattice;
    const n = planeNormal(L);
    const back = scale(n, r.firstLow);
    const sphere = new THREE.SphereGeometry(1, 16, 12);
    r.structure.frac.forEach((f, i) => {
      if (r.phase[i] !== 2) return;
      const el = r.structure.species[i]!;
      const e = V.getElementInfo(el);
      const x = add(fracToCart(f, L), back);
      const mesh = new THREE.Mesh(
        sphere,
        new THREE.MeshPhongMaterial({ color: e.color, transparent: true, opacity: 0.55 }),
      ) as {
        position: { set(x: number, y: number, z: number): void };
        scale?: { setScalar(s: number): void };
      };
      mesh.position.set(x[0], x[1], x[2]);
      mesh.scale?.setScalar(Math.max(0.25, e.r * 0.45));
      group.add(mesh);
    });
    // outline of the stacked cell, moved back to the first phase's frame
    const corner = (u: number, v: number, w: number): Vec3 => add(fracToCart([u, v, w], L), back);
    const pts: unknown[] = [];
    const edges: [number[], number[]][] = [];
    for (const a of [0, 1])
      for (const b of [0, 1]) {
        edges.push([
          [0, a, b],
          [1, a, b],
        ]);
        edges.push([
          [a, 0, b],
          [a, 1, b],
        ]);
        edges.push([
          [a, b, 0],
          [a, b, 1],
        ]);
      }
    for (const [p, q] of edges) {
      const x = corner(p[0]!, p[1]!, p[2]!);
      const y = corner(q[0]!, q[1]!, q[2]!);
      pts.push(new THREE.Vector3(x[0], x[1], x[2]), new THREE.Vector3(y[0], y[1], y[2]));
    }
    group.add(
      new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: CELL_COLOUR }),
      ),
    );
  });

  async function open(f: File) {
    try {
      const text = await f.text();
      const r = readStructure(f.name, text);
      const s = r.structure;
      if (r.format === 'xyz' && !/Lattice=/.test(text))
        throw new Error('an XYZ file without a cell is a molecule. Open a POSCAR, CIF or VESTA file.');
      second = { s, name: f.name };
      cache.key = '';
      controls.hidden = false;
      report();
      V.redraw();
      r.warnings.forEach((w) => V.toast(w));
    } catch (e) {
      second = null;
      controls.hidden = true;
      info.textContent = `Could not read ${f.name}: ${e instanceof Error ? e.message : String(e)}`;
      V.redraw();
    }
  }

  for (const id of ['ph-gap', 'ph-vac', 'ph-periodic'])
    $(id)?.addEventListener('change', () => {
      report();
      V.redraw();
    });
  $('ph-show')?.addEventListener('change', () => V.redraw());
  $('ph-clear')?.addEventListener('click', () => {
    second = null;
    controls.hidden = true;
    info.textContent = '';
    V.redraw();
  });
  $('ph-stack')?.addEventListener('click', () => {
    const { r, err } = current();
    if (!r || !second) {
      V.toast(err || 'Open a second structure first.');
      return;
    }
    const o = opts();
    const magnetic = V.hasMagnetism();
    const name = second.name;
    const text = writePoscar({
      ...r.structure,
      comment: `${V.getStructure()?.name ?? 'first'} / ${name}`,
    }).text;
    second = null;
    controls.hidden = true;
    V.applyPOSCAR(
      text,
      `Stacked ${name} on top: gap ${o.gap} Å, ${o.vacuum === null ? 'periodic' : `vacuum ${o.vacuum} Å`}, strain a ${pct(r.match.strainA)}, b ${pct(r.match.strainB)}`,
    );
    if (magnetic) V.setMomentsByIndex(new Array<number>(r.structure.species.length).fill(0));
    V.fit();
    info.textContent = `Stacked: ${r.structure.species.length} atoms in one cell.${magnetic ? ' The magnetic moments were cleared; set them again in the Magnetic tab.' : ''} Ctrl+Z brings the single phase back.`;
  });
  V.onChange(() => {
    if (second) report();
  });
  return { open };
}
