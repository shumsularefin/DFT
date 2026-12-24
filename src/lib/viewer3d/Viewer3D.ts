// The shared 3D engine (M16.1, D-113): one renderer, one scene, the plain-data layers of `types.ts`, a free arcball camera
// (perspective or orthographic), render on demand, picking, HTML labels, theme colours, context-loss recovery and a full
// dispose(). Used by the topic stage, the learn path and the Scene island. Physics coordinates, z up. Since M18 it draws
// in the look of the figures (figure3d.ts) and frames a scene exactly as its still does (stageView.ts), so a still that
// goes live does not change its place, size, angle or colours.
import {
  OrthographicCamera,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Camera,
  type InstancedMesh,
  type Material,
  type Mesh,
  type Object3D,
} from 'three';
import { drawScene } from '../figure/space';
import { browserEnvironment, type Environment } from '../three/SceneController';
import { GIZMO_COLORS } from '../three/vestaStyle';
import { cameraFrom, cameraKey, interpolate, up as upOf, viewDirection, type CameraState } from './arcball';
import { ArcballControls } from './controls';
import { buildFigure, moveGraph, newShared, type Built } from './figure3d';
import { frameBounds } from './kit';
import { RenderLoop } from './loop';
import { rotate, type Vec3 } from './math';
import { canMix, mixLayers, sameLayer, sameShape } from './mixLayers';
import type { Theme } from './palette3d';
import { blockersOf, isHidden, type Blockers } from './hidden';
import { dressStage, FIT, fitStage } from './stageView';
import type { CameraSpec, Layer, SceneFrame } from './types';
import { cameraForSpec, ISO_EYE } from './viewSpec';
import { directionView, planeNormalView } from './views';

export { cameraForSpec };

export const FOV = 35;
const TWEEN_MS = 450;
/** How long the old picture takes to fade out over the new one. */
const FADE_MS = 360;
const TAN = Math.tan((FOV * Math.PI) / 360);

export interface PickResult {
  group: string;
  kind: Layer['kind'];
  index: number;
  label: string;
  position: Vec3;
  /** Interpolated value of a colour-mapped mesh at the hit point. */
  value?: number;
}

export interface Viewer3DOptions {
  env?: Environment;
  /** For Node tests: a renderer with the same small surface as WebGLRenderer. */
  createRenderer?: () => {
    domElement: HTMLCanvasElement;
    setPixelRatio(r: number): void;
    setSize(w: number, h: number, s?: boolean): void;
    render(s: Scene, c: Camera): void;
    dispose(): void;
    info?: { memory: { geometries: number; textures: number }; render: { calls: number; triangles: number } };
  };
  /** Theme reader; default looks at the page. */
  theme?: () => Theme;
  /** The box of the still in figure pixels (default 480 by 360); the live view frames the scene for the same box. */
  box?: { W: number; H: number };
}

function pageTheme(el: HTMLElement): Theme {
  const doc = el.ownerDocument;
  const attr = doc.documentElement.getAttribute('data-theme');
  if (attr === 'dark' || attr === 'light') return attr;
  return doc.defaultView?.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export class Viewer3D {
  readonly scene = new Scene();
  readonly persp = new PerspectiveCamera(FOV, 1, 0.01, 1000);
  readonly ortho = new OrthographicCamera(-1, 1, 1, -1, 0.01, 1000);
  private gizmo: Gizmo | undefined;
  private renderer: ReturnType<NonNullable<Viewer3DOptions['createRenderer']>> | undefined;
  private controls: ArcballControls | undefined;
  private loop: RenderLoop;
  private env: Environment;
  private overlay: HTMLElement | undefined;
  private built: Built | undefined;
  private frame: SceneFrame | undefined;
  /** The frame as it is drawn (stageView.ts): what the layers, the labels and the framing read. */
  private ready: SceneFrame | undefined;
  private shared = newShared();
  /** The camera that frames the current picture from the reader's side: how far they zoomed is measured against it. */
  private fitted: CameraState | undefined;
  private visible: Set<string> | null = null;
  private home: CameraState = cameraFrom(ISO_EYE, [0, 0, 0], 10);
  private bounds = { center: [0, 0, 0] as Vec3, radius: 5 };
  private orthoHalf = 5;
  /** The camera spec of the last goTo: a refit frames it on the new bounds as the reset view. */
  private lastSpec: CameraSpec | undefined;
  private useOrtho = false;
  private tween:
    { from: CameraState; to: CameraState; t0: number; fromHalf: number; toHalf: number } | undefined;
  private reducedMotion = false;
  /** Two pictures with the same parts: the points of the first move to the points of the second. */
  private morph: { from: readonly Layer[]; to: readonly Layer[]; t0: number } | undefined;
  /** The old picture, fading out over a new one that has other parts. */
  private ghost: { el: HTMLElement; timer: ReturnType<typeof setTimeout> } | undefined;
  private drawn = false;
  private onScreen = true;
  private cleanups: (() => void)[] = [];
  private disposed = false;
  private highlighted = new Set<string>();
  private themeOf: () => Theme;
  private lastTheme: Theme = 'light';
  /** Called after every camera change (the stage updates its readout and data attributes). */
  onCamera: ((s: CameraState) => void) | undefined;
  /** Called when the WebGL context is lost (the stage shows its still again) and once more after it came back. */
  onContextLost: (() => void) | undefined;
  /** Called after the first picture is on the canvas, and after a lost context drew again: now the still can go. */
  onFirstFrame: (() => void) | undefined;

  constructor(
    private readonly container: HTMLElement,
    private readonly options: Viewer3DOptions = {},
  ) {
    this.env = options.env ?? browserEnvironment();
    this.themeOf = options.theme ?? (() => pageTheme(container));
    this.loop = new RenderLoop(
      {
        request: (cb) => this.env.requestAnimationFrame(cb),
        cancel: (id) => this.env.cancelAnimationFrame(id),
      },
      (dt) => this.draw(dt),
    );
  }

  get frames(): number {
    return this.loop.frames;
  }
  get camera(): Camera {
    return this.useOrtho ? this.ortho : this.persp;
  }
  get isOrtho(): boolean {
    return this.useOrtho;
  }
  get state(): CameraState {
    return this.controls?.state ?? this.home;
  }
  get info() {
    return this.renderer?.info;
  }
  /**
   * The distance at which a perspective camera shows what the view shows now. Equal to the camera distance in perspective;
   * in orthographic projection a zoom changes the frustum, not the distance, so this follows the zoom instead (M16.4:
   * readouts and tests that measure "how far" keep one meaning in both projections).
   */
  get apparentDistance(): number {
    return this.useOrtho ? this.orthoHalf / TAN : this.state.dist;
  }

  /** Create the renderer and attach input and observers. */
  start(): void {
    if (this.renderer || this.disposed) return;
    const r = this.options.createRenderer
      ? this.options.createRenderer()
      : (new WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: 'low-power',
        }) as unknown as NonNullable<ReturnType<NonNullable<Viewer3DOptions['createRenderer']>>>);
    this.renderer = r;
    const canvas = r.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.classList.add('v3d-canvas');
    this.container.appendChild(canvas);
    const doc = this.container.ownerDocument;
    this.overlay = doc.createElement('div');
    this.overlay.className = 'v3d-labels';
    this.overlay.setAttribute('aria-hidden', 'true');
    this.container.appendChild(this.overlay);

    this.scene.add(this.persp, this.ortho);
    if (typeof doc.createElementNS === 'function') {
      this.gizmo = createGizmo(doc);
      this.container.appendChild(this.gizmo.root);
    }

    this.controls = new ArcballControls(this.persp, canvas, () => new Vector3());
    this.controls.onOrthoZoom = undefined;
    this.controls.addEventListener('change', () => this.changed());
    this.controls.addEventListener('start', () => (this.tween = undefined));
    this.controls.addEventListener('end', () => this.loop.invalidate());

    const env = this.env;
    const mq = env.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.setReducedMotion(mq?.matches ?? false);
    if (mq) {
      const fn = () => this.setReducedMotion(mq.matches);
      mq.addEventListener('change', fn);
      this.cleanups.push(() => mq.removeEventListener('change', fn));
    }
    const vis = () => this.updateActive();
    env.document.addEventListener('visibilitychange', vis);
    this.cleanups.push(() => env.document.removeEventListener('visibilitychange', vis));
    if (env.ResizeObserver) {
      const ro = new env.ResizeObserver(() => this.resize());
      ro.observe(this.container);
      this.cleanups.push(() => ro.disconnect());
    }
    if (env.IntersectionObserver) {
      const io = new env.IntersectionObserver((es) => {
        this.onScreen = es.some((e) => e.isIntersecting);
        this.updateActive();
      });
      io.observe(this.container);
      this.cleanups.push(() => io.disconnect());
    }
    const lost = (e: Event) => {
      e.preventDefault();
      this.loop.pause();
      this.onContextLost?.();
    };
    const restored = () => {
      this.loop.resume();
      this.drawn = false;
      this.refresh();
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    this.cleanups.push(() => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
    });
    const win = doc.defaultView;
    if (win && 'MutationObserver' in win) {
      const mo = new win.MutationObserver(() => this.retheme());
      mo.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
      this.cleanups.push(() => mo.disconnect());
      const dark = win.matchMedia?.('(prefers-color-scheme: dark)');
      if (dark) {
        const fn = () => this.retheme();
        dark.addEventListener('change', fn);
        this.cleanups.push(() => dark.removeEventListener('change', fn));
      }
    }
    this.resize();
  }

  private setReducedMotion(on: boolean): void {
    this.reducedMotion = on;
    if (this.controls) this.controls.enableDamping = !on;
    if (on) this.tween = undefined;
  }

  get isReducedMotion(): boolean {
    return this.reducedMotion;
  }

  private updateActive(): void {
    if (this.onScreen && !this.env.document.hidden) this.loop.resume();
    else this.loop.pause();
  }

  /** The page of the picture in figure pixels, and how many CSS pixels one of them is. */
  private get page(): { W: number; H: number; k: number } {
    const w = Math.max(1, this.container.clientWidth || 1);
    const h = Math.max(1, this.container.clientHeight || 1);
    const box = this.options.box ?? FIT;
    const k = Math.min(w / box.W, h / box.H);
    return { W: w / k, H: h / k, k };
  }

  resize(): void {
    if (!this.renderer) return;
    const untouched = !!this.fitted && !this.tween && this.isFitted;
    const w = Math.max(1, this.container.clientWidth || 1);
    const h = Math.max(1, this.container.clientHeight || 1);
    this.renderer.setPixelRatio(Math.min(this.env.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    this.updateOrtho();
    // a wider or taller box is filled again, unless the reader has their own view
    if (untouched) {
      this.home = this.stateFor(this.lastSpec);
      this.fitted = this.along(this.state);
      this.moveTo(this.fitted, false);
    }
    this.loop.invalidate();
  }

  /** True while the reader has not zoomed or moved the picture away from its full view. */
  private get isFitted(): boolean {
    const f = this.fitted;
    if (!f) return false;
    const s = this.state;
    const off = Math.hypot(...s.target.map((t, i) => t - f.target[i]!));
    return Math.abs(this.apparentDistance / f.dist - 1) < 1e-3 && off < 1e-3 * f.dist;
  }

  private get aspect(): number {
    return this.persp.aspect || 1;
  }

  private updateOrtho(): void {
    const a = this.aspect;
    this.ortho.left = -this.orthoHalf * a;
    this.ortho.right = this.orthoHalf * a;
    this.ortho.top = this.orthoHalf;
    this.ortho.bottom = -this.orthoHalf;
    this.ortho.updateProjectionMatrix();
    if (this.controls && this.useOrtho) {
      // pan and zoom speeds of the arcball use a field of view; give it the one that matches the orthographic frustum
      const d = this.state.dist;
      this.persp.fov = (2 * Math.atan(this.orthoHalf / d) * 180) / Math.PI;
    }
  }

  private changed(): void {
    this.syncOrtho();
    const s = this.state;
    this.container.setAttribute('data-camera', cameraKey(s));
    this.onCamera?.(s);
    this.loop.invalidate();
  }

  private syncOrtho(): void {
    this.ortho.position.copy(this.persp.position);
    this.ortho.quaternion.copy(this.persp.quaternion);
    this.ortho.up.copy(this.persp.up);
    const d = this.state.dist;
    const R = this.bounds.radius;
    for (const c of [this.persp, this.ortho] as (PerspectiveCamera | OrthographicCamera)[]) {
      c.near = Math.max(1e-3, Math.min(d * 0.02, Math.max(1e-3, d - 4 * R)));
      c.far = d + 8 * R + 10;
    }
    this.persp.updateProjectionMatrix();
    this.ortho.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** Perspective or orthographic projection. Orthographic keeps the apparent size of the current view. */
  setOrtho(on: boolean): void {
    if (on === this.useOrtho) return;
    const d = this.state.dist;
    if (on) {
      this.orthoHalf = d * TAN;
      this.useOrtho = true;
      if (this.controls)
        this.controls.onOrthoZoom = (f, ndc) => {
          const half = Math.max(
            this.bounds.radius * 0.02,
            Math.min(this.bounds.radius * 30, this.orthoHalf * f),
          );
          const k = half / this.orthoHalf;
          const s = this.state;
          const right = rotate(s.q, [1, 0, 0]);
          const up = rotate(s.q, [0, 1, 0]);
          const off = [0, 1, 2].map(
            (i) => right[i]! * ndc[0] * this.orthoHalf * this.aspect + up[i]! * ndc[1] * this.orthoHalf,
          );
          this.orthoHalf = half;
          this.controls!.apply({ ...s, target: s.target.map((t, i) => t + off[i]! * (1 - k)) as Vec3 });
          this.updateOrtho();
        };
    } else {
      this.useOrtho = false;
      this.persp.fov = FOV;
      // keep the apparent size: move the camera to the distance whose perspective view is as wide
      const dist = this.orthoHalf / TAN;
      if (this.controls) {
        this.controls.onOrthoZoom = undefined;
        this.controls.apply({ ...this.state, dist });
      }
    }
    this.updateOrtho();
    this.container.setAttribute('data-projection', on ? 'orthographic' : 'perspective');
    this.changed();
  }

  /**
   * Show a frame. `groups` limits the visible layer groups (null: all). `resetCamera`: true goes to the frame's own
   * camera, false keeps the camera exactly, a spec moves there, and 'refit' keeps the reader's direction and zoom but
   * frames the new picture (M16.5): a new option that makes the picture bigger or smaller never leaves it cut off or tiny,
   * so the reader does not have to press Reset view after every change.
   * `animate`: when both pictures have the same parts, they move from the old places to the new ones; otherwise the new
   * picture stands ready at once and the old one fades out over it. Nothing moves under reduced motion.
   */
  setFrame(
    frame: SceneFrame,
    groups: string[] | null = null,
    resetCamera: boolean | CameraSpec | 'refit' = true,
    animate = false,
  ): void {
    if (!this.renderer) this.start();
    const had = this.ready;
    const from = this.morph ? this.shownNow : had?.layers;
    const calm = animate && !!had && !!this.built && !this.reducedMotion;
    const spec =
      typeof resetCamera === 'boolean' || resetCamera === 'refit'
        ? resetCamera === true || !had
          ? frame.camera
          : this.lastSpec
        : resetCamera;
    const ready = dressStage(frame, groups, spec);
    this.blockers = undefined;
    const move = calm && !!from && canMix(from, ready.layers);
    if (calm && !move) this.leaveGhost();
    this.morph = undefined;
    this.frame = frame;
    this.ready = ready;
    this.visible = groups ? new Set(groups) : null;
    const b = frameBounds(ready.layers);
    this.bounds = { center: [...b.center] as Vec3, radius: Math.max(b.radius, 1e-3) };
    if (this.controls) {
      this.controls.minDistance = this.bounds.radius * 0.05;
      this.controls.maxDistance = this.bounds.radius * 40;
    }
    if (resetCamera === 'refit' && had && this.fitted) this.refit();
    else if (resetCamera !== false) {
      const own = resetCamera === true || resetCamera === 'refit';
      this.setOrtho(frame.ortho ?? true);
      this.goTo(own ? frame.camera : resetCamera, move);
    } else {
      this.fitted ??= this.stateFor(frame.camera);
      this.syncOrtho();
    }
    if (move && from) this.morph = { from, to: ready.layers, t0: this.env.now() };
    const next = move && from ? from : ready.layers;
    const same = this.lastTheme === this.themeOf() && Math.abs(this.unit / this.builtUnit - 1) < 0.03;
    if (this.built && same && !(calm && !move)) this.updateLayers(next);
    else this.rebuild(next);
    this.setGroups(groups);
    this.loop.invalidate();
  }

  /** Build every layer afresh. */
  private rebuild(layers: readonly Layer[]): void {
    this.clearBuilt();
    this.lastTheme = this.themeOf();
    this.built = buildFigure(
      layers,
      this.lastTheme,
      this.container.ownerDocument,
      this.highlighted,
      this.unit,
      this.shared,
    );
    this.shownNow = layers;
    this.builtUnit = this.unit;
    this.scene.add(this.built.root);
    for (const l of this.built.labels) this.overlay?.appendChild(l.el);
  }

  /** Build the current picture again as it is (a new theme, a picked atom, a context that came back). */
  private refresh(): void {
    if (!this.ready) return;
    this.morph = undefined;
    this.rebuild(this.ready.layers);
    this.setGroups(this.visible ? [...this.visible] : null);
  }

  /** Scene units per figure pixel in the framed view. */
  private get unit(): number {
    return (2 * (this.fitted ?? this.home).dist * TAN) / this.page.H;
  }

  /** The layers on the canvas right now (between two pictures while they move). */
  private shownNow: readonly Layer[] = [];
  private builtUnit = 0;

  /**
   * Frame the current picture again from the reader's side: same direction, same zoom relative to a full view, centred on
   * the new picture. A picture that still fills the view keeps the camera, so a slider does not make it breathe.
   */
  private refit(): void {
    const was = this.fitted!;
    // where the camera is, or is on its way to
    const s = this.tween?.to ?? this.state;
    const far = this.tween ? this.tween.to.dist : this.apparentDistance;
    const fit = this.along(s);
    this.home = this.stateFor(this.lastSpec);
    const shift = Math.hypot(...fit.target.map((t, i) => t - was.target[i]!));
    const grow = fit.dist / was.dist;
    if (grow > 0.8 && grow < 1.04 && shift < 0.05 * was.dist * TAN) return;
    this.fitted = fit;
    // how far in or out the reader had zoomed against a full view of the old picture, kept within sensible limits
    const rel = Math.min(4, Math.max(0.25, far / was.dist));
    const off = s.target.map((t, i) => (t - was.target[i]!) * grow) as Vec3;
    const near = Math.hypot(...off) < fit.dist * TAN;
    const target = (near ? fit.target.map((t, i) => t + off[i]!) : [...fit.target]) as Vec3;
    this.moveTo({ q: s.q, dist: fit.dist * rel, target }, true);
  }

  /** The camera that fills the view with the current picture for a camera word: the framing of the still. */
  stateFor(spec: CameraSpec | undefined): CameraState {
    const frame = this.ready ?? { layers: [], describe: '' };
    const { W, H } = this.page;
    const v = fitStage(frame, this.visible ? [...this.visible] : null, spec, { W, H });
    const target = v.c.map((c, i) => c + v.R[i]! * v.ox + v.U[i]! * v.oy) as Vec3;
    return cameraFrom(v.E, target, H / 2 / v.s / TAN, v.U);
  }

  /** The same framing from the direction of a camera state. */
  private along(s: CameraState): CameraState {
    const eye = viewDirection(s).map((x) => -x) as Vec3;
    return { ...this.stateFor({ eye, up: upOf(s) }), q: s.q };
  }

  /** Move to a camera spec; tweened unless reduced motion (or `animate` is false). Also sets the reset view. */
  goTo(spec: CameraSpec | undefined, animate = true): void {
    this.lastSpec = spec;
    const to = this.stateFor(spec);
    this.home = to;
    this.fitted = to;
    this.moveTo(to, animate);
  }

  /** View along a lattice direction [uvw] or the normal of (hkl). Returns false when the frame has no lattice. */
  viewIndices(kind: 'direction' | 'plane', idx: [number, number, number]): boolean {
    const l = this.frame?.lattice;
    if (!l) return false;
    const v = kind === 'direction' ? directionView(idx, l) : planeNormalView(idx, l);
    if (!v) return false;
    this.moveTo(cameraFrom(v.eye, this.bounds.center, this.state.dist, v.up), true);
    return true;
  }

  get hasLattice(): boolean {
    return !!this.frame?.lattice;
  }

  private moveTo(to: CameraState, animate: boolean): void {
    const halfTo = to.dist * TAN;
    if (!this.controls) {
      this.home = to;
      return;
    }
    this.controls.stopCoasting();
    if (animate && !this.reducedMotion) {
      this.tween = { from: this.state, to, t0: this.env.now(), fromHalf: this.orthoHalf, toHalf: halfTo };
      this.loop.invalidate();
    } else {
      this.tween = undefined;
      if (this.useOrtho) this.orthoHalf = halfTo;
      this.controls.apply(to);
      this.updateOrtho();
    }
  }

  reset(animate = true): void {
    this.moveTo(this.home, animate);
  }

  rotate(yawDeg: number, pitchDeg: number): void {
    this.controls?.rotateDegrees(yawDeg, pitchDeg);
  }
  roll(deg: number): void {
    this.controls?.rollDegrees(deg);
  }
  zoom(factor: number): void {
    this.controls?.zoomBy(factor);
  }
  pan(dxFrac: number, dyFrac: number): void {
    const h = this.container.clientHeight || 400;
    this.controls?.panBy(dxFrac * h, dyFrac * h);
  }

  setGroups(groups: string[] | null): void {
    this.visible = groups ? new Set(groups) : null;
    this.blockers = undefined;
    if (!this.built) return;
    for (const [g, objs] of this.built.groups) for (const o of objs) o.visible = this.isVisible(g);
    this.loop.invalidate();
  }

  isVisible(group: string): boolean {
    return !this.visible || this.visible.has(group);
  }

  /** Layer groups of the current frame with their names, in drawing order. */
  get groupList(): { id: string; name: string }[] {
    const out = new Map<string, string>();
    for (const l of this.frame?.layers ?? []) if (!out.has(l.group)) out.set(l.group, l.name ?? l.group);
    return [...out].map(([id, name]) => ({ id, name }));
  }

  /** Atoms or points to draw with an outline shell, by "group:index". Rebuilds the current frame. */
  setHighlight(keys: string[]): void {
    this.highlighted = new Set(keys);
    this.refresh();
  }

  /** Draw other numbers of the same picture: only the layers that changed are built again, the camera stays. */
  private updateLayers(layers: readonly Layer[]): void {
    const built = this.built;
    const prev = this.shownNow;
    if (!built || !sameShape(prev, layers)) {
      this.rebuild(layers);
      this.setGroups(this.visible ? [...this.visible] : null);
      return;
    }
    const doc = this.container.ownerDocument;
    layers.forEach((l, i) => {
      const old = prev[i]!;
      if (sameLayer(l, old) || moveGraph(built.perLayer[i]!, l, old)) return;
      const fresh = buildFigure([l], this.lastTheme, doc, this.highlighted, this.unit, this.shared);
      const gone = new Set(built.perLayer[i]);
      for (const o of gone) {
        built.root.remove(o);
        disposeTree(o);
      }
      const objs = fresh.perLayer[0] ?? [];
      for (const o of objs) {
        built.root.add(o);
        o.visible = this.isVisible(l.group);
      }
      built.groups.set(l.group, [...(built.groups.get(l.group) ?? []).filter((o) => !gone.has(o)), ...objs]);
      built.pickables = [...built.pickables.filter((o) => !gone.has(o)), ...fresh.pickables];
      built.perLayer[i] = objs;
      if (l.kind === 'labels') {
        const at = built.labels.findIndex((x) => x.layer === i);
        const out = built.labels.filter((x) => x.layer === i);
        for (const x of out) x.el.remove();
        for (const x of fresh.labels) {
          x.layer = i;
          this.overlay?.appendChild(x.el);
        }
        if (at >= 0) built.labels.splice(at, out.length, ...fresh.labels);
      }
    });
    this.shownNow = layers;
  }

  /** Show new numbers of the current picture (a slider, a step, time) without a transition or a camera move. */
  updateFrame(frame: SceneFrame): void {
    if (!this.built || !this.ready) return this.setFrame(frame, null, false);
    this.morph = undefined;
    this.frame = frame;
    this.ready = dressStage(frame, this.visible ? [...this.visible] : null, this.lastSpec);
    this.blockers = undefined;
    this.updateLayers(this.ready.layers);
    this.loop.invalidate();
  }

  private retheme(): void {
    if (this.themeOf() !== this.lastTheme) this.refresh();
  }

  /** What is under the screen point (client pixels): an atom, a point, a mesh value. */
  pick(clientX: number, clientY: number): PickResult | null {
    if (!this.built || !this.renderer) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2,
    );
    const ray = new Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObjects(
      this.built.pickables.filter((o) => o.visible && o.parent?.visible !== false),
      false,
    );
    for (const h of hits) {
      const info = h.object.userData as {
        group: string;
        kind: Layer['kind'];
        indices?: number[];
        labels?: string[];
        values?: number[];
        positions?: Vec3[];
      };
      if (h.instanceId !== undefined && info.indices) {
        const index = info.indices[h.instanceId]!;
        return {
          group: info.group,
          kind: info.kind,
          index,
          label: info.labels?.[index] ?? `${info.kind} ${index + 1}`,
          position: info.positions![index]!,
        };
      }
      if (info.kind === 'mesh' && info.values && h.face) {
        const { a, b, c } = h.face;
        const bary = h.barycoord ?? new Vector3(1 / 3, 1 / 3, 1 / 3);
        const value = info.values[a]! * bary.x + info.values[b]! * bary.y + info.values[c]! * bary.z;
        return {
          group: info.group,
          kind: 'mesh',
          index: h.faceIndex ?? 0,
          label: '',
          position: [h.point.x, h.point.y, h.point.z],
          value,
        };
      }
    }
    return null;
  }

  /** Ask for a redraw (after an outside change). */
  invalidate(): void {
    this.loop.invalidate();
  }

  private draw(dt: number): boolean {
    if (!this.renderer || !this.controls) return false;
    let more = false;
    if (this.tween) {
      const k = Math.min(1, (this.env.now() - this.tween.t0) / TWEEN_MS);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      if (this.useOrtho) this.orthoHalf = this.tween.fromHalf + (this.tween.toHalf - this.tween.fromHalf) * e;
      this.controls.apply(interpolate(this.tween.from, this.tween.to, e));
      this.updateOrtho();
      if (k >= 1) this.tween = undefined;
      else more = true;
    } else if (this.controls.coasting(dt)) more = true;
    if (this.morph) {
      const k = Math.min(1, (this.env.now() - this.morph.t0) / TWEEN_MS);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      const { from, to } = this.morph;
      if (k >= 1) this.morph = undefined;
      else more = true;
      this.updateLayers(k >= 1 ? to : mixLayers(from, to, e));
    }
    this.syncOrtho();
    this.shareView();
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
    if (!this.drawn) {
      this.drawn = true;
      this.onFirstFrame?.();
    }
    if (this.gizmo) updateGizmo(this.gizmo, this.camera, this.frame?.lattice);
    this.container.setAttribute('data-frames', String(this.loop.frames));
    return more;
  }

  /** What the materials need to know about this frame: figure pixels, scale, depth of the scene. */
  private shareView(): void {
    const { W, H } = this.page;
    this.shared.uRes.value.set(W, H);
    const half = this.useOrtho ? this.orthoHalf : this.state.dist * TAN;
    this.shared.uPx.value = H / 2 / half;
    // haze: how near a point is among all points and atoms, as in the still
    const V = viewDirection(this.state);
    const s = this.state;
    let lo = Infinity;
    let hi = -Infinity;
    for (const l of this.shownNow) {
      if ((l.kind !== 'points' && l.kind !== 'atoms') || !this.isVisible(l.group)) continue;
      const step = Math.max(1, Math.floor(l.positions.length / 2000));
      for (let i = 0; i < l.positions.length; i += step) {
        const p = l.positions[i]!;
        const z =
          -((p[0] - s.target[0]) * V[0] + (p[1] - s.target[1]) * V[1] + (p[2] - s.target[2]) * V[2]) - s.dist;
        lo = Math.min(lo, z);
        hi = Math.max(hi, z);
      }
    }
    if (hi - lo > 1e-6) this.shared.uZ.value.set(lo, hi);
    else this.shared.uZ.value.set(-1e9, -1e8);
  }

  /** What can cover a label in the current picture, gathered when first needed. */
  private blockers: Blockers | undefined;

  /** Labels by the rules of the still: inside the box, at one size, never over a solid that hides their place, moved
   *  apart when two would cover each other. */
  private placeLabels(): void {
    if (!this.built?.labels.length) return;
    const { W, H, k } = this.page;
    const v = new Vector3();
    const shown: Built['labels'] = [];
    const at: Vec3[] = [];
    this.blockers ??= blockersOf((this.ready?.layers ?? []).filter((l) => this.isVisible(l.group)));
    const eye = viewDirection(this.state).map((x) => -x) as Vec3;
    for (const l of this.built.labels) {
      v.copy(l.at).project(this.camera);
      const x = (v.x * W) / 2;
      const y = (v.y * H) / 2;
      const show =
        this.isVisible(l.group) &&
        v.z < 1 &&
        v.z > -1 &&
        Math.abs(x) < W / 2 + 16 &&
        Math.abs(y) < H / 2 + 16 &&
        shown.length < 24;
      const from = this.useOrtho
        ? eye
        : (this.camera.position.clone().sub(l.at).normalize().toArray() as Vec3);
      const seen = show && (l.front || !isHidden(this.blockers, l.at.toArray() as Vec3, from));
      l.el.style.display = seen ? '' : 'none';
      if (!seen) continue;
      shown.push(l);
      at.push([x, y, 0]);
    }
    const items = shown.map((l, i) => ({ text: l.text, at: at[i]!, size: l.size, anchor: l.anchor }));
    const prims = drawScene(
      { layers: [{ kind: 'labels', group: '', items }], describe: '' },
      {
        W,
        H,
        view: { R: [1, 0, 0], U: [0, 1, 0], E: [0, 0, 1], c: [0, 0, 0], ox: 0, oy: 0, s: 1 },
      },
    );
    shown.forEach((l, i) => {
      const p = prims[i];
      if (p?.k !== 'text') return;
      l.el.style.fontSize = `${(l.size * k).toFixed(2)}px`;
      l.el.style.transform = `translate(-50%, -50%) translate(${(p.x * k).toFixed(1)}px, ${((p.y - l.size * 0.34) * k).toFixed(1)}px)`;
    });
  }

  /** Keep a copy of the picture on top and let it fade out (CSS), so the change is one calm dissolve. */
  private leaveGhost(): void {
    this.dropGhost();
    const src = this.renderer?.domElement;
    const doc = this.container.ownerDocument;
    if (!src || !this.drawn || !this.built || !this.onScreen) return;
    const copy = doc.createElement('canvas');
    const ctx = copy.getContext?.('2d');
    if (!ctx) return;
    // the buffer is only sure to hold the picture right after a draw
    this.renderer!.render(this.scene, this.camera);
    copy.width = src.width;
    copy.height = src.height;
    ctx.drawImage(src, 0, 0);
    const el = doc.createElement('div');
    el.className = 'v3d-ghost';
    el.append(copy);
    if (this.overlay) el.append(this.overlay.cloneNode(true));
    this.container.appendChild(el);
    void el.offsetWidth;
    el.classList.add('is-gone');
    this.ghost = { el, timer: setTimeout(() => this.dropGhost(), FADE_MS + 60) };
  }

  private dropGhost(): void {
    if (!this.ghost) return;
    clearTimeout(this.ghost.timer);
    this.ghost.el.remove();
    this.ghost = undefined;
  }

  private clearBuilt(): void {
    if (!this.built) return;
    this.scene.remove(this.built.root);
    disposeTree(this.built.root);
    for (const l of this.built.labels) l.el.remove();
    this.built = undefined;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.morph = undefined;
    this.dropGhost();
    this.loop.dispose();
    for (const c of this.cleanups.splice(0)) c();
    this.clearBuilt();
    this.controls?.dispose();
    this.controls = undefined;
    disposeTree(this.scene);
    this.scene.clear();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
    this.overlay?.remove();
    this.gizmo?.root.remove();
    this.gizmo = undefined;
    this.renderer = undefined;
  }
}

export function disposeTree(root: Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as Mesh;
    mesh.geometry?.dispose();
    const mats: Material[] = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const mat of mats) mat.dispose();
    (obj as InstancedMesh).dispose?.();
  });
}

/* The corner axes marker of the Studio viewer: a, b, c (or x, y, z) as coloured lines with their letters, so the axes are
   never told by colour alone. An SVG overlay built with DOM calls (no inline markup, CSP), redrawn with each frame. */
interface Gizmo {
  root: HTMLElement;
  lines: SVGLineElement[];
  texts: SVGTextElement[];
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const GIZMO_SIZE = 64;

function createGizmo(doc: Document): Gizmo {
  const root = doc.createElement('div');
  root.className = 'v3d-gizmo';
  root.setAttribute('aria-hidden', 'true');
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${GIZMO_SIZE} ${GIZMO_SIZE}`);
  svg.setAttribute('width', String(GIZMO_SIZE));
  svg.setAttribute('height', String(GIZMO_SIZE));
  const lines: SVGLineElement[] = [];
  const texts: SVGTextElement[] = [];
  for (let i = 0; i < 3; i++) {
    const g = doc.createElementNS(SVG_NS, 'g');
    const line = doc.createElementNS(SVG_NS, 'line');
    line.setAttribute('stroke', GIZMO_COLORS[i]!);
    line.setAttribute('stroke-width', '2.5');
    line.setAttribute('stroke-linecap', 'round');
    const text = doc.createElementNS(SVG_NS, 'text');
    text.setAttribute('font-size', '12');
    text.setAttribute('font-weight', '700');
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'central');
    g.append(line, text);
    svg.appendChild(g);
    lines.push(line);
    texts.push(text);
  }
  root.appendChild(svg);
  return { root, lines, texts };
}

/** Screen directions of the three axes for a camera, nearest last (so it is drawn on top). Exported for tests. */
export function gizmoAxes(
  camera: Camera,
  lattice?: readonly [Vec3, Vec3, Vec3],
): { label: string; color: string; x: number; y: number; depth: number }[] {
  const inv = camera.quaternion.clone().invert();
  const names = lattice ? ['a', 'b', 'c'] : ['x', 'y', 'z'];
  const dirs: Vec3[] = lattice
    ? [lattice[0], lattice[1], lattice[2]]
    : [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ];
  return dirs
    .map((d, i) => {
      const v = new Vector3(...d).normalize().applyQuaternion(inv);
      return { label: names[i]!, color: GIZMO_COLORS[i]!, x: v.x, y: v.y, depth: v.z };
    })
    .sort((p, q) => p.depth - q.depth);
}

function updateGizmo(g: Gizmo, camera: Camera, lattice?: readonly [Vec3, Vec3, Vec3]): void {
  const c = GIZMO_SIZE / 2;
  const len = c - 12;
  const axes = gizmoAxes(camera, lattice);
  axes.forEach((a, k) => {
    const line = g.lines[k]!;
    const text = g.texts[k]!;
    const x2 = c + a.x * len;
    const y2 = c - a.y * len;
    line.setAttribute('x1', String(c));
    line.setAttribute('y1', String(c));
    line.setAttribute('x2', x2.toFixed(1));
    line.setAttribute('y2', y2.toFixed(1));
    line.setAttribute('stroke', a.color);
    text.setAttribute('x', (c + a.x * (len + 7)).toFixed(1));
    text.setAttribute('y', (c - a.y * (len + 7)).toFixed(1));
    text.textContent = a.label;
  });
}
