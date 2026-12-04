// Saves the Builder's view as a binary STL model for 3D printing (D-165): every solid triangle the view draws
// (atoms, bonds, polyhedra, isosurfaces), scaled so that 1 Å is 1 cm.
import { stlBytes, writeBinaryStl } from '../../lib/scene/stl';

interface Vesta {
  meshTriangles(): { positions: Float32Array; lines: number };
  getStructure(): { name?: string } | null;
  toast(msg: string): void;
  log(msg: string, tone?: string): void;
}

/** Millimetres per ångström in the saved model (slicers read STL units as mm). */
export const MM_PER_ANGSTROM = 10;
/** Past this many triangles the file would pass about 200 MB: fewer atoms or a lighter style is asked for. */
const MAX_TRIANGLES = 4_000_000;

export function saveStl(): void {
  const V = (window as unknown as { VESTA?: Vesta }).VESTA;
  if (!V) return;
  const { positions, lines } = V.meshTriangles();
  const n = positions.length / 9;
  if (!n) {
    V.toast('Nothing solid to save: show the atoms or bonds first.');
    return;
  }
  if (n > MAX_TRIANGLES) {
    V.toast(
      `The model would have ${n.toLocaleString('en-US')} triangles; show fewer atoms or a lighter style first.`,
    );
    return;
  }
  const name = (V.getStructure()?.name || 'model').replace(/[^a-z0-9]/gi, '_');
  const buf = writeBinaryStl(
    positions,
    MM_PER_ANGSTROM,
    `Material Builder model, units mm, 10 mm per Angstrom`,
  );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buf], { type: 'model/stl' }));
  a.download = `${name}.stl`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  const mb = (stlBytes(n) / 1e6).toFixed(1);
  const msg = `Saved ${name}.stl: ${n.toLocaleString('en-US')} triangles, ${mb} MB, 1 Å = 1 cm.${
    lines ? ' Lines and dots (cell edges, wire styles) have no thickness and are left out.' : ''
  }`;
  V.toast(msg);
  V.log(msg);
}
