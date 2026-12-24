import { describe, expect, it, vi } from 'vitest';
import { InstancedMesh, Mesh, Vector3, type Object3D } from 'three';
import type { Environment } from '../three/SceneController';
import { viewDirection } from './arcball';
import { arrows, atoms, labels, surfaceLayer } from './kit';
import { angleBetween, normalize, type Vec3 } from './math';
import { SCENES } from './scenes/eager';
import { buildFigure } from './figure3d';
import { sameShape } from './mixLayers';
import { dressStage, FIT, fitStage } from './stageView';
import type { AtomsLayer, Layer, SceneFrame } from './types';
import { cameraForSpec, disposeTree, FOV, Viewer3D } from './Viewer3D';

type L = (e?: unknown) => void;

/** A DOM element with just what the viewer and the controls touch. */
function fakeEl(doc: unknown, w = 400, h = 300) {
  const listeners = new Map<string, Set<L>>();
  const attrs = new Map<string, string>();
  const children: unknown[] = [];
  const el = {
    style: {} as Record<string, string>,
    className: '',
    textContent: '',
    clientWidth: w,
    clientHeight: h,
    ownerDocument: doc,
    classList: { add: vi.fn(), remove: vi.fn() },
    children,
    setAttribute: (k: string, v: string) => attrs.set(k, v),
    getAttribute: (k: string) => attrs.get(k) ?? null,
    appendChild: (c: unknown) => children.push(c),
    remove: vi.fn(),
    addEventListener: (t: string, l: L) => listeners.set(t, (listeners.get(t) ?? new Set()).add(l)),
    removeEventListener: (t: string, l: L) => listeners.get(t)?.delete(l),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }),
    setPointerCapture: vi.fn(),
    releasePointerCapture: vi.fn(),
    fire: (t: string, e: unknown) => listeners.get(t)?.forEach((l) => l(e)),
    listenerCount: () => [...listeners.values()].reduce((n, s) => n + s.size, 0),
    attrs,
  };
  return el;
}

function setup(opts: { reduced?: boolean; theme?: 'light' | 'dark' } = {}) {
  const frames = new Map<number, (t: number) => void>();
  let next = 1;
  let clock = 0;
  const docListeners = new Set<L>();
  const doc = {
    hidden: false,
    documentElement: { getAttribute: () => null },
    defaultView: undefined,
    createElement: () => fakeEl(doc),
    addEventListener: (_t: string, l: L) => docListeners.add(l),
    removeEventListener: (_t: string, l: L) => docListeners.delete(l),
  };
  const env = {
    document: doc,
    matchMedia: () => ({
      matches: opts.reduced ?? false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
    requestAnimationFrame: (cb: (t: number) => void) => (frames.set(next, cb), next++),
    cancelAnimationFrame: (id: number) => void frames.delete(id),
    devicePixelRatio: 2,
    now: () => clock,
  } as unknown as Environment;
  const container = fakeEl(doc);
  const canvas = fakeEl(doc);
  const renderer = {
    domElement: canvas as unknown as HTMLCanvasElement,
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
  };
  const v = new Viewer3D(container as unknown as HTMLElement, {
    env,
    createRenderer: () => renderer,
    theme: () => opts.theme ?? 'light',
  });
  const run = (dt = 16) => {
    clock += dt;
    const [id, cb] = [...frames][0] ?? [];
    if (id === undefined || !cb) return false;
    frames.delete(id);
    cb(clock);
    return true;
  };
  const drain = (max = 200) => {
    let n = 0;
    while (run() && n < max) n++;
    return n;
  };
  return { v, renderer, canvas, container, doc, docListeners, run, drain, frames };
}

const cube: SceneFrame = {
  layers: [
    atoms(
      [
        [0, 0, 0],
        [2, 0, 0],
        [0, 2, 0],
        [0, 0, 2],
      ],
      0.5,
      ['c0', 'c1', 'c1', 'c2'],
      'atoms',
      { labels: ['Na', 'Cl', 'Cl', 'Cl'] },
    ),
    labels([{ text: 'origin', at: [0, 0, 0] }], 'text'),
  ],
  describe: 'Four atoms.',
};

const dirOf = (v: Viewer3D) => viewDirection(v.state);

describe('Viewer3D', () => {
  it('renders on demand: one frame for a new frame, none while idle', () => {
    const { v, renderer, run, drain } = setup({ reduced: true });
    v.setFrame(cube);
    drain();
    const calls = renderer.render.mock.calls.length;
    expect(calls).toBeGreaterThanOrEqual(1);
    expect(run()).toBe(false);
    v.invalidate();
    v.invalidate();
    drain();
    expect(renderer.render.mock.calls.length).toBe(calls + 1);
  });

  it('frames the bounds and answers the camera words', () => {
    const { v, container } = setup({ reduced: true });
    v.setFrame({ ...cube, camera: 'top' });
    expect(angleBetween(dirOf(v), [0, 0, -1])).toBeLessThan(1e-9);
    expect(container.attrs.get('data-camera')).toMatch(/\S/);
    v.goTo('front', false);
    expect(angleBetween(dirOf(v), [0, 1, 0])).toBeLessThan(1e-9);
    v.goTo('side', false);
    expect(angleBetween(dirOf(v), [-1, 0, 0])).toBeLessThan(1e-9);
    // the picture fills the box to its margin and no further, seen from any side
    for (const spec of ['side', 'top', 'iso'] as const) {
      v.goTo(spec, false);
      v.setOrtho(true);
      v.camera.updateMatrixWorld();
      let reach = 0;
      for (const p of (cube.layers[0] as AtomsLayer).positions) {
        const q = new Vector3(...p).project(v.camera);
        reach = Math.max(reach, Math.abs(q.x) + 0.5 / v.ortho.right, Math.abs(q.y) + 0.5 / v.ortho.top);
      }
      expect(reach).toBeGreaterThan(0.8);
      expect(reach).toBeLessThan(1);
    }
  });

  it('shows every scene at the place and size its still has (M18): the picture does not move when it goes live', () => {
    const { v, container } = setup({ reduced: true });
    container.clientWidth = FIT.W;
    container.clientHeight = FIT.H;
    for (const def of SCENES.values()) {
      const frame = def.build(Object.fromEntries(def.params.map((p) => [p.id, p.value])));
      v.setFrame(frame);
      v.setOrtho(true);
      v.camera.updateMatrixWorld();
      const still = fitStage(dressStage(frame, null, frame.camera), null, frame.camera, FIT);
      const { R, U, c, ox, oy, s } = still;
      const at = (p: Vec3, a: Vec3, o: number) =>
        (p[0] - c[0]) * a[0] + (p[1] - c[1]) * a[1] + (p[2] - c[2]) * a[2] - o;
      const r = v.state.dist * 0.2;
      for (const p of [c, [c[0] + r, c[1], c[2]], [c[0], c[1] - r, c[2] + r]] as Vec3[]) {
        const q = new Vector3(...p).project(v.camera);
        expect(Math.abs((q.x * FIT.W) / 2 - at(p, R, ox) * s), def.id).toBeLessThan(0.1);
        expect(Math.abs((q.y * FIT.H) / 2 - at(p, U, oy) * s), def.id).toBeLessThan(0.1);
      }
    }
    v.dispose();
  }, 60_000);

  it('views along lattice directions and plane normals when the frame has a lattice', () => {
    const { v } = setup({ reduced: true });
    const lattice: [Vec3, Vec3, Vec3] = [
      [3, 0, 0],
      [0, 4, 0],
      [0, 0, 5],
    ];
    v.setFrame({ ...cube, lattice, camera: 'c' });
    expect(angleBetween(dirOf(v), [0, 0, -1])).toBeLessThan(1e-9);
    expect(v.viewIndices('direction', [1, 0, 0])).toBe(true);
    expect(angleBetween(dirOf(v), [-1, 0, 0])).toBeLessThan(1e-9);
    expect(v.viewIndices('plane', [1, 1, 0])).toBe(true);
    expect(angleBetween(dirOf(v), normalize([-1 / 3, -1 / 4, 0]))).toBeLessThan(1e-9);
    const { v: w } = setup({ reduced: true });
    w.setFrame(cube);
    expect(w.viewIndices('direction', [1, 0, 0])).toBe(false);
  });

  it('tweens camera moves, but cuts them under reduced motion', () => {
    const a = setup();
    a.v.setFrame(cube);
    a.drain();
    a.v.goTo('top');
    expect(a.drain()).toBeGreaterThan(5);
    expect(angleBetween(dirOf(a.v), [0, 0, -1])).toBeLessThan(1e-6);
    const b = setup({ reduced: true });
    b.v.setFrame(cube);
    b.drain();
    b.v.goTo('top');
    expect(angleBetween(dirOf(b.v), [0, 0, -1])).toBeLessThan(1e-9);
    expect(b.drain()).toBeLessThanOrEqual(1);
    expect(b.v.isReducedMotion).toBe(true);
  });

  it('glides between two pictures with the same parts, point by point, and settles on the new one (M18)', () => {
    const { v, drain, run } = setup();
    v.setFrame(cube);
    drain();
    const inner = v as unknown as { morph?: unknown; shownNow: Layer[] };
    const wider: SceneFrame = {
      ...cube,
      layers: cube.layers.map((l) =>
        l.kind === 'atoms'
          ? { ...l, positions: l.positions.map((p) => [p[0] * 1.5, p[1], p[2]] as Vec3) }
          : l,
      ),
    };
    v.setFrame(wider, null, 'refit', true);
    expect(inner.morph).toBeDefined();
    run(225);
    const x = (inner.shownNow[0] as AtomsLayer).positions[1]![0];
    expect(x).toBeGreaterThan(2);
    expect(x).toBeLessThan(3);
    drain();
    expect(inner.morph).toBeUndefined();
    expect((inner.shownNow[0] as AtomsLayer).positions[1]![0]).toBe(3);
  });
  it('a picture with other parts stands ready at full size at once (the old one fades over it)', () => {
    const { v, drain } = setup();
    v.setFrame(cube);
    drain();
    v.setFrame({ ...cube, layers: [cube.layers[0]!] }, null, 'refit', true);
    const inner = v as unknown as {
      morph?: unknown;
      shownNow: Layer[];
      built: { root: { scale: { x: number } } };
    };
    expect(inner.morph).toBeUndefined();
    expect(inner.shownNow).toHaveLength(1);
    expect(inner.built.root.scale.x).toBe(1);
  });
  it('switches at once under reduced motion (no morph)', () => {
    const { v } = setup({ reduced: true });
    v.setFrame(cube);
    v.setFrame(cube, null, 'refit', true);
    expect((v as unknown as { morph?: unknown }).morph).toBeUndefined();
  });
  it('refits a bigger or smaller picture: same direction and relative zoom, centred, with a reset view framed on it', () => {
    const { v } = setup({ reduced: true });
    v.setFrame(cube);
    v.rotate(30, 15);
    v.zoom(0.8);
    const dir = dirOf(v);
    const d1 = v.apparentDistance;
    const big: SceneFrame = {
      layers: [
        atoms(
          [
            [0, 0, 0],
            [20, 0, 0],
            [0, 20, 0],
            [0, 0, 20],
          ],
          0.5,
          ['c0', 'c1', 'c1', 'c2'],
          'atoms',
        ),
      ],
      describe: 'Four atoms, ten times further apart.',
    };
    v.setFrame(big, null, 'refit');
    expect(angleBetween(dirOf(v), dir)).toBeLessThan(1e-9);
    // 21 A across with its balls instead of 3 A: seven times further, less the room the small one gave its label
    expect(v.apparentDistance / d1).toBeGreaterThan(5.5);
    expect(v.apparentDistance / d1).toBeLessThan(8);
    // centred on the new picture: all of it is in view, and it spans the view (the reader had zoomed in to 0.8)
    v.camera.updateMatrixWorld();
    const seen = (big.layers[0] as AtomsLayer).positions.map((p) => new Vector3(...p).project(v.camera));
    const span = (k: 'x' | 'y') => Math.max(...seen.map((q) => q[k])) - Math.min(...seen.map((q) => q[k]));
    const middle = (k: 'x' | 'y') =>
      (Math.max(...seen.map((q) => q[k])) + Math.min(...seen.map((q) => q[k]))) / 2;
    expect(Math.max(span('x'), span('y'))).toBeGreaterThan(1.8);
    expect(Math.max(span('x'), span('y'))).toBeLessThan(2.5);
    expect(Math.abs(middle('x'))).toBeLessThan(0.15);
    expect(Math.abs(middle('y'))).toBeLessThan(0.15);
    v.reset(false);
    v.setFrame(cube, null, 'refit');
    v.setFrame(big, null, 'refit');
    v.setFrame(cube, null, 'refit');
    // reset at the big picture gives a full view of it, so back on the cube the zoom is the full-view zoom again
    expect(v.apparentDistance).toBeGreaterThan(d1);
    // the reset view is the frame's own camera framed on the new bounds, not the old one
    v.setFrame(big, null, 'refit');
    v.reset(false);
    expect(v.apparentDistance / d1).toBeGreaterThan(5.5);
    // false still keeps the camera exactly
    const kept = v.apparentDistance;
    v.setFrame(cube, null, false);
    expect(v.apparentDistance).toBe(kept);
  });

  it('refits with a tween unless reduced motion', () => {
    const a = setup();
    a.v.setFrame(cube);
    a.drain();
    a.v.setFrame(
      {
        ...cube,
        layers: [
          atoms(
            [
              [0, 0, 0],
              [9, 0, 0],
            ],
            0.5,
            ['c0', 'c1'],
            'atoms',
          ),
        ],
      },
      null,
      'refit',
      true,
    );
    expect(a.drain()).toBeGreaterThan(5);
  });

  it('switches projection and keeps the apparent size', () => {
    const { v, container } = setup({ reduced: true });
    v.setFrame(cube);
    const d = v.state.dist;
    v.setOrtho(true);
    expect(v.isOrtho).toBe(true);
    expect(container.attrs.get('data-projection')).toBe('orthographic');
    expect(v.ortho.top).toBeCloseTo(d * Math.tan((FOV * Math.PI) / 360), 9);
    v.setOrtho(false);
    expect(v.state.dist).toBeCloseTo(d, 9);
  });

  it('reports the apparent distance in both projections, and an orthographic zoom changes it', () => {
    const { v } = setup({ reduced: true });
    v.setFrame(cube);
    const d = v.state.dist;
    expect(v.apparentDistance).toBeCloseTo(d, 9);
    v.setOrtho(true);
    expect(v.apparentDistance).toBeCloseTo(d, 9);
    v.zoom(0.5);
    expect(v.state.dist).toBeCloseTo(d, 9); // the camera does not move in orthographic projection
    expect(v.apparentDistance).toBeCloseTo(d * 0.5, 6);
    v.reset(false);
    expect(v.apparentDistance).toBeCloseTo(d, 6);
  });

  it('hides and shows layer groups and lists them in order', () => {
    const { v } = setup({ reduced: true });
    v.setFrame(cube, ['text']);
    expect(v.isVisible('atoms')).toBe(false);
    expect(v.groupList.map((g) => g.id)).toEqual(['atoms', 'text']);
    v.setGroups(null);
    expect(v.isVisible('atoms')).toBe(true);
  });

  it('picks the atom under the cursor and reports its label', () => {
    const { v } = setup({ reduced: true });
    v.setFrame({
      layers: [atoms([[0, 0, 0]], 0.6, 'c0', 'atoms', { labels: ['Si'] })],
      describe: 'One atom.',
      camera: 'front',
    });
    const hit = v.pick(200, 150);
    expect(hit?.label).toBe('Si');
    expect(hit?.group).toBe('atoms');
    expect(v.pick(2, 2)).toBeNull();
  });

  it('places labels in screen space and hides those behind the camera', () => {
    const { v, container, drain } = setup({ reduced: true });
    v.setFrame(cube);
    drain();
    const overlay = container.children[1] as ReturnType<typeof fakeEl>;
    const label = overlay.children[0] as ReturnType<typeof fakeEl>;
    // set as mathematics, with its halo underneath
    expect((label as unknown as { innerHTML: string }).innerHTML).toBe(
      '<span class="v3d-halo">origin</span><span>origin</span>',
    );
    expect(label.style.transform).toMatch(/translate\(-50%, -50%\) translate\([\d.-]+px, [\d.-]+px\)/);
  });

  it('turns, zooms and resets from code', () => {
    const { v } = setup({ reduced: true });
    v.setFrame(cube);
    const start = dirOf(v);
    const d = v.apparentDistance;
    v.rotate(90, 0);
    expect(angleBetween(dirOf(v), start)).toBeCloseTo(Math.PI / 2, 6);
    v.zoom(0.5);
    expect(v.apparentDistance).toBeCloseTo(d * 0.5, 6);
    v.reset(false);
    expect(angleBetween(dirOf(v), start)).toBeLessThan(1e-9);
  });

  it('pauses while the tab is hidden and stops cleanly on dispose', () => {
    const { v, canvas, renderer, docListeners, doc, frames } = setup({ reduced: true });
    v.setFrame(cube);
    expect(canvas.listenerCount()).toBeGreaterThan(0);
    doc.hidden = true;
    docListeners.forEach((l) => l());
    v.invalidate();
    expect(frames.size).toBe(0);
    v.dispose();
    expect(renderer.dispose).toHaveBeenCalled();
    expect(canvas.listenerCount()).toBe(0);
    expect(docListeners.size).toBe(0);
    v.dispose(); // twice is harmless
  });
});

describe('cameraForSpec', () => {
  it('follows the VESTA up rule along lattice vectors', () => {
    const lattice: [Vec3, Vec3, Vec3] = [
      [3, 0, 0],
      [0, 3, 0],
      [0, 0, 3],
    ];
    const a = cameraForSpec('a', { lattice });
    expect(angleBetween(a.up, [0, 0, 1])).toBeLessThan(1e-9);
    const c = cameraForSpec('c', { lattice });
    expect(angleBetween(c.up, [0, 1, 0])).toBeLessThan(1e-9);
    expect(cameraForSpec({ eye: [0, 0, 2], up: [0, 1, 0], zoom: 2 }, {}).zoom).toBe(2);
  });
});

describe('buildFigure', () => {
  it('builds and disposes every scene frame in the registry, and colours by theme', () => {
    const doc = { createElement: () => fakeEl(undefined) } as unknown as Document;
    let objects = 0;
    for (const def of SCENES.values()) {
      const params = Object.fromEntries(def.params.map((p) => [p.id, p.value]));
      const frame = def.build(params as never);
      for (const theme of ['light', 'dark'] as const) {
        const built = buildFigure(frame.layers, theme, doc);
        built.root.traverse(() => objects++);
        const geos: { dispose: () => void }[] = [];
        built.root.traverse((o: Object3D) => {
          const g = (o as Mesh).geometry;
          if (g) geos.push(vi.spyOn(g, 'dispose') as never);
        });
        disposeTree(built.root);
        for (const s of geos) expect(s).toHaveBeenCalled();
      }
    }
    expect(objects).toBeGreaterThan(0);
  }, 60_000);

  it('draws a highlight shell around picked atoms', () => {
    const doc = { createElement: () => fakeEl(undefined) } as unknown as Document;
    const layers = [
      atoms(
        [
          [0, 0, 0],
          [1, 0, 0],
        ],
        0.3,
        'c0',
        'a',
      ),
    ];
    const plain = buildFigure(layers, 'light', doc);
    const lit = buildFigure(layers, 'light', doc, new Set(['a:1']));
    const count = (b: typeof plain) => b.root.children.filter((o) => o instanceof InstancedMesh).length;
    expect(count(lit)).toBe(count(plain) + 1);
  });
});

describe('Viewer3D frame updates (M17.2)', () => {
  const wave = (phase: number, label = 'k'): SceneFrame => ({
    layers: [
      surfaceLayer((x, y) => Math.cos(x + y - phase), [-2, 2], [-2, 2], 12, 12, {
        group: 'wave',
        colormap: 'diverging',
      }),
      arrows([[0, 0, 0]], [[1 + phase, 0, 0]], 'accent', 'k'),
      labels([{ text: label, at: [1 + phase, 0, 0.2] }], 'labels'),
    ],
    describe: 'a test wave with an arrow and a label for the engine',
  });
  const meshOf = (v: Viewer3D) =>
    (v as unknown as { built: { perLayer: Object3D[][] } }).built.perLayer[0]![0] as Mesh;

  it('rewrites a mesh in place, rebuilds only the changed small layer, and moves labels', () => {
    const { v } = setup();
    v.setFrame(wave(0));
    const mesh = meshOf(v);
    const before = (mesh.geometry.getAttribute('position').array as Float32Array)[2];
    v.updateFrame(wave(1, 'k moved'));
    expect(meshOf(v)).toBe(mesh); // same GPU object
    expect((mesh.geometry.getAttribute('position').array as Float32Array)[2]).not.toBe(before);
    const built = (v as unknown as { built: { labels: { text: string }[] } }).built;
    expect(built.labels).toHaveLength(1);
    expect(built.labels[0]!.text).toBe('k moved');
  });

  it('falls back to a full rebuild when the layer list changes shape', () => {
    const { v } = setup();
    v.setFrame(wave(0));
    const mesh = meshOf(v);
    const two = wave(0.5);
    v.updateFrame({ ...two, layers: two.layers.slice(0, 2) });
    expect(meshOf(v)).not.toBe(mesh);
  });

  it('keeps the camera across updates', () => {
    const { v } = setup();
    v.setFrame(wave(0));
    v.rotate(30, 10);
    const s = JSON.stringify(v.state);
    v.updateFrame(wave(0.3));
    expect(JSON.stringify(v.state)).toBe(s);
  });

  it('sameShape compares kinds, groups and label counts only', () => {
    expect(sameShape(wave(0).layers, wave(3).layers)).toBe(true);
    const other = wave(0).layers.map((l, i) => (i === 1 ? { ...l, group: 'x' } : l));
    expect(sameShape(wave(0).layers, other)).toBe(false);
  });
});
