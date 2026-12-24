// The projection, framing and drawing order of drawn 3D scenes (M18, D-182). Expected places come from plane geometry.
import { describe, expect, it } from 'vitest';
import { cross, dot, norm, type Vec3 } from '../viewer3d/math';
import type { CameraSpec, Layer, MeshLayer, SceneFrame } from '../viewer3d/types';
import type { PathPrim, Prim } from './prim';
import { solidCell } from './shapes3d';
import {
  axesFor,
  coarsen,
  drawScene,
  fitView,
  mixView,
  shadeHex,
  turnView,
  type Turn,
  type View,
} from './space';
import { textWidth } from './mathtext';

const SIZE = { W: 600, H: 400 };
const frame = (...layers: Layer[]): SceneFrame => ({ layers, describe: 'a scene for the tests' });
/** Seen from the front: x to the right, z up. */
const FRONT: View = { R: [1, 0, 0], U: [0, 0, 1], E: [0, -1, 0], c: [0, 0, 0], ox: 0, oy: 0, s: 50 };
const place = (v: View, p: Vec3): [number, number] => {
  const [q] = drawScene(frame({ kind: 'points', positions: [p], size: 0.1, color: 'ink', group: 'g' }), {
    ...SIZE,
    view: v,
  });
  return q!.k === 'circle' ? [q!.x, q!.y] : [NaN, NaN];
};
const box = (a: number, b: number, c: number): Layer[] =>
  solidCell(
    [
      [a, 0, 0],
      [0, b, 0],
      [0, 0, c],
    ],
    [0, 0, 0],
    ['rust', 'amber', 'blue'],
    'box',
  );

describe('projection', () => {
  it('puts known points in known places', () => {
    expect(place(FRONT, [0, 0, 0])).toEqual([300, 200]);
    // depth (y) does not move a point; z goes up the page
    expect(place(FRONT, [2, 7, 1])).toEqual([400, 150]);
    // the middle of the scene and the shift move the picture, not its size
    const v = { ...FRONT, c: [2, 0, 0] as Vec3, ox: 1, oy: -1 };
    expect(place(v, [3, 0, -1])).toEqual([300, 200]);
    expect(place(v, [4, 0, -1])).toEqual([350, 200]);
  });

  it.each<[CameraSpec, Vec3, Vec3, Vec3]>([
    ['top', [1, 0, 0], [0, 1, 0], [0, 0, 1]],
    ['front', [1, 0, 0], [0, 0, 1], [0, -1, 0]],
    ['side', [0, 1, 0], [0, 0, 1], [1, 0, 0]],
  ])('sees the axes head on from the %s', (spec, R, U, E) => {
    const a = axesFor(spec, {});
    for (const [got, want] of [
      [a.R, R],
      [a.U, U],
      [a.E, E],
    ])
      got!.forEach((x, i) => expect(x).toBeCloseTo(want![i]!, 12));
  });

  it('gives right-handed unit axes for any camera and turn', () => {
    for (const spec of ['iso', 'top', { eye: [3, -1, 2] }, { eye: [0, 0, 5] }] as CameraSpec[])
      for (const t of [
        { yaw: 0, pitch: 0 },
        { yaw: 1.1, pitch: 0.4 },
        { yaw: -2, pitch: -3 },
      ]) {
        const { R, U, E } = axesFor(spec, {}, t);
        for (const v of [R, U, E]) expect(norm(v)).toBeCloseTo(1, 10);
        expect(dot(R, U)).toBeCloseTo(0, 10);
        expect(dot(cross(R, U), E)).toBeCloseTo(1, 10);
      }
  });

  it('tilts up for a positive pitch', () => {
    expect(axesFor('front', {}, { yaw: 0, pitch: 0.5 }).E[2]).toBeCloseTo(Math.sin(0.5), 10);
  });
});

/** Every corner of a flat shape, or the box around a circle or a label. */
function extentOf(p: Prim): [number, number][] {
  if (p.k === 'path') return Array.from({ length: p.p.length / 2 }, (_, i) => [p.p[2 * i]!, p.p[2 * i + 1]!]);
  if (p.k === 'circle')
    return [
      [p.x - p.r, p.y - p.r],
      [p.x + p.r, p.y + p.r],
    ];
  const w = textWidth(p.s, p.size);
  return [
    [p.x - w / 2, p.y - 0.8 * p.size],
    [p.x + w / 2, p.y + 0.25 * p.size],
  ];
}

describe('fitView', () => {
  const scene = frame(
    ...box(4, 2, 1),
    { kind: 'atoms', positions: [[-3, 0, 2]], radius: 0.8, color: 'teal', group: 'atom' },
    { kind: 'arrows', from: [[0, 0, 0]], vectors: [[1, 5, 3]], color: 'ink', group: 'arrow' },
  );
  const within = (prims: Prim[], size: { W: number; H: number }, pad: number) => {
    for (const p of prims)
      for (const [x, y] of extentOf(p)) {
        expect(x).toBeGreaterThanOrEqual(pad);
        expect(x).toBeLessThanOrEqual(size.W - pad);
        expect(y).toBeGreaterThanOrEqual(pad);
        expect(y).toBeLessThanOrEqual(size.H - pad);
      }
  };

  it.each(['iso', 'top', 'front', 'side'] as const)(
    'keeps every shape inside the panel with its padding (%s)',
    (spec) => {
      for (const [size, pad] of [
        [SIZE, 24],
        [{ W: 300, H: 200 }, 14],
      ] as const) {
        const view = fitView([{ frame: scene }], spec, size, undefined, pad);
        const prims = drawScene(scene, { ...size, view });
        within(prims, size, pad - 1.5); // ink rims and a flat arrow head may lean over the frame by a hair
      }
    },
  );

  it('uses the room: the picture touches the padding on two opposite sides', () => {
    const f = frame({
      kind: 'lines',
      segments: [
        [
          [0, 0, 0],
          [4, 0, 0],
        ],
        [
          [0, 0, 0],
          [0, 0, 1],
        ],
      ],
      color: 'ink',
      group: 'l',
    });
    const v = fitView([{ frame: f }], 'front', SIZE, undefined, 24);
    // 4 units across 552 px
    expect(v.s).toBeCloseTo(138, 6);
    const p = drawScene(f, { ...SIZE, view: v }).flatMap(extentOf);
    expect(Math.min(...p.map(([x]) => x))).toBeCloseTo(24, 6);
    expect(Math.max(...p.map(([x]) => x))).toBeCloseTo(576, 6);
  });

  it('frames all pictures of the story at once, over the whole sway', () => {
    const small = frame(...box(1, 1, 1));
    const big = frame(...box(6, 1, 3));
    const turns: Turn[] = [
      { yaw: 0, pitch: 0 },
      { yaw: 0.12, pitch: 0 },
      { yaw: -0.12, pitch: 0 },
    ];
    const v = fitView([{ frame: small }, { frame: big }], 'iso', SIZE, turns, 24);
    for (const f of [small, big])
      for (const t of turns) within(drawScene(f, { ...SIZE, view: turnView(v, t) }), SIZE, 23);
  });

  it('makes room for labels, which do not shrink with the scene', () => {
    const f = frame(...box(2, 2, 2), {
      kind: 'labels',
      items: [{ text: 'a long label at the right side', at: [2, 0, 1], size: 14 }],
      group: 'names',
    });
    const v = fitView([{ frame: f }], 'front', { W: 300, H: 200 }, undefined, 14);
    const label = drawScene(f, { W: 300, H: 200, view: v }).find((p) => p.k === 'text')!;
    // the label stands where it was put, not pushed back in at the edge
    const free = 150 + (2 - (dot(v.c, v.R) + v.ox)) * v.s;
    expect(label.k === 'text' && label.x).toBeCloseTo(free, 1);
    within([label], { W: 300, H: 200 }, 0);
  });

  it('leaves out groups that the beat does not show', () => {
    const only = fitView([{ frame: frame(...box(1, 1, 1)) }], 'front', SIZE);
    const v = fitView(
      [
        {
          frame: frame(...box(1, 1, 1), {
            kind: 'points',
            positions: [[90, 0, 0]],
            size: 1,
            color: 'ink',
            group: 'far',
          }),
          groups: ['box'],
        },
      ],
      'front',
      SIZE,
    );
    expect(v.s).toBeCloseTo(only.s, 10);
  });

  it('survives an empty scene', () => {
    const v = fitView([{ frame: frame() }], 'iso', SIZE);
    expect([v.s, v.ox, v.oy, ...v.c].every(Number.isFinite)).toBe(true);
  });
});

describe('turnView and mixView', () => {
  const v = fitView([{ frame: frame(...box(3, 2, 1)) }], 'iso', SIZE);
  const t = { yaw: 0.7, pitch: -0.3 };

  it('a turn keeps the pivot in its place', () => {
    const a = place(v, v.c);
    const b = place(turnView(v, t), v.c);
    expect(b[0]).toBeCloseTo(a[0], 8);
    expect(b[1]).toBeCloseTo(a[1], 8);
  });

  it('a turn preserves lengths', () => {
    const w = turnView(v, t);
    const p: Vec3 = [1.3, -0.4, 2.2];
    expect(Math.hypot(dot(p, w.R), dot(p, w.U), dot(p, w.E))).toBeCloseTo(norm(p), 10);
    expect(w.s).toBe(v.s);
    expect(dot(w.R, w.U)).toBeCloseTo(0, 10);
  });

  it('a full turn comes back, and no turn changes nothing', () => {
    expect(turnView(v, { yaw: 0, pitch: 0 })).toEqual(v);
    const w = turnView(v, { yaw: 2 * Math.PI, pitch: 0 });
    w.R.forEach((x, i) => expect(x).toBeCloseTo(v.R[i]!, 10));
  });

  it('a mix starts and ends at its two views and stays a proper view between', () => {
    const b = fitView([{ frame: frame(...box(1, 5, 2)) }], 'top', SIZE);
    expect(mixView(v, b, 0)).toEqual(v);
    expect(mixView(v, b, 1)).toEqual(b);
    expect(mixView(v, b, -1)).toEqual(v);
    for (const k of [0.001, 0.25, 0.5, 0.999]) {
      const m = mixView(v, b, k);
      expect(dot(m.R, m.E)).toBeCloseTo(0, 10);
      expect(dot(cross(m.R, m.U), m.E)).toBeCloseTo(1, 10);
      expect(m.s).toBeGreaterThanOrEqual(Math.min(v.s, b.s) - 1e-9);
      expect(m.s).toBeLessThanOrEqual(Math.max(v.s, b.s) + 1e-9);
    }
    // no jump when the move starts or stops
    for (const [k, w] of [
      [1e-6, v],
      [1 - 1e-6, b],
    ] as const) {
      const [x, y] = place(mixView(v, b, k), [1, 1, 1]);
      const [x0, y0] = place(w, [1, 1, 1]);
      expect(Math.hypot(x - x0, y - y0)).toBeLessThan(0.01);
    }
  });
});

const inside = (p: number[], x: number, y: number) => {
  let r = false;
  for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2)
    if (
      p[a + 1]! > y !== p[b + 1]! > y &&
      x < ((p[b]! - p[a]!) * (y - p[a + 1]!)) / (p[b + 1]! - p[a + 1]!) + p[a]!
    )
      r = !r;
  return r;
};

/** Compare the colour on top at many places of the panel with the face a ray meets first. Gives the wrong places. */
function wrongFaces(
  a: number,
  b: number,
  c: number,
  eye: Vec3,
): { bad: number; seen: Set<string>; n: number } {
  const f = frame(...box(a, b, c));
  const view = fitView([{ frame: f }], { eye }, SIZE);
  const faces = drawScene(f, { ...SIZE, view }).filter((p): p is PathPrim => p.k === 'path' && !!p.fill);
  const tones = (f.layers as MeshLayer[]).map((l) =>
    shadeHex({ rust: '#c4472b', amber: '#dda21a', blue: '#2f62c4' }[l.color as 'rust'], 1),
  );
  const L = [a, b, c];
  const cx = dot(view.c, view.R) + view.ox;
  const cy = dot(view.c, view.U) + view.oy;
  const seen = new Set<string>();
  let bad = 0;
  let n = 0;
  for (let x = 25; x < SIZE.W; x += 6)
    for (let y = 25; y < SIZE.H; y += 6) {
      const u = (x - SIZE.W / 2) / view.s + cx;
      const w = (SIZE.H / 2 - y) / view.s + cy;
      const o = [0, 1, 2].map((k) => u * view.R[k]! + w * view.U[k]! + 100 * view.E[k]!);
      // slabs: the face met first is the one with the largest entry distance
      let tin = -Infinity;
      let tout = Infinity;
      let face = -1;
      for (let k = 0; k < 3; k++) {
        const d = -view.E[k]!;
        const t0 = (0 - o[k]!) / d;
        const t1 = (L[k]! - o[k]!) / d;
        if (Math.min(t0, t1) > tin) [tin, face] = [Math.min(t0, t1), k];
        tout = Math.min(tout, Math.max(t0, t1));
      }
      if (tin >= tout) continue;
      const top = faces.findLast((p) => inside(p.p, x, y));
      if (!top) continue;
      n++;
      seen.add(String(top.fill));
      if (top.fill !== tones[face]) bad++;
    }
  return { bad, seen, n };
}

describe('drawing order', () => {
  it('draws the nearer of two balls last', () => {
    const f = frame({
      kind: 'atoms',
      positions: [
        [0, -1, 0],
        [0, 1, 0],
      ],
      radius: 0.5,
      color: ['rust', 'teal'],
      group: 'a',
    });
    const fills = drawScene(f, { ...SIZE, view: FRONT }).map((p) => p.fill);
    expect(fills).toEqual(['teal', 'rust']); // the viewer stands at negative y
  });

  it('a cube seen from +x+y+z shows exactly its three near faces', () => {
    const r = wrongFaces(1, 1, 1, [1, 1.2, 0.8]);
    expect(r.n).toBeGreaterThan(500);
    expect(r.seen.size).toBe(3);
    expect(r.bad).toBe(0);
    // the faces drawn last are x = 1, y = 1 and z = 1: together they reach the near corner and never the far one
    const f = frame(...box(1, 1, 1));
    const view = fitView([{ frame: f }], { eye: [1, 1.2, 0.8] }, SIZE);
    const tris = drawScene(f, { ...SIZE, view }).filter((p): p is PathPrim => p.k === 'path' && !!p.fill);
    const pts = tris
      .slice(-6)
      .flatMap(extentOf)
      .map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`);
    const at = (p: Vec3) =>
      place(view, p)
        .map((x) => x.toFixed(2))
        .join(',');
    expect(new Set(pts).size).toBe(7);
    expect(pts).toContain(at([1, 1, 1]));
    expect(pts).not.toContain(at([0, 0, 0]));
  });

  it.each<[number, number, number, Vec3]>([
    [1, 1, 5, [1, 1.2, 0.8]], // a slab cell with vacuum
    [6, 1, 1, [1, 1.2, 0.8]],
    [6, 6, 1, [1, 1.2, 0.8]],
    [1, 1, 1, [-1, 0.6, 0.8]],
    [2, 1, 3, [-1, -1.4, -0.7]],
  ])('a box of %d x %d x %d shows its near faces, from any side', (a, b, c, eye) => {
    const r = wrongFaces(a, b, c, eye);
    expect(r.n).toBeGreaterThan(300);
    expect(r.bad / r.n).toBe(0);
  });

  it('a cell whose vectors are left-handed shows its near faces, not the inside of the far ones', () => {
    const f = frame(
      ...solidCell(
        [
          [0, 1, 0],
          [1, 0, 0],
          [0, 0, 1],
        ],
        [0, 0, 0],
        ['amber', 'rust', 'blue'],
        'box',
      ),
    );
    const view = fitView([{ frame: f }], { eye: [1, 1.2, 0.8] }, SIZE);
    const tris = drawScene(f, { ...SIZE, view }).filter((p): p is PathPrim => p.k === 'path' && !!p.fill);
    const [x, y] = place(view, [1, 1, 1]);
    const near = tris.slice(-6).filter((t) => extentOf(t).some(([a, b]) => Math.hypot(a - x, b - y) < 0.01));
    // each of the three faces at the near corner has one or two of its triangles there
    expect(new Set(near.map((t) => t.fill)).size).toBe(3);
  });

  it('a see-through solid still shows its far faces', () => {
    const f = frame(
      ...solidCell(
        [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ],
        [0, 0, 0],
        ['rust', 'amber', 'blue'],
        'box',
        { opacity: 0.3 },
      ),
    );
    const view = fitView([{ frame: f }], 'iso', SIZE);
    expect(drawScene(f, { ...SIZE, view }).filter((p) => p.k === 'path' && p.fill)).toHaveLength(12);
  });

  it('keeps labels on top and inside the panel', () => {
    const f = frame(...box(1, 1, 1), {
      kind: 'labels',
      items: [
        { text: 'far left', at: [-50, 0, 0] },
        { text: 'one', at: [0.5, 0, 0.5] },
        { text: 'two', at: [0.5, 0, 0.5] },
      ],
      group: 'l',
    });
    const prims = drawScene(f, { ...SIZE, view: FRONT });
    const [a, b, c] = prims.slice(-3);
    for (const p of [a!, b!, c!]) {
      expect(p.k).toBe('text');
      for (const [x, y] of extentOf(p)) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(SIZE.W);
      }
    }
    // two labels at one point are moved apart
    if (b!.k === 'text' && c!.k === 'text') expect(Math.abs(b!.y - c!.y)).toBeGreaterThan(0.8 * b!.size);
  });
});

/** A closed ball of 2 n (m - 1) triangles with shared vertices. */
function ball(n: number, m: number): MeshLayer {
  const positions: number[] = [0, 0, 1];
  const indices: number[] = [];
  for (let i = 1; i < m; i++)
    for (let j = 0; j < n; j++) {
      const a = (Math.PI * i) / m;
      const b = (2 * Math.PI * j) / n;
      positions.push(Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a));
    }
  positions.push(0, 0, -1);
  const id = (i: number, j: number) => 1 + (i - 1) * n + (j % n);
  const last = positions.length / 3 - 1;
  for (let j = 0; j < n; j++) {
    indices.push(0, id(1, j), id(1, j + 1));
    for (let i = 1; i < m - 1; i++)
      indices.push(id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j), id(i + 1, j + 1), id(i, j + 1));
    indices.push(id(m - 1, j), last, id(m - 1, j + 1));
  }
  return { kind: 'mesh', positions, indices, color: 'teal', group: 'ball' };
}
const edgeUse = (l: MeshLayer) => {
  const use = new Map<string, number>();
  const t = l.indices!;
  for (let i = 0; i < t.length; i += 3)
    for (const [a, b] of [
      [t[i]!, t[i + 1]!],
      [t[i + 1]!, t[i + 2]!],
      [t[i + 2]!, t[i]!],
    ]) {
      const k = `${Math.min(a!, b!)},${Math.max(a!, b!)}`;
      use.set(k, (use.get(k) ?? 0) + 1);
    }
  return [...use.values()];
};

describe('coarsen', () => {
  const big = ball(80, 40);
  it('starts from a closed ball', () => {
    expect(big.indices!.length / 3).toBe(2 * 80 * 39);
    expect(edgeUse(big).every((n) => n === 2)).toBe(true);
  });
  it('leaves a small mesh alone', () => {
    expect(coarsen(big, 2 * 80 * 39)).toBe(big);
  });
  it.each([1500, 900, 400, 150])('stays under %d triangles and leaves no hole', (max) => {
    const c = coarsen(big, max);
    expect(c.indices!.length / 3).toBeLessThanOrEqual(max);
    // an edge with one triangle is the rim of a hole
    expect(edgeUse(c).filter((n) => n < 2)).toEqual([]);
    // it is still a ball of the same size
    for (let i = 0; i < c.positions.length; i += 3) {
      const r = Math.hypot(c.positions[i]!, c.positions[i + 1]!, c.positions[i + 2]!);
      expect(r).toBeGreaterThan(0.8);
      expect(r).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
  it('stays under the smallest budget that a scene hands out', () => {
    expect(coarsen(big, 24).indices!.length / 3).toBeLessThanOrEqual(24);
  });
  it('never makes a small layer vanish', () => {
    // a narrow ribbon of 13 quads: 26 triangles, just over the least budget
    const positions = Array.from({ length: 14 }, (_, i) => [i, 0, 0, i, 0.4, 0]).flat();
    const indices = Array.from({ length: 13 }, (_, i) => [
      2 * i,
      2 * i + 2,
      2 * i + 3,
      2 * i,
      2 * i + 3,
      2 * i + 1,
    ]).flat();
    const c = coarsen({ kind: 'mesh', positions, indices, color: 'orange', group: 'slice' }, 24);
    expect(c.indices!.length / 3).toBeGreaterThan(0);
  });
  it('keeps the colour range of the whole surface', () => {
    const values = Array.from({ length: big.positions.length / 3 }, (_, i) => big.positions[3 * i + 2]!);
    const c = coarsen({ ...big, values, colormap: 'diverging' }, 400);
    expect(c.values).toHaveLength(c.positions.length / 3);
    expect(c.range![0]).toBeCloseTo(-1, 9);
    expect(c.range![1]).toBeCloseTo(1, 9);
  });
  it('is what a still with a triangle budget is drawn with', () => {
    const f = frame({ ...big, outline: false });
    const view = fitView([{ frame: f }], 'iso', SIZE);
    const n = drawScene(f, { ...SIZE, view, maxTriangles: 900 }).length;
    expect(n).toBeLessThanOrEqual(900);
    expect(n).toBeGreaterThan(200);
  });
});

describe('shadeHex', () => {
  it('goes from black over the colour itself to white', () => {
    expect(shadeHex('#c4472b', 0)).toBe('#000000');
    expect(shadeHex('#c4472b', 1)).toBe('#c4472b');
    expect(shadeHex('#c4472b', 2)).toBe('#ffffff');
    expect(shadeHex('#804020', 0.5)).toBe('#402010');
  });
  it('stays a colour outside its range', () => {
    expect(shadeHex('#c4472b', -1)).toBe('#000000');
    expect(shadeHex('#c4472b', 9)).toBe('#ffffff');
  });
});
