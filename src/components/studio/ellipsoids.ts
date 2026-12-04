// "Thermal ellipsoids" card of the Material Builder's Symmetry tab (D-169): atoms of a CIF with displacement
// parameters drawn as the ellipsoids that hold them with a chosen probability, as VESTA and ORTEP draw them. VASP
// writes no displacement parameters, so this is for CIFs from experiment or from phonon calculations.
// Loaded on the first visit to the Symmetry tab.
// @source S-195 (U_cif to U_cart), S-196 (B = 8 pi^2 U), S-197 (ORTEP probability ellipsoids)
import { ellipsoid, symopRotation, uCartesian, type Sym6 } from '../../lib/crystal/adp';
import type { Mat3, Vec3 } from '../../lib/crystal/types';

interface Adp {
  u?: number[];
  iso?: number;
  op?: string;
  lattice?: number[][];
}
interface Vesta {
  getStructure(): { lattice: number[][]; atoms: { el: string; adp?: Adp }[] } | null;
  setAtomShapes(fn: ((i: number) => { axes: Vec3[]; radii: Vec3 } | null) | null): void;
  onChange(fn: () => void): void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

const sameCell = (a: number[][], b: number[][]) =>
  a.every((r, i) => r.every((x, j) => Math.abs(x - b[i]![j]!) < 1e-4));

export function initEllipsoids(): void {
  const V = (window as unknown as { VESTA?: Vesta }).VESTA;
  if (!V || !$('ell-card')) return;

  function shapes(): { fn: (i: number) => { axes: Vec3[]; radii: Vec3 } | null; note: string } {
    const s = V!.getStructure();
    const p = Number($<HTMLSelectElement>('ell-prob')?.value ?? 0.5);
    const out = new Map<number, { axes: Vec3[]; radii: Vec3 }>();
    let withAdp = 0;
    let anisoN = 0;
    let bad = 0;
    let moved = 0;
    let largest = 0;
    s?.atoms.forEach((a, i) => {
      const adp = a.adp;
      if (!adp) return;
      withAdp++;
      if (adp.lattice && !sameCell(adp.lattice, s.lattice)) {
        moved++;
        return;
      }
      let U: Mat3;
      if (adp.u && adp.u.length === 6) {
        anisoN++;
        U = uCartesian(
          s.lattice as unknown as Mat3,
          adp.u as unknown as Sym6,
          adp.op ? symopRotation(adp.op) : undefined,
        );
      } else if (adp.iso && adp.iso > 0) {
        U = [
          [adp.iso, 0, 0],
          [0, adp.iso, 0],
          [0, 0, adp.iso],
        ];
      } else return;
      const e = ellipsoid(U, p);
      if (!e) {
        bad++;
        return;
      }
      // a right-handed frame, so the mesh is not turned inside out
      const [a1, a2, a3] = e.axes;
      const det =
        a1[0] * (a2[1] * a3[2] - a2[2] * a3[1]) -
        a1[1] * (a2[0] * a3[2] - a2[2] * a3[0]) +
        a1[2] * (a2[0] * a3[1] - a2[1] * a3[0]);
      const axes = det < 0 ? [a1, a2, a3.map((x) => -x) as unknown as Vec3] : [a1, a2, a3];
      out.set(i, { axes, radii: e.radii });
      largest = Math.max(largest, ...e.radii);
    });
    const n = s?.atoms.length ?? 0;
    let note = withAdp
      ? `${out.size} of ${n} atoms drawn as ellipsoids (${anisoN} anisotropic); the largest semi-axis at ${Math.round(p * 100)}% is ${largest.toFixed(3)} Å.`
      : 'No atom has displacement parameters: open a CIF with _atom_site_aniso_U_11 (or B_11) or U_iso_or_equiv.';
    if (bad) note += ` ${bad} not positive definite, left as balls.`;
    if (moved) note += ` ${moved} left as balls because the cell has changed since the CIF was read.`;
    return { fn: (i) => out.get(i) ?? null, note };
  }

  const apply = () => {
    const on = $<HTMLInputElement>('ell-show')?.checked ?? false;
    const out = $('ell-out');
    if (!on) {
      V.setAtomShapes(null);
      if (out) out.textContent = '';
      return;
    }
    const r = shapes();
    V.setAtomShapes(r.fn);
    if (out) out.textContent = r.note;
  };
  $('ell-show')?.addEventListener('change', apply);
  $('ell-prob')?.addEventListener('change', () => {
    if ($<HTMLInputElement>('ell-show')?.checked) apply();
  });
  // a new structure: draw its ellipsoids, or none
  let last = V.getStructure();
  V.onChange(() => {
    const s = V.getStructure();
    if (s !== last && $<HTMLInputElement>('ell-show')?.checked) apply();
    last = s;
  });
}
