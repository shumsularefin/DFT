// The build-time poster of a stage (M16.2, D-116; redrawn in M18, D-182): the same layers as the live view, from the same
// camera and framing (stageView.ts), drawn by the figure engine as one flat, outlined SVG. It is what the reader sees
// before the engine loads, without JavaScript and without WebGL, so it must be honest: same geometry, same colours, the
// badge and the description beside it. Pure and deterministic (no randomness), so pages do not churn between builds.
import { toSvg } from '../figure/prim';
import { drawScene } from '../figure/space';
import { withoutHiddenLabels } from './hidden';
import { nearFaces, posterSurface, triangleCount } from './posterMesh';
import { dressStage, fitStage, FIT, thinPoints } from './stageView';
import type { CameraSpec, Layer, SceneFrame } from './types';

/** Caps that keep a poster small: it is text in the page. Surfaces are merged down to the budget, never torn. */
export const POSTER_LIMITS = { triangles: 1500, points: 600 };

export interface PosterOptions {
  width?: number;
  height?: number;
  /** Visible layer groups (null: all). */
  groups?: readonly string[] | null;
  camera?: CameraSpec;
}

export function posterSVG(frame: SceneFrame, opts: PosterOptions = {}): string {
  const W = opts.width ?? FIT.W;
  const H = opts.height ?? FIT.H;
  const groups = opts.groups ?? null;
  const spec = opts.camera ?? frame.camera;
  const ready = dressStage(frame, groups, spec, { W, H });
  const view = fitStage(ready, groups, spec, { W, H });
  const visible = ready.layers.filter((l) => !groups || groups.includes(l.group));
  const shown = thinPoints(
    { ...ready, layers: withoutHiddenLabels(visible, view) },
    POSTER_LIMITS.points,
  ).layers.map((l) => (l.kind === 'mesh' ? nearFaces(l, view) : l));
  // a flat coloured slice of modest size is the subject itself and stays whole; the other surfaces share the budget
  const whole = (l: Layer) => l.kind === 'mesh' && !!l.flat && !!l.values && triangleCount(l) <= 1200;
  const total = shown.reduce((t, l) => t + (l.kind === 'mesh' && !whole(l) ? triangleCount(l) : 0), 0);
  const kept = shown.reduce((t, l) => t + (l.kind === 'mesh' && whole(l) ? triangleCount(l) : 0), 0);
  const share = Math.min(1, Math.max(300, POSTER_LIMITS.triangles - kept) / Math.max(1, total));
  const layers = shown.flatMap((l): Layer[] =>
    l.kind === 'mesh' && !whole(l)
      ? posterSurface(l, view, Math.max(80, Math.floor(triangleCount(l) * share)))
      : [l],
  );
  const prims = drawScene({ ...ready, layers }, { W, H, view, labelSize: FIT.label });
  return toSvg({ W, H, prims }, 'fg-svg v3p');
}

/** How many drawable elements a poster holds (for the size test and the budget report). */
export function posterCounts(svg: string): Record<'circle' | 'path' | 'text', number> {
  const count = (tag: string) => (svg.match(new RegExp(`<${tag}[ >]`, 'g')) ?? []).length;
  return { circle: count('circle'), path: count('path'), text: count('text') };
}
