// Module 7, new topic (M16): performance and parallelisation. The wavefunction work of one electronic step drawn as a
// block of bands x k-points x plane waves, cut into the pieces each MPI rank holds. Plain data, no three.js.
// @source S-041 (KPAR, NCORE, NPAR and what each level costs), S-019 (NBANDS rounded up), S-165 (Amdahl's law)
import { splitWork, toySpeedup, type WorkInput } from '../../physics/workSplit';
import { axesLayers, fmt, labels, lines } from '../kit';
import type { Color, Layer, SceneDef, Vec3 } from '../types';

/** Ranks per node in the toy machine. */
export const CORES_PER_NODE = 16;

/** Sizes of three runs, chosen to show the three regimes; illustrative inputs, not measured systems. */
export const PERF_SYSTEMS: Record<
  string,
  { label: string; npw: number; nbands: number; nk: number; nspin: number }
> = {
  page: {
    label: 'Example on this page (20 000 plane waves, 500 bands, 10 k-points, 2 spins)',
    npw: 20000,
    nbands: 500,
    nk: 10,
    nspin: 2,
  },
  bulk: {
    label: 'Small cell, dense mesh (1 500 plane waves, 32 bands, 56 k-points)',
    npw: 1500,
    nbands: 32,
    nk: 56,
    nspin: 1,
  },
  supercell: {
    label: 'Large supercell, one k-point (120 000 plane waves, 1 600 bands)',
    npw: 120000,
    nbands: 1600,
    nk: 1,
    nspin: 1,
  },
};

/** Size of the drawn work block: bands along x, k-points along y, plane waves along z (scene units). */
const BX = 8;
const BY = 6;
const BZ = 4;
const GAP = 0.05;

export function workInput(p: Record<string, unknown>): WorkInput {
  const sys = PERF_SYSTEMS[String(p.system)] ?? PERF_SYSTEMS.page!;
  return {
    npw: sys.npw,
    nbands: sys.nbands,
    nk: sys.nk,
    nspin: sys.nspin,
    ranks: Number(p.nodes) * CORES_PER_NODE,
    kpar: Number(p.kpar),
    ncore: Number(p.ncore),
  };
}

function bytes(b: number): string {
  if (b >= 1e9) return `${fmt(b / 1e9, 2)} GB`;
  if (b >= 1e6) return `${fmt(b / 1e6, 1)} MB`;
  return `${fmt(b / 1e3, 1)} kB`;
}

export interface Tile {
  /** Three corners: the origin of the tile and its two neighbours. */
  o: Vec3;
  u: Vec3;
  v: Vec3;
  group: number;
  rank0: boolean;
}

/**
 * The outside of the block of work as tiles that never overlap: one per band group, k-point and plane-wave slice that
 * reaches the surface, with thin cuts between them. Only a skin is drawn, so no hidden part can show through. Above 16
 * k-points neighbours of one k group share a tile, and many band groups are drawn in bundles (`bundle` to a column), so
 * the picture stays readable.
 */
export function tiling(
  npar: number,
  groupOf: readonly number[],
  ncore: number,
): { tiles: Tile[]; cuts: Tile[]; bundle: number } {
  const nk = groupOf.length;
  const ys = [0];
  for (let k = 1; k < nk; k++) if (nk <= 16 || groupOf[k] !== groupOf[k - 1]) ys.push(k);
  ys.push(nk);
  const rows = ys.length - 1;
  let bundle = Math.max(1, npar / 16);
  while (bundle < npar && 4 * (rows * (npar / bundle + ncore) + (npar / bundle) * ncore) > 2400) bundle *= 2;
  // rank 0 keeps a column of its own, also when the others are bundled
  const xs = bundle > 1 ? [0, 1] : [0];
  for (let j = bundle; j < npar; j += bundle) xs.push(j);
  xs.push(npar);
  const zs = Array.from({ length: ncore + 1 }, (_, r) => r);
  const X = xs.map((j) => (j * BX) / npar);
  const Y = ys.map((k) => (k * BY) / nk);
  const Z = zs.map((r) => (r * BZ) / ncore);
  // neighbours of different k groups differ in colour, so above 16 k-points they need no cut between them
  const uncut = (c: readonly number[]) => c === Y && nk > 16;
  const at = (c: readonly number[], i: number, side: number) => {
    const edge = uncut(c) || (side < 0 ? i === 0 : i === c.length - 2);
    const gap = Math.min(GAP, (c[i + 1]! - c[i]!) * 0.15);
    return side < 0 ? c[i]! + (edge ? 0 : gap) : c[i + 1]! - (edge ? 0 : gap);
  };
  const tiles: Tile[] = [];
  const cuts: Tile[] = [];
  // each pair of opposite faces: the axis across it, and the two axes in it, right-handed for the far face
  const C = [X, Y, Z];
  const size = [BX, BY, BZ];
  for (const n of [0, 1, 2]) {
    const [a, b] = [(n + 1) % 3, (n + 2) % 3];
    for (const far of [false, true]) {
      const rect = (a0: number, a1: number, b0: number, b1: number, group: number, rank0: boolean): Tile => {
        const p = (x: number, y: number): Vec3 => {
          const q: Vec3 = [0, 0, 0];
          q[n] = far ? size[n]! : 0;
          q[a] = x;
          q[b] = y;
          return q;
        };
        const [u, v] = [p(a1, b0), p(a0, b1)];
        return { o: p(a0, b0), u: far ? u : v, v: far ? v : u, group, rank0 };
      };
      for (let i = 0; i + 1 < C[a]!.length; i++)
        for (let j = 0; j + 1 < C[b]!.length; j++) {
          const cell = [0, 0, 0];
          cell[n] = far ? C[n]!.length - 2 : 0;
          cell[a] = i;
          cell[b] = j;
          const group = groupOf[ys[cell[1]!]!]!;
          tiles.push(
            rect(
              at(C[a]!, i, -1),
              at(C[a]!, i, 1),
              at(C[b]!, j, -1),
              at(C[b]!, j, 1),
              group,
              cell[0] === 0 && cell[2] === 0 && group === 0,
            ),
          );
        }
      for (let i = 0; !uncut(C[a]!) && i + 2 < C[a]!.length; i++)
        cuts.push(rect(at(C[a]!, i, 1), at(C[a]!, i + 1, -1), 0, size[b]!, -1, false));
      for (let j = 0; !uncut(C[b]!) && j + 2 < C[b]!.length; j++)
        cuts.push(rect(0, size[a]!, at(C[b]!, j, 1), at(C[b]!, j + 1, -1), -1, false));
    }
  }
  return { tiles, cuts, bundle };
}

function tileLayer(tiles: readonly Tile[], color: string, group: string, name: string): Layer {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const { o, u, v } of tiles) {
    const n = positions.length / 3;
    positions.push(...o, ...u, ...v, u[0] + v[0] - o[0], u[1] + v[1] - o[1], u[2] + v[2] - o[2]);
    indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
  return {
    kind: 'mesh',
    group,
    name,
    positions,
    indices,
    color: color as Color,
    outline: false,
    solid: true,
  };
}

function boxEdges(lo: Vec3, hi: Vec3): [Vec3, Vec3][] {
  const c = (i: number): Vec3 => [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]];
  const out: [Vec3, Vec3][] = [];
  for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) out.push([c(i), c(i | b)]);
  return out;
}

const parallel: SceneDef = {
  id: 'm07b-parallel',
  context: ['cuts'],
  title: 'How the work is split over ranks',
  badge: 'toy-model',
  sources: ['S-041', 'S-019', 'S-165'],
  banner:
    'Toy model. The system sizes are illustrative, the machine has 16 ranks per node, memory counts only the wavefunctions, and the speed-up is the Amdahl law with a serial fraction you choose. Communication is not modelled, so the real benefit of NCORE does not show here.',
  params: [
    {
      kind: 'select',
      id: 'system',
      label: 'System',
      physics: true,
      value: 'page',
      options: Object.entries(PERF_SYSTEMS).map(([value, s]) => ({ value, label: s.label })),
    },
    {
      kind: 'slider',
      id: 'nodes',
      label: 'Nodes (16 ranks each)',
      min: 1,
      max: 8,
      step: 1,
      value: 1,
      digits: 0,
      physics: true,
    },
    {
      kind: 'select',
      id: 'kpar',
      label: 'KPAR',
      physics: true,
      value: '1',
      options: ['1', '2', '4', '8'].map((v) => ({ value: v, label: `KPAR = ${v}` })),
    },
    {
      kind: 'select',
      id: 'ncore',
      label: 'NCORE',
      physics: true,
      value: '4',
      options: ['1', '2', '4', '8', '16'].map((v) => ({ value: v, label: `NCORE = ${v}` })),
    },
    {
      kind: 'slider',
      id: 'serial',
      label: 'Serial fraction inside a k group',
      min: 0,
      max: 0.2,
      step: 0.01,
      value: 0.05,
      digits: 2,
      physics: true,
    },
  ],
  build(p) {
    const w = workInput(p);
    const L = splitWork(w);
    const s = Number(p.serial);
    const layers: Layer[] = [];
    const frame: [Vec3, Vec3] = [
      [0, 0, 0],
      [BX, BY, BZ],
    ];
    layers.push(lines(boxEdges(...frame), 'ink', 'work', { name: 'All the wavefunction work' }));
    const axes = axesLayers(
      [2, 2, 2],
      [`bands (${L.valid ? L.nbandsUsed : w.nbands})`, `k-points (${w.nk})`, `plane waves (${w.npw})`],
      [-0.8, -0.8, 0],
    );
    if (!L.valid) {
      layers.push(...axes);
      return {
        layers,
        describe: `The layout is not valid: ${L.problem}. ${w.ranks} ranks, KPAR = ${w.kpar}, NCORE = ${w.ncore}; choose values that divide evenly.`,
        camera: 'iso',
        axes: ['bands', 'k-points', 'plane waves'],
        readouts: [
          { label: 'Ranks', value: `${w.ranks}` },
          { label: 'Layout', value: `not valid: ${L.problem}` },
        ],
      };
    }
    // the real bands fill x up to nbands / nbandsUsed of the block; the rest is the padding VASP adds
    const dyK = BY / w.nk;
    const groupOf = Array.from({ length: w.nk }, (_, k) => L.kOfGroup.findIndex((ks) => ks.includes(k)));
    const t3 = tiling(L.npar, groupOf, w.ncore);
    L.kOfGroup.forEach((ks, g) => {
      const mine = t3.tiles.filter((t) => t.group === g && !t.rank0);
      if (!mine.length) return;
      layers.push(tileLayer(mine, `c${g % 8}`, 'blocks', `k group ${g + 1}: ${ks.length} k-points`));
    });
    layers.push(
      tileLayer(t3.cuts, 'paper', 'cuts', 'Cuts between ranks'),
      tileLayer(
        t3.tiles.filter((t) => t.rank0),
        'ink',
        'rank0',
        'Rank 0: first bands and plane waves of k group 1',
      ),
    );
    if (L.nbandsUsed > w.nbands) {
      const x0 = (BX * w.nbands) / L.nbandsUsed;
      layers.push(
        lines(boxEdges([x0, 0, 0], [BX, BY, BZ]), 'neg', 'padding', {
          name: `Padded bands: ${L.nbandsUsed - w.nbands}`,
          dashed: true,
        }),
      );
    }
    const items = L.kOfGroup.flatMap((ks, g) =>
      ks.length ? [{ text: `k group ${g + 1}`, at: [BX + 0.5, (ks[0]! + 0.5) * dyK, BZ] as Vec3 }] : [],
    );
    items.push({ text: 'rank 0', at: [BX / L.npar / 2, -0.5, BZ / w.ncore + 0.3] });
    layers.push(labels(items, 'labels'), ...axes);

    const t = toySpeedup(w, L, s);
    const idle = L.idleGroups ? `, ${L.idleGroups} k group${L.idleGroups > 1 ? 's' : ''} idle` : '';
    const describe =
      `${w.ranks} ranks on ${Number(p.nodes)} node${Number(p.nodes) > 1 ? 's' : ''} split the work into ${w.kpar} k group${w.kpar > 1 ? 's' : ''} of ${L.groupRanks} ranks${idle}; each k group has ${L.npar} band group${L.npar > 1 ? 's' : ''} (NPAR) of NCORE = ${w.ncore} rank${w.ncore > 1 ? 's' : ''}, so every block is ${L.bandsPerGroup} band${L.bandsPerGroup > 1 ? 's' : ''} by ${L.pwPerRank} plane waves for one k-point. ` +
      `${t3.bundle > 1 ? `Each column drawn stands for ${t3.bundle} band groups. ` : ''}` +
      `NBANDS ${L.nbandsUsed === w.nbands ? `stays at ${w.nbands}` : `is rounded up from ${w.nbands} to ${L.nbandsUsed}`}; wavefunctions take ${bytes(L.totalBytes)} in all and at most ${bytes(L.perRankBytes)} on one rank, with ${w.kpar} cop${w.kpar > 1 ? 'ies' : 'y'} of the shared arrays. ` +
      `Toy speed-up ${fmt(t.speedup, 1)} times, efficiency ${fmt(t.efficiency * 100, 0)} percent at serial fraction ${fmt(s, 2)}.`;
    return {
      layers,
      describe,
      camera: 'iso',
      axes: ['bands', 'k-points', 'plane waves'],
      readouts: [
        {
          label: 'Ranks: k groups x band groups x NCORE',
          value: `${w.ranks} = ${w.kpar} x ${L.npar} x ${w.ncore}`,
        },
        {
          label: 'NBANDS used',
          value: L.nbandsUsed === w.nbands ? `${w.nbands}` : `${L.nbandsUsed} (from ${w.nbands})`,
        },
        { label: 'Wavefunctions per rank (all)', value: `${bytes(L.perRankBytes)} (${bytes(L.totalBytes)})` },
        {
          label: 'Toy speed-up, efficiency',
          value: `${fmt(t.speedup, 1)} x, ${fmt(t.efficiency * 100, 0)} %`,
        },
      ],
    };
  },
};

export const scenes: Record<string, SceneDef> = {
  [parallel.id]: parallel,
};
