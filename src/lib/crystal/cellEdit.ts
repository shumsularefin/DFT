// Cell edits for the Material Builder (D-180): a new cell from any matrix, vacuum along one axis, centring along one
// axis, a slab with its vacuum normal to the surface, and two layers stacked into a heterostructure. Plain arrays in,
// plain arrays out, so the Builder (public/dft-studio/js/vesta.js) can call them through SiteBridge and keep its own
// per-atom data (moments, flags, styles) by the `parent` index.
// Pure linear algebra on the POSCAR row convention (S-019, page POSCAR: rows are the lattice vectors, positions are
// fractions of them); no physics constants. Checked against pymatgen (S-034) and spglib (S-032) in
// tests/reference/builder_cell_reference.json (scripts/reference/gen_builder_cell_reference.py).
import { cartToFrac, fracToCart, minimumImageDistance } from './lattice';
import { add, cross, det3, dot, inv3, mul, norm, scale } from './linalg';
import type { IntMat3 } from './reduction';
import { supercellTranslations } from './supercell';
import type { Mat3, Vec3 } from './types';

/** Gap (Angstrom, normal to the surface) above which a gap between atoms counts as vacuum, not as a bond. Heuristic. */
export const VACUUM_GAP = 5;
/** Height (Angstrom) of the bottom of a slab above the cell origin after `slabWithVacuum`, as the Builder always did. */
export const SLAB_BOTTOM = 1.5;

const AXES = ['a', 'b', 'c'] as const;

/** Into [0, 1); values within 1e-10 of an integer become exactly 0, and -0 never appears. */
export function wrap01(x: number): number {
  const r = Math.round(x);
  if (Math.abs(x - r) < 1e-10) return 0;
  const y = x - Math.floor(x);
  return y >= 1 || y === 0 ? 0 : y;
}
const wrapVec = (f: Vec3): Vec3 => [wrap01(f[0]), wrap01(f[1]), wrap01(f[2])];

export interface TransformResult {
  lattice: Mat3;
  frac: Vec3[];
  /** For each new atom, the index of the input atom it copies. */
  parent: number[];
  /** Sentences for the user when the result needs a second look. */
  warnings: string[];
}

const isInteger = (P: Mat3) => P.every((r) => r.every((x) => Math.abs(x - Math.round(x)) < 1e-9));

/**
 * The cell with rows P * L, filled with every image of every atom. Atoms come atom by atom, each followed by its own
 * images in lexicographic order of the lattice translation (the order VESTA writes a supercell in). An integer P is
 * exact (the translations inside the new cell are counted, not searched). A P with fractions (for example a centred
 * cell to its primitive cell) searches a box of images and drops copies closer than `duplicateTol` Angstrom, and warns
 * when the count is not N x det(P), which means P does not map the lattice onto itself.
 */
export function transformCell(
  lattice: Mat3,
  frac: readonly Vec3[],
  P: Mat3,
  duplicateTol = 0.01,
): TransformResult {
  const d = det3(P);
  if (!Number.isFinite(d) || Math.abs(d) < 1e-4)
    throw new RangeError('The matrix is singular (det(P) = 0): its rows do not span three dimensions.');
  if (d < 0)
    throw new RangeError(
      'det(P) is negative, which would make a left-handed cell. Swap two rows or change the sign of one row.',
    );
  const newL = mul(P, lattice);
  const warnings: string[] = [];
  const out: Vec3[] = [];
  const parent: number[] = [];
  if (isInteger(P)) {
    const M = P.map((r) => r.map((x) => Math.round(x))) as unknown as IntMat3;
    const ts = supercellTranslations(M);
    const Pinv = inv3(P);
    frac.forEach((f, n) => {
      for (const T of ts) {
        const x: Vec3 = [f[0] + T[0], f[1] + T[1], f[2] + T[2]];
        out.push(wrapVec(vecM(x, Pinv)));
        parent.push(n);
      }
    });
    return { lattice: newL, frac: out, parent, warnings };
  }
  // Fractional P: search the images whose new fractional coordinates fall in [0, 1).
  const Pinv = inv3(P);
  const corners: Vec3[] = [];
  for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, 1]) corners.push(vecM([i, j, k], P));
  const lo = [0, 1, 2].map((c) => Math.floor(Math.min(...corners.map((v) => v[c]!))) - 1);
  const hi = [0, 1, 2].map((c) => Math.ceil(Math.max(...corners.map((v) => v[c]!))) + 1);
  const eps = 1e-6;
  frac.forEach((f, n) => {
    for (let i = lo[0]!; i <= hi[0]!; i++)
      for (let j = lo[1]!; j <= hi[1]!; j++)
        for (let k = lo[2]!; k <= hi[2]!; k++) {
          const g = vecM([f[0] + i, f[1] + j, f[2] + k], Pinv);
          if (g.some((x) => x < -eps || x >= 1 - eps)) continue;
          const w = wrapVec(g);
          if (out.some((e) => minimumImageDistance(e, w, newL) < duplicateTol)) continue;
          out.push(w);
          parent.push(n);
        }
  });
  const expected = frac.length * d;
  if (Math.abs(out.length - expected) > 1e-6)
    warnings.push(
      `The new cell holds ${out.length} atoms, but ${frac.length} atoms x det(P) = ${+expected.toFixed(3)}. ` +
        'The matrix does not map this lattice onto itself, so the new cell is not a repeat of the crystal.',
    );
  return { lattice: newL, frac: out, parent, warnings };
}

const vecM = (v: Vec3, m: Mat3): Vec3 => [
  v[0] * m[0][0] + v[1] * m[1][0] + v[2] * m[2][0],
  v[0] * m[0][1] + v[1] * m[1][1] + v[2] * m[2][1],
  v[0] * m[0][2] + v[1] * m[1][2] + v[2] * m[2][2],
];

/** Unit normal to the plane of the two lattice vectors other than `axis`, pointing the same way as that axis. */
export function axisNormal(lattice: Mat3, axis: 0 | 1 | 2): Vec3 {
  const n = cross(lattice[(axis + 1) % 3]!, lattice[(axis + 2) % 3]!);
  const s = norm(n);
  return scale(n, dot(n, lattice[axis]!) >= 0 ? 1 / s : -1 / s);
}

/** Spacing (Angstrom) of the lattice planes spanned by the two vectors other than `axis`: the cell's height. */
export const cellHeight = (lattice: Mat3, axis: 0 | 1 | 2): number =>
  Math.abs(det3(lattice)) / norm(cross(lattice[(axis + 1) % 3]!, lattice[(axis + 2) % 3]!));

export interface LayerCut {
  /** Fractional coordinate along the axis where the cell is cut (the bottom of the layer). */
  cut: number;
  /** Widest gap between atoms along the axis, in Angstrom normal to the other two vectors. */
  gap: number;
  /** True when the cut is in that gap (a slab with vacuum), false when it is the cell face (bulk). */
  inGap: boolean;
  /** Fractional coordinates along the axis, unwrapped so the layer runs from `cut` up without a jump. */
  unwrapped: number[];
}

/**
 * Where a layer starts along one axis. A structure with a gap of at least `vacuumGap` Angstrom (normal to the other
 * two vectors) is a slab: it is cut in its widest gap, so a slab that crosses the cell face stays in one piece. Any
 * other structure is cut at the cell face, as the Builder always did, so a bulk cell keeps its termination.
 */
export function layerCut(
  lattice: Mat3,
  frac: readonly Vec3[],
  axis: 0 | 1 | 2,
  vacuumGap = VACUUM_GAP,
): LayerCut {
  const h = cellHeight(lattice, axis);
  const zs = frac.map((f) => wrap01(f[axis]!));
  if (zs.length === 0) return { cut: 0, gap: h, inGap: false, unwrapped: [] };
  const sorted = [...zs].sort((x, y) => x - y);
  let best = 1 - sorted[sorted.length - 1]! + sorted[0]!; // the gap across the cell face
  let top = sorted[0]!;
  for (let i = 1; i < sorted.length; i++) {
    const g = sorted[i]! - sorted[i - 1]!;
    if (g > best + 1e-12) {
      best = g;
      top = sorted[i]!;
    }
  }
  const gap = best * h;
  const inGap = gap >= vacuumGap && top !== sorted[0]!;
  const cut = inGap ? top : 0;
  return { cut, gap, inGap, unwrapped: zs.map((z) => (z < cut - 1e-12 ? z + 1 : z)) };
}

export interface VacuumResult {
  lattice: Mat3;
  frac: Vec3[];
  /** Where the vacuum went, in words for the console. */
  note: string;
}

/**
 * Add `vacuum` Angstrom of empty space along one lattice vector, measured normal to the other two (the thickness that
 * matters, also when the axis is tilted). The vector keeps its direction; atoms keep their order and their positions
 * relative to each other. The vacuum goes into the existing vacuum of a slab (see `layerCut`), or at the cell face of
 * a bulk cell. The layer keeps its place in space unless it would then cross the new cell face, in which case it is
 * moved along the axis so that its bottom sits on the face.
 */
export function addVacuum(
  lattice: Mat3,
  frac: readonly Vec3[],
  axis: 0 | 1 | 2,
  vacuum: number,
): VacuumResult {
  if (!(vacuum > 0)) throw new RangeError('The vacuum must be a positive number of Angstrom.');
  const h = cellHeight(lattice, axis);
  const k = (h + vacuum) / h;
  const L = lattice.map((r, i) => (i === axis ? scale(r, k) : r)) as unknown as Mat3;
  const cut = layerCut(lattice, frac, axis);
  const top = Math.max(...cut.unwrapped);
  const fits = top / k < 1 - 1e-9;
  const shift = fits ? 0 : cut.cut;
  const out = frac.map((f, i) => {
    const g = [f[0], f[1], f[2]] as [number, number, number];
    g[axis] = (cut.unwrapped[i]! - shift) / k;
    return [0, 1, 2].map((c) => (c === axis ? g[c]! : wrap01(g[c]!))) as unknown as Vec3;
  });
  const where = cut.inGap ? 'in the existing vacuum' : 'at the cell face';
  return {
    lattice: L,
    frac: out,
    note:
      `Added ${vacuum} Angstrom of vacuum along ${AXES[axis]} ${where}, measured normal to the ` +
      `${AXES[(axis + 1) % 3]}${AXES[(axis + 2) % 3]} plane (height ${h.toFixed(3)} to ${(h + vacuum).toFixed(3)} Angstrom)` +
      (shift ? '; the layer was moved along the axis so that it does not cross the cell face.' : '.'),
  };
}

/** The atoms moved along one axis so the layer (cut as `layerCut` cuts it) sits in the middle of the cell. */
export function centerAlong(lattice: Mat3, frac: readonly Vec3[], axis: 0 | 1 | 2): Vec3[] {
  const cut = layerCut(lattice, frac, axis);
  const lo = Math.min(...cut.unwrapped);
  const hi = Math.max(...cut.unwrapped);
  const shift = 0.5 - (lo + hi) / 2;
  return frac.map((f, i) => {
    const g = [f[0], f[1], f[2]] as [number, number, number];
    g[axis] = wrap01(cut.unwrapped[i]! + shift);
    return g as unknown as Vec3;
  });
}

export interface SlabVacuumResult {
  lattice: Mat3;
  frac: Vec3[];
  /** Each atom's height above the bottom of the slab, in Angstrom normal to the surface. */
  heights: number[];
  /** Slab thickness (lowest to highest atom), Angstrom. */
  thickness: number;
}

/**
 * A slab from a cell whose a and b span the surface: the third vector becomes the surface normal with length
 * thickness + vacuum, so the vacuum is `vacuum` Angstrom normal to the surface whatever the old third vector was.
 * Every atom keeps its position in space (moved as one so the slab bottom is `bottom` Angstrom above the origin), its
 * order, and its in-plane coordinates, wrapped into [0, 1). The layer is cut as `layerCut` cuts it.
 */
export function slabWithVacuum(
  lattice: Mat3,
  frac: readonly Vec3[],
  vacuum: number,
  bottom = SLAB_BOTTOM,
): SlabVacuumResult {
  if (!(vacuum > bottom)) throw new RangeError(`The vacuum must be more than ${bottom} Angstrom.`);
  const n = axisNormal(lattice, 2);
  const cut = layerCut(lattice, frac, 2);
  const carts = frac.map((f, i) => fracToCart([f[0], f[1], cut.unwrapped[i]!], lattice));
  const hs = carts.map((r) => dot(r, n));
  const lo = Math.min(...hs);
  const thickness = Math.max(...hs) - lo;
  const L: Mat3 = [lattice[0], lattice[1], scale(n, thickness + vacuum)];
  const move = scale(n, bottom - lo);
  const out = carts.map((r) => {
    const g = cartToFrac(add(r, move), L);
    return [wrap01(g[0]), wrap01(g[1]), g[2]] as Vec3;
  });
  return { lattice: L, frac: out, heights: hs.map((x) => x - lo), thickness };
}

export interface StackResult {
  lattice: Mat3;
  /** Substrate atoms first (in their order), then the top layer's atoms (in theirs). */
  frac: Vec3[];
  /** Height of each substrate atom above the substrate bottom, Angstrom. */
  substrateHeights: number[];
  substrateThickness: number;
  topThickness: number;
}

/**
 * Stack a top layer on a substrate. The substrate is made a slab with its bottom `bottom` Angstrom above the origin
 * and the third vector normal to its surface; the top layer keeps its in-plane fractional coordinates (so it is
 * strained onto the substrate's a and b) and its own heights normal to its own a and b, starting `gap` Angstrom above
 * the highest substrate atom; `vacuum` Angstrom of vacuum lie above it. Each layer is cut as `layerCut` cuts it.
 */
export function stackLayers(
  substrate: { lattice: Mat3; frac: readonly Vec3[] },
  topLayer: { lattice: Mat3; frac: readonly Vec3[] },
  gap: number,
  vacuum: number,
  bottom = SLAB_BOTTOM,
): StackResult {
  if (!(vacuum > bottom)) throw new RangeError(`The vacuum must be more than ${bottom} Angstrom.`);
  const sub0 = slabWithVacuum(substrate.lattice, substrate.frac, vacuum, bottom);
  const nTop = axisNormal(topLayer.lattice, 2);
  const tCut = layerCut(topLayer.lattice, topLayer.frac, 2);
  const tH = topLayer.frac.map((f, i) =>
    dot(fracToCart([f[0], f[1], tCut.unwrapped[i]!], topLayer.lattice), nTop),
  );
  const tLo = Math.min(...tH);
  const topThickness = Math.max(...tH) - tLo;
  // the vacuum is the whole empty height between the top layer and the next substrate copy (bottom included)
  const total = sub0.thickness + gap + topThickness + vacuum;
  const n = axisNormal(sub0.lattice, 2);
  const L: Mat3 = [sub0.lattice[0], sub0.lattice[1], scale(n, total)];
  const subFrac = sub0.frac.map((f) => [f[0], f[1], (f[2] * norm(sub0.lattice[2])) / total] as Vec3);
  const base = bottom + sub0.thickness + gap;
  const topFrac = topLayer.frac.map(
    (f, i) => [wrap01(f[0]), wrap01(f[1]), (base + tH[i]! - tLo) / total] as Vec3,
  );
  return {
    lattice: L,
    frac: [...subFrac, ...topFrac],
    substrateHeights: sub0.heights,
    substrateThickness: sub0.thickness,
    topThickness,
  };
}
