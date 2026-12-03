// Magnetic sublattice: site selection, periodic neighbour shells, and the integer grids (pseudocubic for perovskite-like
// B sublattices, cubic a/2 grid for fcc cation sublattices) on which the named orderings are defined (M13.1, D-059).
// Pure geometry; tolerances below are conventions stated in D-059, not physics.
// @source S-058 (the named orderings live on the pseudocubic B sublattice of the perovskite)
import { atomicNumber } from '../crystal/elements';
import { guessCellType, reciprocalLattice } from '../crystal/lattice';
import { inv3, norm, sub, vecMat } from '../crystal/linalg';
import type { Mat3, Structure, Vec3 } from '../crystal/types';

export type Int3 = readonly [number, number, number];

/** Typed error for every refusal of the magnetism library. `code` lets the UI pick its message. */
export class MagneticError extends Error {
  constructor(
    readonly code:
      | 'no-magnetic-sites'
      | 'not-pseudocubic'
      | 'not-fcc'
      | 'k-not-collinear'
      | 'does-not-fit'
      | 'too-many-sites'
      | 'bad-input',
    message: string,
  ) {
    super(message);
    this.name = 'MagneticError';
  }
}

/** d-block (groups 3 to 12) and f-block (La to Lu, Ac to Lr) by atomic number: the default magnetic candidates. */
export function isDOrFBlock(symbol: string): boolean {
  const z = atomicNumber(symbol);
  if (z === undefined) return false;
  return (z >= 21 && z <= 30) || (z >= 39 && z <= 48) || (z >= 57 && z <= 80) || (z >= 89 && z <= 112);
}

/**
 * Indices of the magnetic sites. With `elements` given, every site of those elements; otherwise every d- or f-block
 * site (a starting suggestion for the UI, never a claim that the site carries a moment). Throws when none is found.
 */
export function selectMagneticSites(s: Structure, elements?: readonly string[]): number[] {
  const want = elements && elements.length > 0 ? new Set(elements) : undefined;
  const out = s.species.flatMap((sym, i) => ((want ? want.has(sym) : isDOrFBlock(sym)) ? [i] : []));
  if (out.length === 0)
    throw new MagneticError(
      'no-magnetic-sites',
      want
        ? `No site of ${[...want].join(', ')} in this structure.`
        : 'No transition-metal or f-block site found; choose the magnetic element by hand.',
    );
  return out;
}

export interface Neighbour {
  /** Index (into the structure) of the neighbour site. */
  site: number;
  /** Lattice image of the neighbour, in the cell basis. */
  image: Int3;
  /** Cartesian vector from the site to the neighbour image (Angstrom). */
  vector: Vec3;
  distance: number;
  /** 1 for the nearest-neighbour shell, 2 for the next one, ... */
  shell: number;
}

export interface NeighbourOptions {
  /** Relative shell tolerance: distances up to (1 + tol) times the first distance of a shell join it. Default 0.1. */
  shellTolerance?: number;
  /** Number of shells to return (default 2). */
  shells?: number;
}

const SAME = 1e-6;

/** All magnetic-magnetic neighbours of each magnetic site, with periodic images, grouped into distance shells. */
export function magneticNeighbours(
  s: Structure,
  sites: readonly number[],
  opts: NeighbourOptions = {},
): { shells: number[]; neighbours: Neighbour[][] } {
  const tol = opts.shellTolerance ?? 0.1;
  const nShells = opts.shells ?? 2;
  if (sites.length === 0) throw new MagneticError('no-magnetic-sites', 'No magnetic sites given.');
  const L = s.lattice;
  const rec = reciprocalLattice(L).map((r) => r.map((x) => x / (2 * Math.PI))) as unknown as Mat3;
  // every site sees an image of itself at the shortest lattice vector, so the first shell is within that length
  const lmin = Math.min(...L.map(norm));
  const search = (cut: number) => {
    const reach = rec.map((b) => Math.ceil(cut * norm(b)) + 1);
    const all: Omit<Neighbour, 'shell'>[][] = [];
    for (const i of sites) {
      const list: Omit<Neighbour, 'shell'>[] = [];
      for (const j of sites) {
        const df = sub(s.frac[j]!, s.frac[i]!);
        for (let a = -reach[0]!; a <= reach[0]!; a++)
          for (let b = -reach[1]!; b <= reach[1]!; b++)
            for (let c = -reach[2]!; c <= reach[2]!; c++) {
              const v = vecMat([df[0] + a, df[1] + b, df[2] + c], L);
              const d = norm(v);
              if (d > SAME && d <= cut) list.push({ site: j, image: [a, b, c], vector: v, distance: d });
            }
      }
      list.sort((x, y) => x.distance - y.distance || x.site - y.site);
      all.push(list);
    }
    return all;
  };
  const first = search(lmin * (1 + 1e-9));
  const dmin = Math.min(...first.flatMap((l) => l.map((n) => n.distance)));
  // shell boundaries from the distances of all sites together
  let cut = dmin * 2.5;
  let lists = search(cut);
  const shells: number[] = [];
  const bounds = () => {
    shells.length = 0;
    const ds = [...new Set(lists.flatMap((l) => l.map((n) => n.distance)))].sort((x, y) => x - y);
    let k = 0;
    while (k < ds.length && shells.length < nShells) {
      const start = ds[k]!;
      shells.push(start);
      while (k < ds.length && ds[k]! <= start * (1 + tol)) k++;
    }
  };
  bounds();
  while (shells.length < nShells && cut < dmin * 8) {
    cut *= 1.5;
    lists = search(cut);
    bounds();
  }
  const shellOf = (d: number): number => {
    for (let k = shells.length - 1; k >= 0; k--)
      if (d >= shells[k]! - SAME) return d <= shells[k]! * (1 + tol) ? k + 1 : 0;
    return 0;
  };
  const neighbours = lists.map((l) =>
    l.flatMap((n) => {
      const sh = shellOf(n.distance);
      return sh > 0 ? [{ ...n, shell: sh }] : [];
    }),
  );
  return { shells, neighbours };
}

/** An integer grid hosting every magnetic site: r_j - r_ref = c_j . axes, and each lattice row = c(row) . axes. */
export interface SiteGrid {
  kind: 'pseudocubic' | 'fcc-half-cube';
  /** Grid basis as rows (Angstrom). Pseudocubic: the three B-B axes. fcc: half the cubic axes. */
  axes: Mat3;
  /** Integer grid coordinates of each magnetic site, relative to the first magnetic site. */
  coords: Int3[];
  /** Integer grid coordinates of each lattice row of the cell. */
  latticeCoords: [Int3, Int3, Int3];
  /** Default stacking axis (index into axes) and why. */
  defaultAxis: 0 | 1 | 2;
  defaultAxisReason: string;
  /** The magnetic sites (indices into the structure) in the order of `coords`. */
  sites: number[];
  /** Largest distance of a site or lattice row from its rounded grid point, in grid units (a distortion measure). */
  maxResidual: number;
  /** Set when the grid was taken from another sublattice (an A site placed at the cube centres of the B grid). */
  hostElement?: string;
}

const PAIR_TOL = 0.2; // |v + w| / |v| for an antipodal pair, and |v - e| / |e| for a match to an axis
const ORTHO_TOL = 0.25; // |cos| between two axes
const GRID_TOL = 0.25; // largest residual from a grid point, in grid units
const NEAREST6_GAP = 0.1; // the seventh neighbour must be at least 10 % farther than the sixth (D-128)

function axesFromVectors(vs: readonly Vec3[], label: string): Vec3[] {
  const used = new Set<number>();
  const axes: Vec3[] = [];
  vs.forEach((v, i) => {
    if (used.has(i)) return;
    const j = vs.findIndex(
      (w, jj) =>
        jj !== i && !used.has(jj) && norm([v[0] + w[0], v[1] + w[1], v[2] + w[2]]) < PAIR_TOL * norm(v),
    );
    if (j < 0)
      throw new MagneticError('not-pseudocubic', `The ${label} vectors do not come in opposite pairs.`);
    used.add(i).add(j);
    const w = vs[j]!;
    axes.push([(v[0] - w[0]) / 2, (v[1] - w[1]) / 2, (v[2] - w[2]) / 2]);
  });
  return axes;
}

function orthogonal(axes: readonly Vec3[], code: 'not-pseudocubic' | 'not-fcc', label: string): void {
  for (let i = 0; i < 3; i++)
    for (let j = i + 1; j < 3; j++) {
      const c =
        Math.abs(axes[i]![0] * axes[j]![0] + axes[i]![1] * axes[j]![1] + axes[i]![2] * axes[j]![2]) /
        (norm(axes[i]!) * norm(axes[j]!));
      if (c > ORTHO_TOL)
        throw new MagneticError(
          code,
          `The ${label} axes are far from perpendicular (angle ${((Math.acos(c) * 180) / Math.PI).toFixed(1)} degrees).`,
        );
    }
}

/** Orient and order the three axes deterministically: by the lattice row each is most parallel to, then by fraction. */
function orderAxes(axes: Vec3[], L: Mat3): Mat3 {
  const Linv = inv3(L);
  const keyed = axes.map((e) => {
    let f = vecMat(e, Linv);
    const lead = f.findIndex((x) => Math.abs(x) > 1e-6);
    if (lead >= 0 && f[lead]! < 0) {
      e = [-e[0], -e[1], -e[2]];
      f = [-f[0], -f[1], -f[2]];
    }
    const cosRow = L.map((r) => Math.abs(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]) / (norm(r) * norm(e)));
    const best = cosRow.indexOf(Math.max(...cosRow));
    return { e, f, best, cosRow };
  });
  keyed.sort((x, y) => x.best - y.best || y.f[0] - x.f[0] || y.f[1] - x.f[1] || y.f[2] - x.f[2]);
  return keyed.map((k) => k.e) as unknown as Mat3;
}

/**
 * How many times the cell repeats along lattice row i: the largest n <= 6 for which L[i] / n is a translation of
 * the whole structure (every atom lands on an atom of the same element). 1 for a cell that is not a supercell along i.
 */
export function repeatsAlong(s: Structure, i: 0 | 1 | 2, tol = 1e-3): number {
  const near = (a: number, b: number) => {
    const d = Math.abs(a - b) % 1;
    return d < tol || 1 - d < tol;
  };
  const maps = (n: number) =>
    s.frac.every((f, j) => {
      const g = f.map((x, k) => (k === i ? x + 1 / n : x));
      return s.frac.some(
        (h, k) =>
          s.species[k] === s.species[j] && near(h[0], g[0]!) && near(h[1], g[1]!) && near(h[2], g[2]!),
      );
    });
  for (let n = 6; n >= 2; n--) if (maps(n)) return n;
  return 1;
}

/**
 * The smallest repeating cell of a structure (D-135): the pure translations that map every atom onto an atom of the
 * same element, then the three shortest independent translations whose cell holds one copy. Supercells, rotated
 * supercells, shuffled atoms and a shifted origin all give the same cell (up to the order and sign of its vectors).
 */
export function repeatUnit(s: Structure, tol = 1e-3): { lattice: Mat3; copies: number } {
  const L = s.lattice;
  const near = (a: number, b: number) => {
    const d = Math.abs(a - b) % 1;
    return d < tol || 1 - d < tol;
  };
  const counts = new Map<string, number[]>();
  s.species.forEach((e, i) => counts.set(e, [...(counts.get(e) ?? []), i]));
  const ref = [...counts.values()].sort((a, b) => a.length - b.length)[0]!;
  const f0 = s.frac[ref[0]!]!;
  const T: Vec3[] = [];
  for (const j of ref) {
    const t = s.frac[j]!.map((x, k) => x - f0[k]!) as unknown as Vec3;
    const ok = s.frac.every((f, a) =>
      s.frac.some(
        (h, b) =>
          s.species[b] === s.species[a] &&
          near(h[0], f[0] + t[0]) &&
          near(h[1], f[1] + t[1]) &&
          near(h[2], f[2] + t[2]),
      ),
    );
    if (ok) T.push(t.map((x) => x - Math.round(x)) as unknown as Vec3);
  }
  const copies = T.length;
  if (copies === 1) return { lattice: L, copies };
  const vol = Math.abs(dot3(L[0], cross3(L[1], L[2]))) / copies;
  const cands: Vec3[] = [];
  for (const t of T)
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++)
        for (let k = -2; k <= 2; k++) {
          const f: Vec3 = [t[0] + i, t[1] + j, t[2] + k];
          const c = [0, 1, 2].map(
            (m) => f[0] * L[0][m]! + f[1] * L[1][m]! + f[2] * L[2][m]!,
          ) as unknown as Vec3;
          if (norm(c) > 1e-6) cands.push(c);
        }
  cands.sort((a, b) => norm(a) - norm(b));
  const v1 = cands[0]!;
  const v2 = cands.find((c) => norm(cross3(v1, c)) > 1e-4 * norm(v1) * norm(c))!;
  const v3 = cands.find((c) => Math.abs(Math.abs(dot3(cross3(v1, v2), c)) - vol) < 1e-3 * vol);
  return v3 ? { lattice: [v1, v2, v3], copies } : { lattice: L, copies: 1 };
}
const dot3 = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function defaultAxisFor(axes: Mat3, s: Structure): { axis: 0 | 1 | 2; reason: string } {
  const L = s.lattice;
  // D-133, D-135: the axis comes from the smallest repeating cell, not from the cell as given, so every supercell
  // (diagonal or rotated) of a Pbnm or Pnma perovskite keeps the parent's long axis (S-058, S-177).
  const P = repeatUnit(s);
  const lens = P.lattice.map(norm);
  const type = guessCellType(P.lattice, 1e-3, 1e-2);
  let dir: Vec3 = L[2];
  let why = 'the axis closest to the lattice vector c';
  if (type === 'orthorhombic') {
    dir = P.lattice[lens.indexOf(Math.max(...lens))]!;
    why = 'orthorhombic cell: the axis along the longest lattice vector';
  } else if (type === 'tetragonal') {
    const odd = [0, 1, 2].find((i) =>
      [0, 1, 2].every((j) => j === i || Math.abs(lens[i]! - lens[j]!) > 1e-3),
    );
    if (odd !== undefined) {
      dir = P.lattice[odd]!;
      why = 'tetragonal cell: the axis along the unique lattice vector';
    }
  }
  const cosTo = (r: Vec3) => (e: Vec3) => Math.abs(dot3(r, e)) / (norm(r) * norm(e));
  const cos = axes.map(cosTo(dir));
  const axis = cos.indexOf(Math.max(...cos)) as 0 | 1 | 2;
  if (why.startsWith('the axis closest')) return { axis, reason: why };
  // name the lattice vector of the cell as given that lies along the axis, when there is one
  const rc = L.map((r) => cosTo(dir)(r));
  const row = rc.indexOf(Math.max(...rc));
  const name = rc[row]! > 0.999 ? 'abc'[row] : null;
  const sup = P.copies > 1 ? `; this cell holds ${P.copies} copies of the repeating cell` : '';
  return { axis, reason: name ? `${why} (${name}${sup})` : `${why} of the repeating cell${sup}` };
}

function gridCoords(s: Structure, sites: readonly number[], axes: Mat3, code: 'not-pseudocubic' | 'not-fcc') {
  const Einv = inv3(axes);
  let maxResidual = 0;
  const round = (x: Vec3, what: string): Int3 => {
    const c = vecMat(x, Einv);
    const r = c.map(Math.round) as unknown as Int3;
    const res = Math.max(...c.map((v, i) => Math.abs(v - r[i]!)));
    maxResidual = Math.max(maxResidual, res);
    if (res > GRID_TOL)
      throw new MagneticError(
        code,
        `${what} is ${res.toFixed(2)} grid units away from the nearest grid point; the sublattice is too distorted for the named orderings. Use a propagation vector or custom signs.`,
      );
    return [r[0] + 0, r[1] + 0, r[2] + 0];
  };
  const r0 = vecMat(s.frac[sites[0]!]!, s.lattice);
  const coords = sites.map((j) => round(sub(vecMat(s.frac[j]!, s.lattice), r0), `Site ${j + 1}`));
  const latticeCoords = s.lattice.map((row, i) => round(row, `Lattice vector ${'abc'[i]}`)) as unknown as [
    Int3,
    Int3,
    Int3,
  ];
  return { coords, latticeCoords, maxResidual };
}

function matchAll(
  lists: readonly Neighbour[][],
  shell: number,
  targets: readonly Vec3[],
  code: 'not-pseudocubic' | 'not-fcc',
  label: string,
) {
  lists.forEach((l, i) => {
    const vs = l.filter((n) => n.shell === shell).map((n) => n.vector);
    if (vs.length !== targets.length)
      throw new MagneticError(
        code,
        `Magnetic site ${i + 1} has ${vs.length} ${label} neighbours, expected ${targets.length}.`,
      );
    for (const v of vs)
      if (!targets.some((t) => norm(sub(v, t)) < PAIR_TOL * norm(t)))
        throw new MagneticError(
          code,
          `A ${label} neighbour of magnetic site ${i + 1} does not lie along the common axes.`,
        );
  });
}

/**
 * Pseudocubic grid of a perovskite-like magnetic sublattice: every magnetic site has six nearest magnetic neighbours
 * along three roughly perpendicular axis pairs, the same at every site. Refuses with MagneticError('not-pseudocubic').
 */
export function pseudocubicGrid(
  s: Structure,
  sites: readonly number[],
  opts: NeighbourOptions = {},
): SiteGrid {
  // The six nearest magnetic neighbours of each site, not one distance shell: in a tilted or Jahn-Teller distorted
  // perovskite the B-O-B neighbours along one axis can be 10 to 20 % closer than along the others (D-128). The six
  // must still be clearly separated from the seventh, come in opposite pairs and be close to perpendicular.
  const { neighbours: all } = magneticNeighbours(s, sites, { ...opts, shells: 4 });
  const neighbours: Neighbour[][] = all.map((l, i) => {
    const sorted = [...l].sort((x, y) => x.distance - y.distance);
    if (sorted.length < 6)
      throw new MagneticError(
        'not-pseudocubic',
        `Magnetic site ${i + 1} has ${sorted.length} magnetic neighbours nearby; a pseudocubic sublattice has 6.`,
      );
    const d6 = sorted[5]!.distance;
    const d7 = sorted[6]?.distance ?? Infinity;
    const tied = sorted.filter((n) => n.distance <= sorted[0]!.distance * (1 + NEAREST6_GAP)).length;
    if (tied > 6)
      throw new MagneticError(
        'not-pseudocubic',
        `${i === 0 ? 'The first magnetic site' : `Magnetic site ${i + 1}`} has ${tied} nearest magnetic neighbours; a pseudocubic sublattice has 6.`,
      );
    if (d7 < d6 * (1 + NEAREST6_GAP))
      throw new MagneticError(
        'not-pseudocubic',
        `The sixth and seventh nearest magnetic neighbours of site ${i + 1} are almost equally far (${d6.toFixed(2)} and ${d7.toFixed(2)} Angstrom), so the six pseudocubic neighbours are not defined.`,
      );
    return sorted.slice(0, 6).map((n) => ({ ...n, shell: 1 }));
  });
  const first = neighbours[0]!.map((n) => n.vector);
  const raw = axesFromVectors(first, 'nearest-neighbour');
  orthogonal(raw, 'not-pseudocubic', 'pseudocubic');
  const axes = orderAxes(raw, s.lattice);
  matchAll(
    neighbours,
    1,
    axes.flatMap((e) => [e, [-e[0], -e[1], -e[2]] as Vec3]),
    'not-pseudocubic',
    'nearest',
  );
  const g = gridCoords(s, sites, axes, 'not-pseudocubic');
  const d = defaultAxisFor(axes, s);
  return {
    kind: 'pseudocubic',
    axes,
    ...g,
    defaultAxis: d.axis,
    defaultAxisReason: d.reason,
    sites: [...sites],
  };
}

/**
 * Cubic half-axis grid of an fcc magnetic sublattice (the rock-salt cation sublattice): 12 nearest neighbours at
 * (+-u_i +- u_j)/2 and 6 second neighbours at +-u_i. Grid coordinates are in units of u/2, so their sum is even.
 */
export function fccGrid(s: Structure, sites: readonly number[], opts: NeighbourOptions = {}): SiteGrid {
  const { neighbours } = magneticNeighbours(s, sites, { ...opts, shells: 2 });
  const second = neighbours[0]!.filter((n) => n.shell === 2).map((n) => n.vector);
  if (second.length !== 6 || neighbours[0]!.filter((n) => n.shell === 1).length !== 12)
    throw new MagneticError(
      'not-fcc',
      'The magnetic sublattice is not face-centred cubic (12 nearest and 6 second neighbours expected).',
    );
  const cube = axesFromVectors(second, 'second-neighbour');
  orthogonal(cube, 'not-fcc', 'cubic');
  const u = orderAxes(cube, s.lattice);
  const half = u.map((e) => [e[0] / 2, e[1] / 2, e[2] / 2]) as unknown as Mat3;
  const nn: Vec3[] = [];
  for (let i = 0; i < 3; i++)
    for (let j = i + 1; j < 3; j++)
      for (const a of [1, -1])
        for (const b of [1, -1])
          nn.push([0, 1, 2].map((c) => a * half[i]![c]! + b * half[j]![c]!) as unknown as Vec3);
  matchAll(neighbours, 1, nn, 'not-fcc', 'nearest');
  matchAll(
    neighbours,
    2,
    u.flatMap((e) => [e, [-e[0], -e[1], -e[2]] as Vec3]),
    'not-fcc',
    'second',
  );
  const g = gridCoords(s, sites, half, 'not-fcc');
  return {
    kind: 'fcc-half-cube',
    axes: half,
    ...g,
    defaultAxis: 2,
    defaultAxisReason: 'the [111] body diagonal of the grid',
    sites: [...sites],
  };
}

/**
 * Pseudocubic grid of an A-site sublattice placed on the grid of a B sublattice (D-128). In a perovskite each A site
 * sits at the centre of a cube of eight B sites, so the A sites form the same simple cubic grid shifted by (1/2, 1/2,
 * 1/2). The rare-earth sites of a tilted perovskite are displaced too far from their ideal positions to find their own
 * axes, so each is assigned to its cube centre on the host grid; the displacement must stay under GRID_TOL.
 */
export function hostedPseudocubicGrid(
  s: Structure,
  sites: readonly number[],
  hostSites: readonly number[],
  opts: NeighbourOptions = {},
): SiteGrid {
  const host = pseudocubicGrid(s, hostSites, opts);
  const Einv = inv3(host.axes);
  const r0 = vecMat(s.frac[hostSites[0]!]!, s.lattice);
  let maxResidual = host.maxResidual;
  const abs = sites.map((j) => {
    const c = vecMat(sub(vecMat(s.frac[j]!, s.lattice), r0), Einv).map((x) => x - 0.5);
    const r = c.map(Math.round);
    const res = Math.max(...c.map((v, i) => Math.abs(v - r[i]!)));
    maxResidual = Math.max(maxResidual, res);
    if (res > GRID_TOL)
      throw new MagneticError(
        'not-pseudocubic',
        `Site ${j + 1} is ${res.toFixed(2)} grid units away from the centre of its cube of host sites; it does not sit on an A-site grid.`,
      );
    return r;
  });
  const coords = abs.map((r) => [0, 1, 2].map((i) => r[i]! - abs[0]![i]! + 0) as unknown as Int3);
  return {
    ...host,
    coords,
    maxResidual,
    sites: [...sites],
    hostElement: s.species[hostSites[0]!]!,
  };
}
