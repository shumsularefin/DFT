// The live view paints with the rules of the still (M18): the same light and shade, widths and arrow heads.
import { describe, expect, it } from 'vitest';
import { InstancedMesh, Mesh, ShaderMaterial, type Object3D } from 'three';
import { drawScene, shadeHex, type View } from '../figure/space';
import { buildFigure, newShared } from './figure3d';
import { arrows, atoms, curve, labels, lines, sphereLayer, surfaceLayer } from './kit';
import { dot, normalize, type Vec3 } from './math';
import { canMix, mixLayers, sameLayer } from './mixLayers';
import { posterSurface, SHADE, smoothNormals, triangleCount, trianglesOf } from './posterMesh';
import { arrowPx, curvePx, labelText, linePx, prepareStage, thinPoints } from './stageView';
import type { AtomsLayer, Color, Layer, LinesLayer, MeshLayer } from './types';

const S = 40;
const view: View = {
  R: [1, 0, 0],
  U: [0, 1, 0],
  E: [0, 0, 1],
  c: [0, 0, 0],
  ox: 0,
  oy: 0,
  s: S,
};
const draw = (l: Layer) => drawScene({ layers: [l], describe: '' }, { W: 400, H: 300, view });
const doc = {
  createElement: () => ({ style: {}, className: '', innerHTML: '' }),
} as unknown as Document;
const build = (l: Layer, unit = 1 / S) => buildFigure([l], 'light', doc, new Set(), unit);
const uniform = (o: Object3D, name: string) => ((o as Mesh).material as ShaderMaterial).uniforms[name]!.value;

describe('the live view follows the figure engine', () => {
  it('shades a face as the still does: the constants in the shader are those of the engine', () => {
    for (const n of [
      [0, 0, 1],
      [0.5, 0.2, 1],
      [-0.4, 0.8, 0.7],
      [0.9, -0.3, 0.4],
    ] as Vec3[]) {
      const m = normalize(n);
      const u = normalize([m[2], 0, -m[0]]);
      const v: Vec3 = [m[1] * u[2] - m[2] * u[1], m[2] * u[0] - m[0] * u[2], m[0] * u[1] - m[1] * u[0]];
      const face: MeshLayer = {
        kind: 'mesh',
        group: 'f',
        positions: [0, 0, 0, ...u, ...v],
        color: '#336699',
        outline: false,
      };
      const k = SHADE.dark + SHADE.span * Math.max(0, dot(m, SHADE.light));
      expect(draw(face)[0]!.fill).toBe(shadeHex('#336699', k));
      const [mesh] = build(face).perLayer[0]!;
      const code = ((mesh as Mesh).material as ShaderMaterial).fragmentShader;
      expect(code).toContain(SHADE.dark.toFixed(5));
      expect(code).toContain(SHADE.light.map((x) => x.toFixed(5)).join(', '));
      expect(uniform(mesh!, 'uColor').toArray()).toEqual([0.2, 0.4, 0.6]);
    }
  });

  it('gives lines, curves and arrows the widths of the still', () => {
    const seg: [Vec3, Vec3][] = [
      [
        [0, 0, 0],
        [1, 0, 0],
      ],
    ];
    for (const l of [
      lines(seg),
      lines(seg, 'ink'),
      lines(seg, 'ink', 'l', { px: 3 }),
      lines(seg, 'ink', 'l', { tube: 0.05 }),
      lines(seg, 'ink', 'l', { tube: 2 }),
    ])
      expect(draw(l)[0]!.w, JSON.stringify(l)).toBe(linePx(l, S));
    for (const o of [{}, { px: 4 }, { tube: 0.04 }, { tube: 1 }]) {
      const c = curve(seg[0]!, 'pos', 'c', o);
      expect(draw(c)[0]!.w).toBe(curvePx(c, S));
    }
    for (const len of [0.1, 0.5, 2, 6])
      for (const o of [{}, { thickness: 0.02 }, { px: 5 }]) {
        const a = arrows([[0, 0, 0]], [[len, 0, 0]], 'pos', 'a', o);
        const px = arrowPx(a, len * S)!;
        const [shaft, head] = draw(a);
        expect(shaft!.w).toBe(px.shaft);
        const p = (head as { p: number[] }).p;
        expect(p[2]! - p[0]!).toBeCloseTo(Math.min(px.head, 0.8 * len * S), 9);
        expect(Math.abs(p[1]! - p[5]!)).toBeCloseTo(2 * 0.42 * px.head, 9);
      }
    expect(arrowPx(arrows([], [], 'pos'), 1)).toBeNull();
  });

  it('follows the page theme for tones, and keeps surfaces in their own light', () => {
    const at = (l: Layer, theme: 'light' | 'dark') =>
      uniform(buildFigure([l], theme, doc).perLayer[0]![0]!, 'uColor').toArray();
    const ball = atoms([[0, 0, 0]], 1, 'teal');
    expect(at(ball, 'light')).not.toEqual(at(ball, 'dark'));
    const globe = sphereLayer([0, 0, 0], 1, { color: 'teal' });
    expect(at(globe, 'light')).toEqual(at(globe, 'dark'));
  });

  it('shares one set of view values between all materials', () => {
    const shared = newShared();
    const b = buildFigure(
      [atoms([[0, 0, 0]], 1, 'teal'), lines([[[0, 0, 0], [1, 0, 0]]])], // prettier-ignore
      'light',
      doc,
      new Set(),
      0.02,
      shared,
    );
    b.root.traverse((o) => {
      if (o instanceof Mesh || o instanceof InstancedMesh)
        expect((o.material as ShaderMaterial).uniforms.uPx).toBe(shared.uPx);
    });
  });
});

describe('surfaces of the still', () => {
  const globe = sphereLayer([0, 0, 0], 2, { color: 'teal', segments: 40 });
  it('thins a ball without denting it: kept corners stay on it, their light is that of the full ball', () => {
    const out = posterSurface(globe, view, 400);
    const faces = out.filter((l): l is MeshLayer => l.kind === 'mesh');
    const n = faces.reduce((t, l) => t + triangleCount(l), 0);
    expect(n).toBeGreaterThan(150);
    expect(n).toBeLessThanOrEqual(400);
    for (let i = 0; i < faces[0]!.positions.length; i += 3)
      expect(Math.hypot(...faces[0]!.positions.slice(i, i + 3))).toBeCloseTo(2, 9);
    const N = smoothNormals(globe.positions, trianglesOf(globe), false)!;
    for (let i = 0; i < N.length; i += 303)
      expect(
        Math.abs(dot(N.slice(i, i + 3) as Vec3, normalize(globe.positions.slice(i, i + 3) as Vec3))),
      ).toBeGreaterThan(0.995);
    // its rim is a ring of ink at the edge of the disc
    const rim = out.find((l): l is LinesLayer => l.kind === 'lines')!;
    for (const [a] of rim.segments) expect(Math.hypot(a[0], a[1])).toBeGreaterThan(1.6);
  });
  it('thins a graph to a coarser grid that keeps its corners, values and colour range', () => {
    const l = surfaceLayer((x, y) => x * y, [-1, 1], [-1, 1], 60, 60);
    const [m] = posterSurface(l, view, 500) as [MeshLayer];
    expect(triangleCount(m)).toBeLessThanOrEqual(560);
    expect(m.range).toEqual([-1, 1]);
    expect(m.positions.slice(0, 2)).toEqual([-1, -1]);
    expect(m.positions.slice(-3)).toEqual([1, 1, 1]);
  });
  it('leaves the flat faces of a box alone', () => {
    const box = [0, 1, 2, 0, 2, 3, 0, 4, 1, 1, 4, 5];
    const P = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1];
    expect(smoothNormals(P, box, false)).toBeNull();
  });
});

describe('the dressed frame', () => {
  it('sets labels as they are printed in a book', () => {
    expect(labelText('x1 (electron 1)')).toBe('x_1 (electron 1)');
    expect(labelText('a = 5.64 A')).toBe('a = 5.64 Å');
    expect(labelText('n = 10^-2.0')).toBe('n = 10^{-2.0}');
    expect(labelText('Na 1')).toBe('Na 1');
    expect(labelText('CH4 at 300 K')).toBe('CH4 at 300 K');
    expect(labelText('b3/2')).toBe('b_3/2');
    expect(labelText('2a1 + 2a3: 11.05 A')).toBe('2a_1 + 2a_3: 11.05 Å');
    expect(labelText('V/V0 - 1')).toBe('V/V_0 - 1');
    expect(labelText('omega / sqrt(K/m1)')).toBe('omega / √(K/m_1)');
    expect(labelText('Gx')).toBe('G_x');
    expect(labelText('Cu d_x2-y2 (e_g)')).toBe('Cu d_{x²-y²} (e_g)');
    expect(labelText('EDIFF = 1E-3')).toBe('EDIFF = 1E-3');
    expect(labelText('1e-3 t')).toBe('10^-3 t');
    expect(labelText('NdCuO3, A2BC, Cu3+')).toBe('NdCuO₃, A₂BC, Cu³⁺');
    expect(labelText('E_U (eV, x4)')).toBe('E_U (eV, × 4)');
    expect(labelText('n(x1) on the wall')).toBe('n(x_1) on the wall');
    expect(labelText('V/V0 - 1 (x 40)')).toBe('V/V_0 - 1 (× 40)');
    // the star of a VASP list is a star, not a sign for bold type
    expect(labelText('MAGMOM = 2*0 3 -3 6*0')).toBe('MAGMOM = 2∗0 3 -3 6∗0');
    // names stay names
    for (const t of ['MP2', 'CCSD(T)', '2 SCF', '4_3 screw axis', 'r = 2 a0', 'd8, S = 1'])
      expect(labelText(t).replace('a_0', 'a0')).toBe(t);
  });
  it('draws wire balls as glass and nearly solid surfaces as solid', () => {
    const f = prepareStage({
      layers: [
        sphereLayer([0, 0, 0], 1, { wireframe: true, opacity: 0.9 }),
        sphereLayer([0, 0, 0], 1, { opacity: 0.9 }),
      ],
      describe: '',
    });
    expect(f.layers.map((l) => (l as MeshLayer).opacity)).toEqual([0.2, 1]);
    expect(f.layers.some((l) => (l as MeshLayer).wireframe)).toBe(false);
  });
  it('thins a cloud evenly and keeps colours beside their points', () => {
    const P = Array.from({ length: 1000 }, (_, i): Vec3 => [i, 0, 0]);
    const color = P.map((_, i): Color => (i % 2 ? 'pos' : 'neg'));
    const f = thinPoints(
      { layers: [{ kind: 'points', group: 'p', positions: P, color, size: 1 }], describe: '' },
      300,
    );
    const l = f.layers[0] as Extract<Layer, { kind: 'points' }>;
    expect(l.positions.length).toBe(300);
    l.positions.forEach((p, i) => expect((l.color as Color[])[i]).toBe(p[0] % 2 ? 'pos' : 'neg'));
  });
});

describe('gliding between two pictures', () => {
  const a: Layer[] = [atoms([[0, 0, 0]], 1, 'teal'), labels([{ text: 'x', at: [0, 0, 0] }])];
  const b: Layer[] = [atoms([[2, 0, 4]], 2, 'teal'), labels([{ text: 'x', at: [0, 2, 0] }])];
  it('goes straight from the old place to the new one', () => {
    expect(canMix(a, b)).toBe(true);
    const m = mixLayers(a, b, 0.5);
    expect((m[0] as AtomsLayer).positions).toEqual([[1, 0, 2]]);
    expect((m[0] as AtomsLayer).radius).toBe(1.5);
    expect(mixLayers(a, b, 1)).toEqual(b);
  });
  it('refuses pictures with other parts, colours or words', () => {
    expect(canMix(a, [a[0]!])).toBe(false);
    expect(canMix(a, [{ ...(b[0] as AtomsLayer), color: 'pos' }, b[1]!])).toBe(false);
    expect(canMix(a, [b[0]!, labels([{ text: 'y', at: [0, 0, 0] }])])).toBe(false);
  });
  it('knows a layer that did not change', () => {
    expect(sameLayer(a[0]!, structuredClone(a[0]!))).toBe(true);
    expect(sameLayer(a[0]!, b[0]!)).toBe(false);
  });
});
