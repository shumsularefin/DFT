// The live view in the look of the drawn figures (M18, D-182). The still of a stage is painted flat by the figure engine
// (figure/space.ts); these materials paint the same picture on the GPU: the same shade rule in the same screen-fixed
// light, balls with the same rim and highlights, ink edges and lines with a width in pixels. No scene lights are used, so
// a tone on the canvas is the tone in the SVG. Studio, the Material Builder and the tools keep the VESTA look
// (three/vestaStyle.ts), which this file does not touch.
import {
  BufferGeometry,
  DoubleSide,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  type Object3D,
} from 'three';
import { mathHtml } from '../figure/mathtext';
import type { Vec3 } from './math';
import { colormap, hexToRgb01, resolveColor, textColor, type Theme } from './palette3d';
import { CREASE, SHADE, smoothNormals, triangleCount, trianglesOf, isGraph } from './posterMesh';
import { arrowPx, curvePx, linePx } from './stageView';
import type { Color as Tone, Layer, MeshLayer } from './types';

export interface LiveLabel {
  el: HTMLElement;
  at: Vector3;
  group: string;
  layer: number;
  text: string;
  size: number;
  anchor: 'start' | 'middle' | 'end';
  /** Names the solid that covers it, so it stays. */
  front: boolean;
}

export interface Built {
  root: Group;
  groups: Map<string, Object3D[]>;
  labels: LiveLabel[];
  pickables: Object3D[];
  /** The objects each layer made, by layer index, so one layer can be replaced alone. */
  perLayer: Object3D[][];
}

/** Values every material of one viewer shares; the viewer writes them before each frame. */
export interface Shared {
  /** Canvas size in CSS pixels. */
  uRes: { value: Vector2 };
  /** CSS pixels per scene unit at the point the view turns about. */
  uPx: { value: number };
  /** Far and near end of the scene along the line of sight (view space), for the haze of far points. */
  uZ: { value: Vector2 };
}
export const newShared = (): Shared => ({
  uRes: { value: new Vector2(1, 1) },
  uPx: { value: 40 },
  uZ: { value: new Vector2(-1, 1) },
});

const rgb = (hex: string) => ({ value: new Vector3(...hexToRgb01(hex)) });
const f = (x: number) => x.toFixed(5);

const SOLID_VERT = /* glsl */ `
varying vec3 vN;
varying float vR;
varying float vZ;
#ifdef MAPPED
attribute vec3 tint;
varying vec3 vTint;
#endif
uniform float uPx;
void main() {
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
  vR = 0.0;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
    n = mat3(instanceMatrix) * n;
    vR = length(instanceMatrix[0].xyz) * uPx;
  #endif
  #ifdef MAPPED
    vTint = tint;
  #endif
  vec4 mv = modelViewMatrix * p;
  vN = normalMatrix * n;
  vZ = mv.z;
  gl_Position = projectionMatrix * mv;
}`;

// Shade: the rule of figure/space.ts (light fixed to the screen, 0.72 in shadow, up to 14 % towards white in full light).
// A rim is where the surface turns away from the reader; fwidth makes it as wide in pixels everywhere.
const SOLID_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uInk;
uniform vec3 uPaper;
uniform float uOp;
uniform vec2 uZ;
varying vec3 vN;
varying float vR;
varying float vZ;
#ifdef MAPPED
varying vec3 vTint;
#endif
void main() {
  vec3 n = normalize(vN);
  if (n.z < 0.0) n = -n;
  vec3 c = uColor;
  float a = uOp;
  #ifdef BALL
    if (vR >= 4.0) {
      float d1 = distance(n.xy, vec2(-0.16, 0.18));
      float d2 = distance(n.xy, vec2(-0.32, 0.36));
      float s = 1.0 / vR;
      c = mix(c, vec3(1.0), 0.16 * (1.0 - smoothstep(0.72 - s, 0.72 + s, d1)));
      c = mix(c, vec3(1.0), 0.5 * (1.0 - smoothstep(0.26 - s, 0.26 + s, d2)));
    }
    if (vR > 3.0) {
      float w = clamp(vR * 0.08, 0.6, 1.4) / vR;
      float r = length(n.xy);
      float e = 0.5 / vR;
      c = mix(c, uInk, smoothstep(1.0 - w - e, 1.0 - w + e, r));
    }
  #else
    #ifndef PLAIN
      float k = ${f(SHADE.dark)} + ${f(SHADE.span)} * max(0.0, dot(n, vec3(${SHADE.light.map(f).join(', ')})));
      #ifdef MAPPED
        c = vTint;
        k = 0.9 + (k - ${f(SHADE.dark)}) * 0.3;
      #endif
      c = k <= 1.0 ? c * k : mix(c, vec3(1.0), k - 1.0);
    #endif
    #ifdef RIM
      float e = fwidth(n.z);
      float rim = 0.85 * (1.0 - smoothstep(0.7 * e, 1.7 * e, n.z));
      c = mix(c, uInk, rim);
      a = max(a, rim * (uOp < 1.0 ? 0.5 : 1.0));
    #endif
  #endif
  #ifdef HAZE
    c = mix(uPaper, c, 0.5 + 0.5 * clamp((vZ - uZ.x) / max(uZ.y - uZ.x, 1e-6), 0.0, 1.0));
  #endif
  gl_FragColor = vec4(c, a);
}`;

type Kind = 'BALL' | 'HAZE' | 'MAPPED' | 'PLAIN' | 'RIM';

function solid(shared: Shared, theme: Theme, color: string, opacity: number, kinds: Kind[]): ShaderMaterial {
  const m = new ShaderMaterial({
    uniforms: {
      ...shared,
      uColor: rgb(color),
      uInk: rgb(resolveColor('ink', theme)),
      uPaper: rgb(resolveColor('paper', theme)),
      uOp: { value: opacity },
    },
    defines: Object.fromEntries(kinds.map((k) => [k, ''])),
    vertexShader: SOLID_VERT,
    fragmentShader: SOLID_FRAG,
    side: DoubleSide,
    transparent: opacity < 1,
    depthWrite: opacity >= 1,
  });
  // faces sit a hair behind the lines drawn on them
  m.polygonOffset = true;
  m.polygonOffsetFactor = 1;
  m.polygonOffsetUnits = 1;
  return m;
}

const LINE_VERT = /* glsl */ `
attribute vec3 aA;
attribute vec3 aB;
attribute float aW;
uniform vec2 uRes;
uniform float uPx;
uniform float uWorld;
varying vec3 vP;
varying float vW;
void main() {
  vec4 a = projectionMatrix * modelViewMatrix * vec4(aA, 1.0);
  vec4 b = projectionMatrix * modelViewMatrix * vec4(aB, 1.0);
  vec2 pa = a.xy / a.w * uRes * 0.5;
  vec2 pb = b.xy / b.w * uRes * 0.5;
  vec2 d = pb - pa;
  float len = length(d);
  d = len > 1e-3 ? d / len : vec2(1.0, 0.0);
  vW = uWorld > 0.5 ? aW * uPx : aW;
  float h = vW * 0.5 + 1.0;
  float t = position.x;
  vec4 c = mix(a, b, t);
  vec2 p = mix(pa, pb, t) + d * (2.0 * t - 1.0) * h + vec2(-d.y, d.x) * position.y * h;
  vP = vec3(t < 0.5 ? -h : len + h, position.y * h, len);
  gl_Position = vec4(p / (uRes * 0.5) * c.w, c.z, c.w);
}`;
const LINE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOp;
uniform float uDash;
varying vec3 vP;
varying float vW;
void main() {
  float x = max(0.0, max(-vP.x, vP.x - vP.z));
  if (uDash > 0.5) {
    float m = mod(vP.x, 8.0);
    x = max(x, m < 4.0 ? 0.0 : min(m - 4.0, 8.0 - m));
  }
  float a = 1.0 - smoothstep(vW * 0.5 - 0.5, vW * 0.5 + 0.5, length(vec2(x, vP.y)));
  if (a < 0.02) discard;
  gl_FragColor = vec4(uColor, a * uOp);
}`;

/** One copy of a small flat shape per segment; the shader puts it in place. */
function segments(
  segs: readonly (readonly [Vec3, Vec3])[],
  width: number | number[],
  shape: number[],
): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(shape, 3));
  const A = new Float32Array(segs.length * 3);
  const B = new Float32Array(segs.length * 3);
  segs.forEach(([a, b], i) => {
    A.set(a, 3 * i);
    B.set(b, 3 * i);
  });
  const W = Float32Array.from({ length: segs.length }, (_, i) =>
    typeof width === 'number' ? width : width[i]!,
  );
  g.setAttribute('aA', new InstancedBufferAttribute(A, 3));
  g.setAttribute('aB', new InstancedBufferAttribute(B, 3));
  g.setAttribute('aW', new InstancedBufferAttribute(W, 1));
  g.instanceCount = segs.length;
  return g;
}

/** Segments with round ends and a width in pixels (`world`: in scene units, so a bond grows with its atoms). */
function lineMesh(
  shared: Shared,
  segs: readonly (readonly [Vec3, Vec3])[],
  color: string,
  width: number | number[],
  o: { dashed?: boolean; world?: boolean; opacity?: number } = {},
): Mesh {
  const g = segments(segs, width, [0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0]);
  const mesh = new Mesh(
    g,
    new ShaderMaterial({
      uniforms: {
        ...shared,
        uColor: rgb(color),
        uOp: { value: o.opacity ?? 1 },
        uDash: { value: o.dashed ? 1 : 0 },
        uWorld: { value: o.world ? 1 : 0 },
      },
      vertexShader: LINE_VERT,
      fragmentShader: LINE_FRAG,
      side: DoubleSide,
      transparent: true,
      // the soft edge of one piece must not cut the next one off
      depthWrite: false,
    }),
  );
  // the quads take their place in the shader: the box of the geometry says nothing, and glass is drawn over lines
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

// Arrow heads lie flat on the page like those of the still: a triangle at the tip that never shrinks to a sliver, filled,
// or open (paper with a coloured edge) for a spin that points down.
const HEAD_VERT = /* glsl */ `
attribute vec3 aA;
attribute vec3 aB;
attribute float aW;
uniform vec2 uRes;
uniform float uPx;
varying vec3 vE;
void main() {
  vec4 a = projectionMatrix * modelViewMatrix * vec4(aA, 1.0);
  vec4 b = projectionMatrix * modelViewMatrix * vec4(aB, 1.0);
  vec2 pa = a.xy / a.w * uRes * 0.5;
  vec2 pb = b.xy / b.w * uRes * 0.5;
  vec2 d = pb - pa;
  float len = length(d);
  d = len > 1e-3 ? d / len : vec2(0.0, 1.0);
  float full = aW * uPx;
  float h = min(full, max(len * 0.8, 0.35 * full));
  float w = full * 0.42;
  vec2 p = pb - d * h * position.x + vec2(-d.y, d.x) * w * position.y;
  // distance of this corner from the base and from the two sides, for the drawn edge
  float side = 2.0 * w * h / length(vec2(h, w));
  vE = vec3(position.x < 0.5 ? h : 0.0, position.y > 0.5 ? side : 0.0, position.y < -0.5 ? side : 0.0);
  gl_Position = vec4(p / (uRes * 0.5) * b.w, b.z, b.w);
}`;
const HEAD_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uPaper;
uniform float uOpen;
varying vec3 vE;
void main() {
  float e = min(vE.x, min(vE.y, vE.z));
  gl_FragColor = vec4(mix(uColor, uPaper, uOpen * smoothstep(1.2, 2.0, e)), 1.0);
}`;

function headMesh(
  shared: Shared,
  heads: readonly (readonly [Vec3, Vec3])[],
  size: number[],
  color: string,
  paper: string,
  open: boolean,
): Mesh {
  const g = segments(heads, size, [0, 0, 0, 1, 1, 0, 1, -1, 0]);
  const mesh = new Mesh(
    g,
    new ShaderMaterial({
      uniforms: { ...shared, uColor: rgb(color), uPaper: rgb(paper), uOpen: { value: open ? 1 : 0 } },
      vertexShader: HEAD_VERT,
      fragmentShader: HEAD_FRAG,
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -0.5;
  return mesh;
}

// The dashed ring around a singled-out atom, 4 px outside it, always facing the reader.
const RING_VERT = /* glsl */ `
uniform vec2 uRes;
uniform float uPx;
varying vec2 vQ;
varying float vR;
void main() {
  vec4 c = projectionMatrix * modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
  vR = length(instanceMatrix[0].xyz) * uPx + 4.0;
  vQ = position.xy * 2.0 * (vR + 2.0);
  gl_Position = vec4(c.xy + vQ / (uRes * 0.5) * c.w, c.z, c.w);
}`;
const RING_FRAG = /* glsl */ `
uniform vec3 uColor;
varying vec2 vQ;
varying float vR;
void main() {
  float turns = floor(vR * 6.2832 / 7.0 + 0.5);
  float on = step(fract(atan(vQ.y, vQ.x) / 6.2832 * turns), 0.55);
  float a = on * (1.0 - smoothstep(0.4, 1.3, abs(length(vQ) - vR)));
  if (a < 0.02) discard;
  gl_FragColor = vec4(uColor, a);
}`;

function byColor(n: number, color: Tone | Tone[], theme: Theme, each: (hex: string, idx: number[]) => void) {
  const groups = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const hex = resolveColor(Array.isArray(color) ? (color[i] ?? color[0]!) : color, theme);
    if (!groups.has(hex)) groups.set(hex, []);
    groups.get(hex)!.push(i);
  }
  for (const [hex, idx] of groups) each(hex, idx);
}

/** The ink edges of a surface: its creases and its open border (edges of a closed smooth surface come from its rim). */
function inkEdges(l: MeshLayer, g: BufferGeometry): [Vec3, Vec3][] {
  const n = triangleCount(l);
  if (n > 8000) return [];
  const angle = l.edges && n < 200 ? 2.6 : (Math.acos(CREASE) * 180) / Math.PI;
  const e = new EdgesGeometry(g, angle);
  const p = e.getAttribute('position').array;
  const out: [Vec3, Vec3][] = [];
  for (let i = 0; i < p.length; i += 6)
    out.push([
      [p[i]!, p[i + 1]!, p[i + 2]!],
      [p[i + 3]!, p[i + 4]!, p[i + 5]!],
    ]);
  e.dispose();
  return out;
}

function meshObjects(l: MeshLayer, theme: Theme, shared: Shared): Object3D[] {
  const mapped = !!(l.values && l.colormap);
  const graph = isGraph(l);
  const tri = trianglesOf(l);
  const N = graph ? null : smoothNormals(l.positions, tri, false);
  let g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(l.positions, 3));
  if (mapped)
    g.setAttribute('tint', new Float32BufferAttribute(colormap(l.values!, l.colormap!, l.range), 3));
  g.setIndex(tri as number[]);
  if (N) g.setAttribute('normal', new Float32BufferAttribute(N, 3));
  else {
    // flat faces keep one normal each; a graph is smooth
    if (!graph) {
      const flat = g.toNonIndexed();
      g.dispose();
      g = flat;
    }
    g.computeVertexNormals();
  }
  const op = l.opacity ?? 1;
  const outline = !mapped && l.outline !== false;
  const kinds: Kind[] = [
    ...(mapped ? (['MAPPED'] as const) : []),
    ...(l.flat ? (['PLAIN'] as const) : []),
    ...(outline && (N || graph) ? (['RIM'] as const) : []),
  ];
  // surfaces wear the light-page tone on both pages, as in the still: they carry their own light
  const mesh = new Mesh(g, solid(shared, theme, resolveColor(l.color, 'light'), op, kinds));
  mesh.userData = {
    group: l.group,
    kind: 'mesh',
    values: graph || N ? l.values : l.values && tri.map((i) => l.values![i]!),
  };
  const out: Object3D[] = [mesh];
  if (outline) {
    const e = inkEdges(l, g);
    if (e.length)
      out.push(lineMesh(shared, e, resolveColor('ink', theme), 1.1, { opacity: op < 1 ? 0.5 : 0.85 }));
  }
  return out;
}

/** Give a colour-mapped graph its new heights without building it again (a wave that runs); false when it cannot. */
export function moveGraph(objs: readonly Object3D[], l: Layer, old: Layer): boolean {
  if (l.kind !== 'mesh' || old.kind !== 'mesh' || objs.length !== 1) return false;
  if (!l.values || !l.colormap || l.colormap !== old.colormap || l.opacity !== old.opacity) return false;
  if (l.positions.length !== old.positions.length || !isGraph(l) || !isGraph(old)) return false;
  const mesh = objs[0] as Mesh;
  const write = (name: string, values: ArrayLike<number>) => {
    const a = mesh.geometry.getAttribute(name) as Float32BufferAttribute;
    (a.array as Float32Array).set(values);
    a.needsUpdate = true;
  };
  write('position', l.positions);
  write('tint', colormap(l.values, l.colormap, l.range));
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingSphere();
  mesh.userData = { ...mesh.userData, values: l.values };
  return true;
}

/**
 * Turn layers into GPU objects. `unit` is the number of scene units per pixel in the framed view: arrow heads and tubes
 * are sized with it, so they match the still and then grow with the scene when the reader zooms in.
 */
export function buildFigure(
  layers: readonly Layer[],
  theme: Theme,
  doc: Document,
  highlighted: ReadonlySet<string> = new Set(),
  unit = 0.02,
  shared: Shared = newShared(),
): Built {
  const root = new Group();
  const groups = new Map<string, Object3D[]>();
  const labels: LiveLabel[] = [];
  const pickables: Object3D[] = [];
  const perLayer: Object3D[][] = [];
  const ink = resolveColor('ink', theme);
  const m = new Matrix4();
  const still = new Quaternion();
  layers.forEach((l, layer) => {
    const made: Object3D[] = [];
    perLayer.push(made);
    if (!groups.has(l.group)) groups.set(l.group, []);
    const add = (o: Object3D) => {
      root.add(o);
      groups.get(l.group)!.push(o);
      made.push(o);
    };
    switch (l.kind) {
      case 'atoms':
      case 'points': {
        const n = l.positions.length;
        const ball = l.kind === 'atoms';
        const radius = (i: number) =>
          l.kind === 'points'
            ? Math.max(l.size, 0.9 * unit)
            : Math.max(typeof l.radius === 'number' ? l.radius : (l.radius[i] ?? 0.3), 0.8 * unit);
        const place = (im: InstancedMesh, idx: number[]) => {
          idx.forEach((i, k) => {
            const r = radius(i);
            im.setMatrixAt(k, m.compose(new Vector3(...l.positions[i]!), still, new Vector3(r, r, r)));
          });
          im.instanceMatrix.needsUpdate = true;
          im.computeBoundingSphere();
          return im;
        };
        byColor(n, l.color, theme, (hex, idx) => {
          const geo = ball
            ? n > 400
              ? new SphereGeometry(1, 18, 14)
              : new SphereGeometry(1, 40, 28)
            : new IcosahedronGeometry(1, n > 1500 ? 1 : 2);
          const mat = solid(
            shared,
            theme,
            hex,
            ball ? (l.opacity ?? 1) : 1,
            ball ? ['BALL'] : ['PLAIN', 'HAZE'],
          );
          const im = place(new InstancedMesh(geo, mat, idx.length), idx);
          im.userData = {
            group: l.group,
            kind: l.kind,
            indices: idx,
            labels: l.labels,
            positions: l.positions,
          };
          if (ball || l.labels) pickables.push(im);
          add(im);
        });
        if (l.kind !== 'atoms') break;
        const hi = [
          ...(l.highlight ?? []),
          ...[...highlighted].filter((k) => k.startsWith(`${l.group}:`)).map((k) => Number(k.split(':')[1])),
        ].filter((i) => i >= 0 && i < n);
        if (hi.length) {
          const mat = new ShaderMaterial({
            uniforms: { ...shared, uColor: rgb(ink) },
            vertexShader: RING_VERT,
            fragmentShader: RING_FRAG,
            transparent: true,
          });
          const ring = place(new InstancedMesh(new PlaneGeometry(1, 1), mat, hi.length), hi);
          ring.frustumCulled = false;
          add(ring);
        }
        break;
      }
      case 'lines':
        add(
          lineMesh(
            shared,
            l.segments,
            resolveColor(l.color, theme),
            linePx(l, 1 / unit) * (l.tube ? unit : 1),
            {
              dashed: !!l.dashed,
              world: !!l.tube,
            },
          ),
        );
        break;
      case 'curve': {
        const pts = l.closed ? [...l.points, l.points[0]!] : l.points;
        const segs = pts.slice(1).map((p, i): [Vec3, Vec3] => [pts[i]!, p]);
        add(
          lineMesh(shared, segs, resolveColor(l.color, theme), curvePx(l, 1 / unit) * (l.tube ? unit : 1), {
            world: !!l.tube,
          }),
        );
        break;
      }
      case 'arrows':
        byColor(l.from.length, l.color, theme, (hex, idx) => {
          const shafts: [Vec3, Vec3][] = [];
          const widths: number[] = [];
          const heads = { solid: [] as [Vec3, Vec3][], open: [] as [Vec3, Vec3][] };
          const sizes = { solid: [] as number[], open: [] as number[] };
          for (const i of idx) {
            const a = l.from[i]!;
            const v = l.vectors[i]!;
            const len = Math.hypot(...v);
            const px = arrowPx(l, len / unit);
            if (!px) continue;
            const stop = 1 - Math.min(0.9, (px.head * unit) / len);
            const tip: Vec3 = [a[0] + v[0], a[1] + v[1], a[2] + v[2]];
            shafts.push([a, [a[0] + v[0] * stop, a[1] + v[1] * stop, a[2] + v[2] * stop]]);
            widths.push(px.shaft * unit);
            const kind = (Array.isArray(l.head) ? l.head[i] : l.head) === 'open' ? 'open' : 'solid';
            heads[kind].push([a, tip]);
            sizes[kind].push(px.head * unit);
          }
          if (shafts.length) add(lineMesh(shared, shafts, hex, widths, { world: true }));
          for (const kind of ['solid', 'open'] as const)
            if (heads[kind].length)
              add(
                headMesh(
                  shared,
                  heads[kind],
                  sizes[kind],
                  hex,
                  resolveColor('paper', theme),
                  kind === 'open',
                ),
              );
        });
        break;
      case 'mesh':
        for (const o of meshObjects(l, theme, shared)) {
          if (o.userData.values) pickables.push(o);
          add(o);
        }
        break;
      case 'labels':
        for (const it of l.items) {
          const el = doc.createElement('span');
          el.className = 'v3d-label';
          // mathHtml escapes its input; the halo is a copy underneath, so it never covers a neighbouring letter
          const words = mathHtml(it.text);
          el.innerHTML = `<span class="v3d-halo">${words}</span><span>${words}</span>`;
          if (it.color) el.style.color = textColor(it.color, theme);
          if (it.op !== undefined) el.style.opacity = String(it.op);
          labels.push({
            el,
            at: new Vector3(...it.at),
            group: l.group,
            layer,
            text: it.text,
            size: it.size ?? 15,
            anchor: it.anchor ?? 'middle',
            front: !!it.front,
          });
        }
        break;
    }
  });
  return { root, groups, labels, pickables, perLayer };
}
