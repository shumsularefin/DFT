// The Material Builder's Volume tab (D-144): opens CHGCAR, CHG, PARCHG, AECCAR, ELFCAR and LOCPOT files in this
// browser and shows them as VESTA does: isosurfaces in the 3D view (both signs for a spin density), a slice through
// a lattice plane (in the view and as a map), a line profile, the planar average, and integrals over the cell and
// over spheres around selected atoms. The numbers use the file's full grid; only the drawn surface may use a
// coarser grid, and the tab says so.
// @source S-019 (VASP wiki: CHGCAR, LOCPOT, ELFCAR), S-042 (rho * V_cell; AECCAR0 core and AECCAR2 valence),
// S-043 (VESTA: isosurfaces and sections of volumetric data), S-034 (planar averages, checked against pymatgen)
import { findPeaks } from '../../lib/crystal/fourier';
import { fracToCart } from '../../lib/crystal/lattice';
import type { Mat3, Vec3 } from '../../lib/crystal/types';
import { baderPartition, voronoiPartition } from '../../lib/physics/partition';
import { planarAverage } from '../../lib/physics/volumetric';
import {
  cellIntegral,
  cellIsosurface,
  combineGrids,
  valuesAtPoints,
  latticeSlice,
  lineProfile,
  resample,
  sliceAxes,
  sphereIntegral,
  stats,
  type CellMesh,
  type Grid3,
  type Slice,
} from '../../lib/physics/volumeTools';
import {
  kindFromName,
  poscarHeader,
  readVolumetric,
  type VolumetricField,
  type VolumetricFile,
  type VolumetricKind,
} from '../../lib/vasp/volumetricFile';
import { writeCube, writeVaspVolumetric } from '../../lib/vasp/volumetricWrite';
import { MiniPlotly } from './miniPlot';

interface Vesta {
  getStructure(): { lattice: number[][]; atoms: { el: string; frac: number[] }[] } | null;
  getSelection(): number[];
  setAtomValues?(name: string, unit: string, values: number[]): boolean;
  onSelect(fn: (sel: number[]) => void): void;
  onChange(fn: () => void): void;
  loadText(text: string, name: string, displayName?: string): void;
  addSceneOverlay(fn: (group: Group, three: Three, lattice: Mat3) => void): void;
  redraw(): void;
  toast(msg: string): void;
  log(msg: string, kind?: string): void;
}
interface Geometry {
  setAttribute(name: string, attr: unknown): void;
  setIndex(attr: unknown): void;
  computeVertexNormals(): void;
  setFromPoints(p: unknown[]): Geometry;
}
interface Group {
  add(o: unknown): void;
}
interface Three {
  BufferGeometry: new () => Geometry;
  Float32BufferAttribute: new (a: ArrayLike<number>, n: number) => unknown;
  Uint32BufferAttribute: new (a: ArrayLike<number>, n: number) => unknown;
  Mesh: new (g: Geometry, m: unknown) => unknown;
  SphereGeometry: new (r: number, w: number, h: number) => Geometry;
  Line: new (g: Geometry, m: unknown) => unknown;
  MeshPhongMaterial: new (p: object) => unknown;
  MeshBasicMaterial: new (p: object) => unknown;
  LineBasicMaterial: new (p: object) => unknown;
  Vector3: new (x: number, y: number, z: number) => unknown;
  DoubleSide: number;
  [k: string]: unknown;
}
/** The drawn surface uses at most this many points along each axis (the numbers use the full grid). */
const DRAW_MAX = 72;
const SLICE_DRAW_MAX = 160;
const POS = 0xf5b800;
const NEG = 0x22b8cf;

interface Loaded {
  file: VolumetricFile;
  name: string;
  lattice: Mat3;
  field: number;
  display: { values: Float32Array; grid: Grid3 };
  st: { min: number; max: number; mean: number };
}
interface View {
  loaded: Loaded | null;
  iso: boolean;
  level: number;
  opacity: number;
  meshes: { mesh: CellMesh; color: number; tint?: Float32Array }[];
  /** A second file whose values colour the surfaces (D-159). */
  tint: { field: VolumetricField; grid: Grid3; name: string; range: [number, number] | null } | null;
  slice: Slice | null;
  sliceAxis: 0 | 1 | 2;
  slicePos: number;
  sliceOn: boolean;
  line: [Vec3, Vec3] | null;
  /** Positions found by the peak search (D-152), fractional. */
  peaks: Vec3[];
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fmt = (x: number) =>
  Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-3 && x !== 0) ? x.toExponential(3) : x.toFixed(4);
/** A field's name inside a sentence: without its note in brackets, lower case except ELF. */
const inText = (label: string) => {
  const n = label.split(' (')[0]!;
  return n.startsWith('ELF') ? n : n.toLowerCase();
};
const sameLattice = (a: Mat3, b: number[][]) =>
  a.every((row, i) => row.every((x, j) => Math.abs(x - (b[i]?.[j] ?? NaN)) < 1e-6));

/** Level from the slider (0 to 1000): a share of the largest |value| (squared, so small levels are reachable) for
 * densities and ELF, and a point between the smallest and largest value for a potential. */
function levelFromSlider(l: Loaded, r: number): number {
  const t = r / 1000;
  if (l.file.kind === 'potential') return l.st.min + (l.st.max - l.st.min) * t;
  const m = Math.max(Math.abs(l.st.min), Math.abs(l.st.max));
  return m * t * t;
}
function sliderFromLevel(l: Loaded, level: number): number {
  if (l.file.kind === 'potential')
    return Math.round((1000 * (level - l.st.min)) / (l.st.max - l.st.min || 1));
  const m = Math.max(Math.abs(l.st.min), Math.abs(l.st.max)) || 1;
  return Math.round(1000 * Math.sqrt(Math.min(1, Math.abs(level) / m)));
}

/** A colour for t in [0, 1]: dark blue to yellow (sequential), or blue, white, red around 0 (signed). */
function colour(t: number, signed: boolean): [number, number, number] {
  const c = Math.max(0, Math.min(1, t));
  const stops: [number, number, number][] = signed
    ? [
        [33, 102, 172],
        [247, 247, 247],
        [178, 24, 43],
      ]
    : [
        [68, 1, 84],
        [59, 82, 139],
        [33, 145, 140],
        [94, 201, 98],
        [253, 231, 37],
      ];
  const x = c * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  const a = stops[i]!;
  const b = stops[i + 1]!;
  return [0, 1, 2].map((k) => Math.round(a[k]! + (b[k]! - a[k]!) * f)) as [number, number, number];
}
function scaleOf(s: Slice, signed: boolean): (v: number) => number {
  if (signed) {
    const m = Math.max(Math.abs(s.min), Math.abs(s.max)) || 1;
    return (v) => 0.5 + v / (2 * m);
  }
  const span = s.max - s.min || 1;
  return (v) => (v - s.min) / span;
}

/** Set up the tab; boot.ts loads this module on first use and routes files to `open`. */
export function initVolume(): {
  open(f: File): Promise<void>;
  show(file: VolumetricFile, name: string, about: string): void;
} | null {
  const found = (window as unknown as { VESTA?: Vesta }).VESTA;
  if (!found || !$('right-tab-volume')) return null;
  const V: Vesta = found;
  const view: View = {
    loaded: null,
    iso: true,
    level: 0,
    opacity: 0.6,
    meshes: [],
    slice: null,
    sliceAxis: 2,
    slicePos: 0.5,
    sliceOn: false,
    line: null,
    peaks: [],
    tint: null,
  };
  const controls = [
    'vol-field',
    'vol-iso-on',
    'vol-level-range',
    'vol-level',
    'vol-opacity',
    'vol-slice-on',
    'vol-slice-axis',
    'vol-slice-pos',
    'vol-line-go',
    'vol-line-atoms',
    'vol-avg-go',
    'vol-avg-axis',
    'vol-r',
    'vol-int-go',
    'vol-peaks-go',
    'vol-peaks-n',
    'vol-file2',
    'vol-op',
    'vol-part-method',
    'vol-part-go',
    'vol-tint-file',
    'vol-save-fmt',
    'vol-save-go',
  ];
  const field = () => view.loaded!.file.fields[view.loaded!.field]!;
  const fits = () => {
    const s = V.getStructure();
    return !!(view.loaded && s && sameLattice(view.loaded.lattice, s.lattice));
  };
  const unit = () => (field().unit ? ` ${field().unit}` : '');

  // ---- the 3D view: surfaces, the slice plane and the profile line, drawn on every scene rebuild
  V.addSceneOverlay((group, T) => {
    if (!view.loaded || !fits()) return;
    if (view.iso)
      for (const { mesh, color, tint } of view.meshes) {
        if (!mesh.triangles) continue;
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(mesh.positions, 3));
        if (tint) g.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
        g.setIndex(new T.Uint32BufferAttribute(mesh.indices, 1));
        g.computeVertexNormals();
        const m = new T.MeshPhongMaterial({
          color: tint ? 0xffffff : color,
          vertexColors: !!tint,
          transparent: view.opacity < 1,
          opacity: view.opacity,
          side: T.DoubleSide,
          depthWrite: view.opacity >= 1,
          shininess: 40,
        });
        group.add(new T.Mesh(g, m));
      }
    if (view.sliceOn && view.slice) group.add(slicePlane(T, view.slice, view.loaded.lattice, field().signed));
    // peaks found by the peak search (D-152): small rings at their positions
    for (const p of view.peaks) {
      const m = new T.Mesh(
        new T.SphereGeometry(0.18, 10, 8),
        new T.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true }),
      ) as { position: { set(x: number, y: number, z: number): void } };
      const c = fracToCart(p, view.loaded.lattice);
      m.position.set(c[0], c[1], c[2]);
      group.add(m);
    }
    if (view.line) {
      const L = view.loaded.lattice;
      const pts = view.line.map((f) => new T.Vector3(...fracToCart(f, L)));
      group.add(
        new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0xdc2626 })),
      );
    }
  });

  function slicePlane(T: Three, s: Slice, L: Mat3, signed: boolean): unknown {
    const stepU = Math.max(1, Math.ceil(s.nu / SLICE_DRAW_MAX));
    const stepV = Math.max(1, Math.ceil(s.nv / SLICE_DRAW_MAX));
    const cu = Math.ceil(s.nu / stepU);
    const cv = Math.ceil(s.nv / stepV);
    const [o, pu, , pv] = s.corners;
    const du = [0, 1, 2].map((k) => pu[k]! - o[k]!);
    const dv = [0, 1, 2].map((k) => pv[k]! - o[k]!);
    const sc = scaleOf(s, signed);
    const pos: number[] = [];
    const col: number[] = [];
    for (let j = 0; j <= cv; j++)
      for (let i = 0; i <= cu; i++) {
        const fu = Math.min(1, (i * stepU) / s.nu);
        const fv = Math.min(1, (j * stepV) / s.nv);
        pos.push(
          ...fracToCart([0, 1, 2].map((k) => o[k]! + fu * du[k]! + fv * dv[k]!) as unknown as Vec3, L),
        );
        const v = s.data[((i * stepU) % s.nu) + s.nu * ((j * stepV) % s.nv)]!;
        const rgb = colour(sc(v), signed);
        col.push(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
      }
    const idx: number[] = [];
    for (let j = 0; j < cv; j++)
      for (let i = 0; i < cu; i++) {
        const a = i + (cu + 1) * j;
        idx.push(a, a + 1, a + cu + 2, a, a + cu + 2, a + cu + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(new T.Uint32BufferAttribute(idx, 1));
    return new T.Mesh(
      g,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: 0.9 }),
    );
  }

  // ---- isosurfaces
  function buildSurfaces() {
    const l = view.loaded;
    view.meshes = [];
    if (!l) return;
    const f = field();
    const { values, grid } = l.display;
    const lv = view.level;
    const t0 = performance.now();
    view.meshes.push({
      mesh: cellIsosurface(values, grid, l.lattice, f.signed ? Math.abs(lv) : lv, true),
      color: POS,
    });
    if (f.signed)
      view.meshes.push({ mesh: cellIsosurface(values, grid, l.lattice, -Math.abs(lv), false), color: NEG });
    const tris = view.meshes.reduce((n, m) => n + m.mesh.triangles, 0);
    paint();
    const reduced = grid.some((n, k) => n !== l.file.grid[k]);
    const note = $('vol-iso-note');
    if (note)
      note.textContent =
        (f.signed
          ? `Yellow: ${field().label.split(' (')[0]} above +${fmt(Math.abs(lv))}${unit()}; blue: below -${fmt(Math.abs(lv))}${unit()}. `
          : `Surface where the ${inText(f.label)} equals ${fmt(lv)}${unit()}. `) +
        `${tris.toLocaleString()} triangles` +
        (reduced
          ? `, drawn on a ${grid.join(' × ')} grid for speed (the numbers below use the full grid).`
          : '.') +
        (performance.now() - t0 > 1500 ? ' A lower opacity or a higher level draws faster.' : '');
  }

  // ---- colouring the surfaces by a second file (D-159)
  function paint() {
    const t = view.tint;
    const l = view.loaded;
    const out = $('vol-tint-out');
    if (!t || !l) {
      if (out) out.textContent = '';
      return;
    }
    const vals = view.meshes.map((m) => valuesAtPoints(t.field.values, t.grid, l.lattice, m.mesh.positions));
    let lo = Infinity;
    let hi = -Infinity;
    for (const a of vals)
      for (const x of a) {
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
      }
    if (!(hi >= lo)) {
      t.range = null;
      if (out) out.textContent = `No surface to colour by ${t.name}.`;
      return;
    }
    t.range = [lo, hi];
    view.meshes.forEach((m, i) => {
      const a = vals[i]!;
      const c = new Float32Array(a.length * 3);
      a.forEach((x, k) => {
        const rgb = colour(hi > lo ? (x - lo) / (hi - lo) : 0.5, true);
        c[3 * k] = rgb[0] / 255;
        c[3 * k + 1] = rgb[1] / 255;
        c[3 * k + 2] = rgb[2] / 255;
      });
      m.tint = c;
    });
    const u = t.field.unit ? ` ${t.field.unit}` : '';
    if (out)
      out.textContent = `Coloured by the ${inText(t.field.label)} of ${t.name}: blue ${fmt(lo)}${u}, white halfway, red ${fmt(hi)}${u} (the range on the surface).`;
  }
  async function openTint(file: File) {
    const l = view.loaded;
    const out = $('vol-tint-out');
    if (!l || !out) return;
    out.textContent = `Reading ${file.name}…`;
    await new Promise((r) => setTimeout(r, 30));
    try {
      if (file.size > 600e6) throw new RangeError('it is larger than this browser tab can read (600 MB)');
      const second = readVolumetric(await file.text(), kindFromName(file.name) ?? 'potential');
      const L2 = second.structure.lattice;
      if (
        l.lattice.some((r, i) => r.some((x, j) => Math.abs(x - L2[i]![j]!) > 1e-4 * Math.max(1, Math.abs(x))))
      )
        throw new RangeError('its cell is not the cell of the open file, so its points sit elsewhere');
      view.tint = { field: second.fields[0]!, grid: second.grid, name: file.name, range: null };
    } catch (e) {
      out.textContent = `Could not colour by ${file.name}: ${e instanceof Error ? e.message : String(e)}`;
      return;
    }
    buildSurfaces();
    V.redraw();
    const clear = $<HTMLButtonElement>('vol-tint-clear');
    if (clear) clear.disabled = false;
  }
  $<HTMLInputElement>('vol-tint-file')?.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) void openTint(file).finally(() => (input.value = ''));
  });
  $('vol-tint-clear')?.addEventListener('click', () => {
    view.tint = null;
    view.meshes.forEach((m) => delete m.tint);
    paint();
    V.redraw();
    const clear = $<HTMLButtonElement>('vol-tint-clear');
    if (clear) clear.disabled = true;
  });

  // ---- the slice: a map in the panel, in the plane's true shape
  function buildSlice() {
    const l = view.loaded;
    view.slice = l ? latticeSlice(field().values, l.file.grid, view.sliceAxis, view.slicePos) : null;
    drawSliceMap();
  }
  function drawSliceMap() {
    const cv = $<HTMLCanvasElement>('vol-slice-canvas');
    const scale = $('vol-slice-scale');
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    const s = view.slice;
    const l = view.loaded;
    if (!s || !l) {
      if (scale) scale.textContent = '';
      return;
    }
    const L = l.lattice;
    const [ua, va] = sliceAxes(view.sliceAxis);
    const U = L[ua]!;
    const W = L[va]!;
    const lu = Math.hypot(...U);
    const lw = Math.hypot(...W);
    const cosT = (U[0] * W[0] + U[1] * W[1] + U[2] * W[2]) / (lu * lw);
    const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
    // Plane coordinates: u along U, v at angle theta; fit the parallelogram in the canvas.
    const xs = [0, lu, lu + lw * cosT, lw * cosT];
    const ys = [0, 0, lw * sinT, lw * sinT];
    const x0 = Math.min(...xs);
    const pad = 4;
    const k = Math.min(
      (cv.width - 2 * pad) / (Math.max(...xs) - x0),
      (cv.height - 2 * pad) / (Math.max(...ys) || 1),
    );
    const img = ctx.createImageData(cv.width, cv.height);
    const sc = scaleOf(s, field().signed);
    for (let py = 0; py < cv.height; py++)
      for (let px = 0; px < cv.width; px++) {
        const X = (px - pad) / k + x0;
        const Y = (cv.height - pad - py) / k;
        const fv = sinT > 1e-9 ? Y / (lw * sinT) : 0;
        const fu = (X - fv * lw * cosT) / lu;
        if (fu < 0 || fu >= 1 || fv < 0 || fv >= 1) continue;
        const gu = fu * s.nu;
        const gv = fv * s.nv;
        const iu = Math.floor(gu);
        const iv = Math.floor(gv);
        const tu = gu - iu;
        const tv = gv - iv;
        const at = (a: number, b: number) => s.data[(a % s.nu) + s.nu * (b % s.nv)]!;
        const val =
          (1 - tu) * (1 - tv) * at(iu, iv) +
          tu * (1 - tv) * at(iu + 1, iv) +
          (1 - tu) * tv * at(iu, iv + 1) +
          tu * tv * at(iu + 1, iv + 1);
        const rgb = colour(sc(val), field().signed);
        const o = 4 * (px + cv.width * py);
        img.data[o] = rgb[0];
        img.data[o + 1] = rgb[1];
        img.data[o + 2] = rgb[2];
        img.data[o + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    const names = ['a', 'b', 'c'];
    const plane = ['(100)', '(010)', '(001)'][view.sliceAxis];
    cv.setAttribute(
      'aria-label',
      `Map of the ${inText(field().label)} in the ${plane} plane at ${view.slicePos.toFixed(3)} of ${names[view.sliceAxis]}: from ${fmt(s.min)} to ${fmt(s.max)}${unit()}`,
    );
    if (scale) {
      const lo = field().signed ? -Math.max(Math.abs(s.min), Math.abs(s.max)) : s.min;
      const hi = field().signed ? -lo : s.max;
      const grad = [0, 0.25, 0.5, 0.75, 1]
        .map((t) => `rgb(${colour(t, field().signed).join(',')})`)
        .join(',');
      scale.innerHTML = '';
      const bar = document.createElement('div');
      bar.className = 'vol-scale-bar';
      bar.style.background = `linear-gradient(to right, ${grad})`;
      const lab = document.createElement('div');
      lab.className = 'vol-scale-lab';
      lab.textContent = `${fmt(lo)}   ${names[ua]} across, ${names[va]} up   ${fmt(hi)}${unit()}`;
      scale.append(bar, lab);
    }
  }

  // ---- profiles and planar averages
  const parseFrac = (id: string): Vec3 | null => {
    const n = ($<HTMLInputElement>(id)?.value ?? '')
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    return n.length === 3 && n.every(Number.isFinite) ? [n[0]!, n[1]!, n[2]!] : null;
  };
  function plotProfile(a: Vec3, b: Vec3, what: string) {
    const l = view.loaded!;
    const p = lineProfile(field().values, l.file.grid, l.lattice, a, b, 240);
    view.line = [a, b];
    MiniPlotly.newPlot($('vol-plot')!, [{ x: p.distance, y: p.value, mode: 'lines', name: field().label }], {
      title: what,
      xaxis: { title: 'Distance along the line (Å)' },
      yaxis: { title: `${field().label.split(' (')[0]}${field().unit ? ` (${field().unit})` : ''}` },
    });
    V.log(
      `Line profile ${what}: ${p.lengthA.toFixed(3)} Å, from ${fmt(Math.min(...p.value))} to ${fmt(Math.max(...p.value))}${unit()}`,
      'accent',
    );
    V.redraw();
  }

  // ---- integrals
  function showTotals() {
    const out = $('vol-total');
    const l = view.loaded;
    if (!out || !l) return;
    const lines = l.file.fields.map((f) => {
      if (f.density && !f.signed)
        return `Electrons in the cell: ${cellIntegral(f.values, l.file.grid, l.lattice).toFixed(4)}`;
      if (f.key === 'combined')
        return `${f.label}, over the cell: ${cellIntegral(f.values, l.file.grid, l.lattice).toFixed(4)} ${f.unit === 'e/Å³' ? 'electrons' : f.unit === 'μB/Å³' ? 'μB' : ''}`.trimEnd();
      if (f.density && f.signed)
        return `Net moment in the cell: ${cellIntegral(f.values, l.file.grid, l.lattice).toFixed(4)} μB`;
      const s = stats(f.values);
      return `${f.label}: mean ${fmt(s.mean)}, from ${fmt(s.min)} to ${fmt(s.max)}${f.unit ? ` ${f.unit}` : ''}`;
    });
    out.textContent = lines.join('\n');
    out.style.whiteSpace = 'pre-line';
  }

  // ---- loading
  function enable(on: boolean) {
    controls.forEach((id) => {
      const el = $<HTMLInputElement>(id);
      if (el) el.disabled = !on;
    });
    const charge = !!view.loaded && view.loaded.file.kind === 'charge';
    ['vol-r', 'vol-int-go'].forEach((id) => {
      const el = $<HTMLInputElement>(id);
      if (el) el.disabled = !on || !charge;
    });
  }
  function selectField(i: number, keepLevel = false) {
    const l = view.loaded;
    if (!l) return;
    l.field = i;
    const f = field();
    l.st = stats(f.values);
    l.display = resample(f.values, l.file.grid, DRAW_MAX);
    if (!keepLevel) {
      // A starting level to adjust: 0.75 for ELF, the mean for a potential, otherwise 9% of the largest |value|.
      view.level =
        l.file.kind === 'elf'
          ? Math.min(0.75, l.st.max)
          : l.file.kind === 'potential'
            ? l.st.mean
            : levelFromSlider(l, 300);
    }
    syncLevelInputs();
    buildSurfaces();
    buildSlice();
    view.line = null;
    const plot = $('vol-plot');
    if (plot) plot.innerHTML = '';
    V.redraw();
  }
  function syncLevelInputs() {
    const l = view.loaded;
    if (!l) return;
    const r = $<HTMLInputElement>('vol-level-range');
    const n = $<HTMLInputElement>('vol-level');
    if (r) r.value = String(sliderFromLevel(l, view.level));
    if (n) n.value = String(Number(view.level.toPrecision(5)));
  }

  async function open(file: File) {
    const info = $('vol-info');
    const tab = document.querySelector<HTMLElement>('[data-right-tab="volume"]');
    tab?.click();
    const choice = ($<HTMLSelectElement>('vol-kind')?.value ?? 'auto') as VolumetricKind | 'auto';
    const kind = choice === 'auto' ? kindFromName(file.name) : choice;
    if (!kind) {
      if (info)
        info.textContent = `"${file.name}" does not name its type. Pick Charge density, ELF or Potential above and open it again.`;
      return;
    }
    if (file.size > 600e6) {
      if (info)
        info.textContent = `${file.name} is ${(file.size / 1e6).toFixed(0)} MB, more than this browser tab can read (600 MB).`;
      return;
    }
    if (info) info.textContent = `Reading ${file.name} (${(file.size / 1e6).toFixed(1)} MB)…`;
    await new Promise((r) => setTimeout(r, 30));
    let parsed: VolumetricFile;
    let text: string;
    try {
      text = await file.text();
      parsed = readVolumetric(text, kind);
    } catch (e) {
      if (info)
        info.textContent = `Could not read ${file.name}: ${e instanceof Error ? e.message : String(e)}`;
      return;
    }
    V.loadText(poscarHeader(text), 'POSCAR', file.name);
    present(
      parsed,
      file.name,
      `${file.name}: ${parsed.kind === 'charge' ? 'charge density' : parsed.kind === 'elf' ? 'ELF' : 'local potential'}, grid ${parsed.grid.join(' × ')}, cell ${parsed.volumeA3.toFixed(3)} Å³`,
    );
    V.log(`Opened ${file.name} in the Volume tab (grid ${parsed.grid.join(' × ')}).`, 'accent');
  }

  /** Show a grid in the tab: one read from a file, or a map computed from the structure (analysis.ts, D-152). */
  function present(parsed: VolumetricFile, name: string, about: string) {
    const info = $('vol-info');
    const s = V.getStructure();
    view.loaded = {
      file: parsed,
      name,
      lattice: (s ? s.lattice : parsed.structure.lattice).map((r) => [
        r[0]!,
        r[1]!,
        r[2]!,
      ]) as unknown as Mat3,
      field: 0,
      display: { values: new Float32Array(0), grid: parsed.grid },
      st: { min: 0, max: 0, mean: 0 },
    };
    const sel = $<HTMLSelectElement>('vol-field');
    if (sel) {
      sel.innerHTML = '';
      parsed.fields.forEach((f, i) => sel.add(new Option(f.label, String(i))));
    }
    if (info) info.textContent = about;
    const peaks = $('vol-peaks-out');
    if (peaks) peaks.textContent = '';
    view.peaks = [];
    enable(true);
    selectField(0);
    showTotals();
  }
  function show(file: VolumetricFile, name: string, about: string) {
    document.querySelector<HTMLElement>('[data-right-tab="volume"]')?.click();
    present(file, name, about);
    V.redraw();
  }

  // ---- a second file subtracted or added (D-155): a charge density difference, one part at a time
  // which block of the files the running result came from ('total' or 'spin'), so a second subtraction uses it too
  let combinedKey = '';
  async function combine(file: File) {
    const out = $('vol-op-out');
    const l = view.loaded;
    if (!l || !out) return;
    const factor = Number($<HTMLSelectElement>('vol-op')?.value ?? -1) < 0 ? -1 : 1;
    out.textContent = `Reading ${file.name}…`;
    await new Promise((r) => setTimeout(r, 30));
    let second: VolumetricFile;
    try {
      if (file.size > 600e6) throw new RangeError('it is larger than this browser tab can read (600 MB)');
      second = readVolumetric(await file.text(), l.file.kind);
    } catch (e) {
      out.textContent = `Could not read ${file.name}: ${e instanceof Error ? e.message : String(e)}`;
      return;
    }
    const f = field();
    const srcKey = f.key === 'combined' ? combinedKey : f.key;
    const g = second.fields.find((x) => x.key === srcKey);
    if (!g) {
      out.textContent = `${file.name} has no ${inText(f.label)} block to combine with.`;
      return;
    }
    const L2 = second.structure.lattice;
    const off = l.lattice.some((r, i) =>
      r.some((x, j) => Math.abs(x - L2[i]![j]!) > 1e-4 * Math.max(1, Math.abs(x))),
    );
    let values: Float64Array;
    try {
      values = combineGrids(f.values, l.file.grid, g.values, second.grid, factor);
    } catch (e) {
      out.textContent = e instanceof Error ? e.message : String(e);
      return;
    }
    combinedKey = srcKey;
    const op = factor < 0 ? 'minus' : 'plus';
    const base = f.key === 'combined' ? f.label : `${f.label.split(' (')[0]} of ${l.name}`;
    const label = `${base} ${op} ${file.name}`;
    const result: VolumetricFile = {
      kind: l.file.kind,
      structure: l.file.structure,
      grid: l.file.grid,
      volumeA3: l.file.volumeA3,
      fields: [{ key: 'combined', label, unit: f.unit, values, density: f.density, signed: true }],
    };
    const name = l.name;
    present(
      result,
      name,
      `${label}: grid ${l.file.grid.join(' × ')}. Yellow above the level, blue below minus the level.`,
    );
    view.loaded!.name = name;
    V.redraw();
    out.textContent =
      `Done: ${label}.` +
      (off
        ? ' The two cells differ by more than 0.01%, so the points do not sit at the same places: check the second file.'
        : '');
    V.log(`Volume tab: ${label}.`, 'accent');
  }
  $<HTMLInputElement>('vol-file2')?.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) void combine(file).finally(() => (input.value = ''));
  });

  // ---- wiring
  $<HTMLSelectElement>('vol-field')?.addEventListener('change', (e) =>
    selectField(Number((e.target as HTMLSelectElement).value)),
  );
  $<HTMLInputElement>('vol-iso-on')?.addEventListener('change', (e) => {
    view.iso = (e.target as HTMLInputElement).checked;
    V.redraw();
  });
  let timer = 0;
  const later = (fn: () => void) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(fn, 120);
  };
  $<HTMLInputElement>('vol-level-range')?.addEventListener('input', (e) => {
    if (!view.loaded) return;
    view.level = levelFromSlider(view.loaded, Number((e.target as HTMLInputElement).value));
    const n = $<HTMLInputElement>('vol-level');
    if (n) n.value = String(Number(view.level.toPrecision(5)));
    later(() => {
      buildSurfaces();
      V.redraw();
    });
  });
  $<HTMLInputElement>('vol-level')?.addEventListener('change', (e) => {
    const x = Number((e.target as HTMLInputElement).value);
    if (!view.loaded || !Number.isFinite(x)) return;
    view.level = x;
    syncLevelInputs();
    buildSurfaces();
    V.redraw();
  });
  $<HTMLInputElement>('vol-opacity')?.addEventListener('input', (e) => {
    view.opacity = Number((e.target as HTMLInputElement).value);
    later(() => V.redraw());
  });
  $<HTMLInputElement>('vol-slice-on')?.addEventListener('change', (e) => {
    view.sliceOn = (e.target as HTMLInputElement).checked;
    V.redraw();
  });
  $<HTMLSelectElement>('vol-slice-axis')?.addEventListener('change', (e) => {
    view.sliceAxis = Number((e.target as HTMLSelectElement).value) as 0 | 1 | 2;
    buildSlice();
    if (view.sliceOn) V.redraw();
  });
  $<HTMLInputElement>('vol-slice-pos')?.addEventListener('input', (e) => {
    view.slicePos = Number((e.target as HTMLInputElement).value);
    const out = $('vol-slice-val');
    if (out) out.textContent = view.slicePos.toFixed(3);
    later(() => {
      buildSlice();
      if (view.sliceOn) V.redraw();
    });
  });
  $('vol-line-go')?.addEventListener('click', () => {
    if (!view.loaded) return;
    const a = parseFrac('vol-line-a');
    const b = parseFrac('vol-line-b');
    if (!a || !b) return V.toast('Give three numbers for each end, for example 0 0 0 and 0 0 1');
    plotProfile(a, b, `from (${a.join(' ')}) to (${b.join(' ')})`);
  });
  $('vol-line-atoms')?.addEventListener('click', () => {
    const s = V.getStructure();
    const sel = V.getSelection();
    if (!view.loaded || !s) return;
    if (sel.length !== 2)
      return V.toast('Select exactly two atoms first (Select tool, Shift+click the second)');
    const [p, q] = sel.map((i) => s.atoms[i]!);
    const a = p!.frac.slice(0, 3) as unknown as Vec3;
    // The shortest way to the second atom: the nearest periodic image of it.
    const b = q!.frac.map((x, k) => x - Math.round(x - a[k]!)) as unknown as Vec3;
    plotProfile(a, b, `${p!.el}${sel[0]! + 1} to ${q!.el}${sel[1]! + 1}`);
  });
  $('vol-avg-go')?.addEventListener('click', () => {
    const l = view.loaded;
    if (!l) return;
    const axis = Number($<HTMLSelectElement>('vol-avg-axis')?.value ?? 2) as 0 | 1 | 2;
    const avg = planarAverage(field().values, l.file.grid, axis);
    const len = Math.hypot(...l.lattice[axis]);
    const n = l.file.grid[axis];
    view.line = null;
    MiniPlotly.newPlot(
      $('vol-plot')!,
      [{ x: avg.map((_, k) => (k / n) * len), y: avg, mode: 'lines', name: 'average' }],
      {
        title: `Planar average along ${'abc'[axis]}`,
        xaxis: { title: `Position along ${'abc'[axis]} (Å)` },
        yaxis: { title: `${field().label.split(' (')[0]}${field().unit ? ` (${field().unit})` : ''}` },
      },
    );
    V.redraw();
  });
  $('vol-int-go')?.addEventListener('click', () => {
    const l = view.loaded;
    const s = V.getStructure();
    const out = $('vol-int-out');
    if (!l || !s || !out) return;
    if (!fits()) {
      out.textContent = 'The cell has changed since the file was opened, so the grid no longer fits it.';
      return;
    }
    const sel = V.getSelection();
    if (!sel.length) {
      out.textContent = 'Select one or more atoms first.';
      return;
    }
    const r = Number($<HTMLInputElement>('vol-r')?.value);
    if (!(r > 0 && r <= 6)) {
      out.textContent = 'Give a radius between 0.1 and 6 Å.';
      return;
    }
    const total = l.file.fields.find((f) => f.density && !f.signed);
    const spin = l.file.fields.find((f) => f.density && f.signed);
    out.style.whiteSpace = 'pre-line';
    out.textContent =
      sel
        .slice(0, 16)
        .map((i) => {
          const a = s.atoms[i]!;
          const c = a.frac.slice(0, 3) as unknown as Vec3;
          const q = total ? sphereIntegral(total.values, l.file.grid, l.lattice, c, r) : null;
          const m = spin ? sphereIntegral(spin.values, l.file.grid, l.lattice, c, r) : null;
          return `${a.el}${i + 1}: ${q ? `${q.integral.toFixed(4)} e` : ''}${m ? `, ${m.integral.toFixed(4)} μB` : ''} (${q?.points ?? m?.points ?? 0} grid points within ${r} Å)`;
        })
        .join('\n') + (sel.length > 16 ? `\n(first 16 of ${sel.length} selected atoms)` : '');
  });
  // Peak search (D-152): the highest local maxima of the field on the file's grid, with the nearest atom.
  $('vol-peaks-go')?.addEventListener('click', () => {
    const l = view.loaded;
    const s = V.getStructure();
    const out = $('vol-peaks-out');
    if (!l || !s || !out) return;
    const n = Math.min(50, Math.max(1, Number($<HTMLInputElement>('vol-peaks-n')?.value) || 10));
    const found = findPeaks(field().values, l.file.grid, n, 0.05);
    view.peaks = found.map((p) => p.frac);
    const L = l.lattice;
    const nearest = (f: Vec3) => {
      let best = { d: Infinity, i: -1 };
      s.atoms.forEach((a, i) => {
        const df = [0, 1, 2].map(
          (k) => f[k]! - a.frac[k]! - Math.round(f[k]! - a.frac[k]!),
        ) as unknown as Vec3;
        const c = fracToCart(df, L);
        const d = Math.hypot(c[0], c[1], c[2]);
        if (d < best.d) best = { d, i };
      });
      return best;
    };
    out.style.whiteSpace = 'pre-line';
    out.textContent = found.length
      ? found
          .map((p, k) => {
            const nb = nearest(p.frac);
            const a = s.atoms[nb.i];
            return `${k + 1}. (${p.frac.map((x) => x.toFixed(3)).join(', ')}) ${p.value.toPrecision(4)}${unit()}${a ? `, ${nb.d.toFixed(2)} Å from ${a.el}${nb.i + 1}` : ''}`;
          })
          .join('\n')
      : 'No local maximum above 5% of the highest value.';
    V.redraw();
  });
  // ---- saving the shown field (D-160)
  $('vol-save-go')?.addEventListener('click', () => {
    const l = view.loaded;
    const out = $('vol-save-out');
    if (!l) return;
    const f = field();
    const cube = $<HTMLSelectElement>('vol-save-fmt')?.value === 'cube';
    const comment = `${f.label} from ${l.name}`;
    const text = (cube ? writeCube : writeVaspVolumetric)(l.file.structure, l.file.grid, f, comment);
    const base = l.name.replace(/\.[A-Za-z]+$/, '').replace(/[^\w.-]+/g, '_');
    const name = `${base}_${f.key}${cube ? '.cube' : '.vasp'}`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    if (out) out.textContent = `Saved ${name} (${(text.length / 1e6).toFixed(2)} MB).`;
  });

  // ---- charge per atom (D-158)
  $('vol-part-go')?.addEventListener('click', () => {
    const l = view.loaded;
    const out = $('vol-part-out');
    if (!l || !out) return;
    const f = field();
    const bader = $<HTMLSelectElement>('vol-part-method')?.value !== 'voronoi';
    const st = l.file.structure;
    out.textContent = 'Working…';
    // Let the note show before the work, which takes a moment on a large grid.
    setTimeout(() => {
      try {
        const p = (bader ? baderPartition : voronoiPartition)(f.values, l.file.grid, l.lattice, st.frac);
        const seen = new Map<string, number>();
        const names = st.species.map((el) => {
          const n = (seen.get(el) ?? 0) + 1;
          seen.set(el, n);
          return `${el}${n}`;
        });
        const u = f.density ? (f.key === 'spin' ? 'μB' : 'e') : `${f.unit ? `${f.unit} ` : ''}Å³`;
        const sum = p.charge.reduce((a, b) => a + b, 0);
        // also offered as a label property (D-167), when the Builder holds the same atoms
        const toLabels = V.setAtomValues?.(`${bader ? 'Bader' : 'Voronoi'} integral`, u, p.charge) ?? false;
        const note = bader
          ? `<p class="text-[10px] text-mut m-0">${p.maxima} maxima on the grid; the farthest is ${p.maxDist!.toFixed(2)} Å from its atom.</p>`
          : '';
        out.innerHTML = `<div class="ed-sites" role="region" aria-label="Charge per atom" tabindex="0"><table class="ed-table"><thead><tr><th scope="col">Atom</th><th scope="col">${esc(f.label)} (${esc(u)})</th><th scope="col">Volume (Å³)</th></tr></thead><tbody>${names
          .map(
            (n, i) =>
              `<tr><td>${esc(n)}</td><td>${p.charge[i]!.toFixed(4)}</td><td>${p.volume[i]!.toFixed(3)}</td></tr>`,
          )
          .join(
            '',
          )}</tbody></table></div><p class="text-[10px] text-mut m-0">Sum ${sum.toFixed(4)} ${esc(u)} over ${names.length} atoms (${bader ? 'Bader' : 'Voronoi'}).${toLabels ? ' The atom labels (Style tab, Label text) can show these.' : ''}</p>${note}`;
      } catch (e) {
        out.textContent = e instanceof Error ? e.message : String(e);
      }
    }, 20);
  });
  V.onChange(() => {
    if (!view.loaded) return;
    const info = $('vol-iso-note');
    if (!fits() && info)
      info.textContent =
        'The cell has changed since the file was opened, so the data is hidden. Undo, or open the file again.';
  });
  return { open, show };
}
