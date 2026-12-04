// "Crystal shape" card of the Material Builder's Symmetry tab (D-168): faces given by Miller indices and central
// distances, with their symmetry-equivalent faces, drawn as a polyhedron in the view (VESTA's crystal shapes); with
// distances proportional to surface energies it is the Wulff shape. Loaded on the first visit to the Symmetry tab.
// @source S-194 (Wulff construction), S-043 (VESTA crystal shapes)
import { crystalShape, familyFaces, type CrystalShape, type FacePlane } from '../../lib/crystal/morphology';
import { cellVolume } from '../../lib/crystal/lattice';
import { parsePoscar } from '../../lib/crystal/poscar';
import { labelledOperations } from '../../lib/crystal/siteOrbits';
import type { Mat3, Vec3 } from '../../lib/crystal/types';

interface Geometry {
  setAttribute(name: string, a: unknown): void;
  computeVertexNormals(): void;
}
interface Three {
  BufferGeometry: new () => Geometry;
  Float32BufferAttribute: new (a: number[], n: number) => unknown;
  Mesh: new (g: unknown, m: unknown) => unknown;
  MeshPhongMaterial: new (p: object) => unknown;
  LineSegments: new (g: unknown, m: unknown) => unknown;
  LineBasicMaterial: new (p: object) => unknown;
  DoubleSide: unknown;
}
interface Vesta {
  getPOSCAR(): string;
  onChange(fn: () => void): void;
  addSceneOverlay(fn: (group: { add(o: unknown): void }, three: Three, lattice: Mat3) => void): void;
  redraw(): void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
// one colour per line of faces (Okabe-Ito, readable on light and dark backgrounds)
const COLOURS = [0x0072b2, 0xe69f00, 0x009e73, 0xcc79a7, 0x56b4e9, 0xd55e00];
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

/** Lines of "h k l distance"; blank lines and lines starting with # are skipped. */
export function parseFaces(text: string): { hkl: Vec3; d: number }[] {
  const out: { hkl: Vec3; d: number }[] = [];
  text.split('\n').forEach((line, i) => {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    const v = t.split(/[\s,]+/).map(Number);
    if (
      v.length !== 4 ||
      v.some((x) => !Number.isFinite(x)) ||
      v.slice(0, 3).some((x) => !Number.isInteger(x))
    )
      throw new RangeError(`Line ${i + 1}: write three whole-number indices and a distance, as "1 1 1 1.2".`);
    if (v[0] === 0 && v[1] === 0 && v[2] === 0) throw new RangeError(`Line ${i + 1}: 0 0 0 names no face.`);
    if (!(v[3]! > 0)) throw new RangeError(`Line ${i + 1}: the distance must be positive.`);
    out.push({ hkl: [v[0]!, v[1]!, v[2]!], d: v[3]! });
  });
  return out;
}

export function initCrystalShape(): void {
  const V = (window as unknown as { VESTA?: Vesta }).VESTA;
  if (!V || !$('shape-card')) return;
  let shown: { shape: CrystalShape; poscar: string; scale: number; centre: Vec3 } | null = null;

  V.addSceneOverlay((group, T) => {
    if (!shown || shown.poscar !== V.getPOSCAR()) return;
    const { shape, scale, centre } = shown;
    const at = (v: Vec3) => [centre[0] + v[0] * scale, centre[1] + v[1] * scale, centre[2] + v[2] * scale];
    const byFamily = new Map<number, number[]>();
    const edges: number[] = [];
    for (const f of shape.faces) {
      const tri = byFamily.get(f.family) ?? [];
      for (let m = 1; m + 1 < f.polygon.length; m++)
        tri.push(...at(f.polygon[0]!), ...at(f.polygon[m]!), ...at(f.polygon[m + 1]!));
      byFamily.set(f.family, tri);
      f.polygon.forEach((v, m) => edges.push(...at(v), ...at(f.polygon[(m + 1) % f.polygon.length]!)));
    }
    for (const [fam, tri] of byFamily) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(tri, 3));
      g.computeVertexNormals();
      const mat = new T.MeshPhongMaterial({
        color: COLOURS[fam % COLOURS.length],
        transparent: true,
        opacity: 0.55,
        side: T.DoubleSide,
        depthWrite: false,
      });
      group.add(new T.Mesh(g, mat));
    }
    const eg = new T.BufferGeometry();
    eg.setAttribute('position', new T.Float32BufferAttribute(edges, 3));
    group.add(new T.LineSegments(eg, new T.LineBasicMaterial({ color: 0x333333 })));
  });

  $('shape-go')?.addEventListener('click', () => {
    const out = $('shape-out');
    if (!out) return;
    try {
      const poscar = V.getPOSCAR();
      const s = parsePoscar(poscar).structure;
      const lines = parseFaces($<HTMLTextAreaElement>('shape-faces')?.value ?? '');
      if (!lines.length) throw new RangeError('Write at least one face, as "1 0 0 1".');
      const sym = $<HTMLInputElement>('shape-sym')?.checked ?? true;
      const seen = new Set<string>();
      const rotations = sym
        ? labelledOperations({ lattice: s.lattice, frac: s.frac, labels: s.species })
            .map((o) => o.rotation as unknown as Mat3)
            .filter((r) => {
              const k = r.flat().join(',');
              if (seen.has(k)) return false;
              seen.add(k);
              return true;
            })
        : [];
      const planes: FacePlane[] = lines.flatMap((l, i) => familyFaces(s.lattice, l.hkl, rotations, i, l.d));
      const shape = crystalShape(planes);
      if (!shape) {
        shown = null;
        V.redraw();
        out.textContent =
          'These faces do not close a shape: add faces that bound it in every direction (for example 0 0 1 as well as 1 0 0 in a hexagonal or tetragonal cell).';
        return;
      }
      // scaled to fit the cell: the farthest corner at 0.45 of the narrowest width of the cell, centred in it
      const vol = cellVolume(s.lattice);
      const cr = (a: Vec3, b: Vec3) =>
        Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]);
      const L = s.lattice;
      const width = Math.min(vol / cr(L[1], L[2]), vol / cr(L[2], L[0]), vol / cr(L[0], L[1]));
      const rMax = Math.max(...shape.vertices.map((v) => Math.hypot(v[0], v[1], v[2])));
      const centre = [0, 1, 2].map((k) => (L[0][k]! + L[1][k]! + L[2][k]!) / 2) as unknown as Vec3;
      shown = { shape, poscar, scale: (0.45 * width) / rMax, centre };
      V.redraw();
      const pct = (x: number) => ((100 * x) / shape.area).toFixed(1);
      const count = lines.map((_, i) => shape.faces.filter((f) => f.family === i).length);
      out.innerHTML = `<p class="m-0">${shape.faces.length} faces; ${shape.vertices.length} corners. Share of the surface by line:</p><table class="ed-table"><thead><tr><th scope="col">Faces</th><th scope="col">Distance</th><th scope="col">Faces drawn</th><th scope="col">Area (%)</th></tr></thead><tbody>${lines
        .map(
          (l, i) =>
            `<tr><td><span aria-hidden="true" style="color:${hex(COLOURS[i % COLOURS.length]!)}">&#9632;</span> {${l.hkl.join(' ')}}</td><td>${l.d}</td><td>${count[i]}</td><td>${pct(shape.familyArea[i] ?? 0)}</td></tr>`,
        )
        .join(
          '',
        )}</tbody></table><p class="text-[10px] text-mut m-0">Drawn at the cell centre, scaled to fit the cell (the size is illustrative; the shares and the shape are not).</p>`;
    } catch (e) {
      out.textContent = e instanceof Error ? e.message : String(e);
    }
  });
  $('shape-clear')?.addEventListener('click', () => {
    shown = null;
    const out = $('shape-out');
    if (out) out.textContent = '';
    V.redraw();
  });
  V.onChange(() => {
    if (shown && shown.poscar !== V.getPOSCAR()) {
      shown = null;
      const out = $('shape-out');
      if (out) out.textContent = 'The structure changed: draw the shape again.';
    }
  });
}
