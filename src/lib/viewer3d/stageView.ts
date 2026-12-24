// How a stage frames and dresses a scene (M18, D-182). Pure and shared by the poster (SVG) and the live view (WebGL), so
// both show the same object at the same place, size and angle, with the same labels: the still never jumps when it wakes.
import { fitView, type View } from '../figure/space';
import { leadLabels } from './hidden';
import { labelText } from './labelText';
import type { ArrowsLayer, CameraSpec, CurveLayer, Layer, LinesLayer, SceneDef, SceneFrame } from './types';

export { labelText };

/** The box a stage is drawn in, in figure pixels: 4 to 3, scaled as a whole to the size it has on the page. */
export const FIT = { W: 480, H: 360, label: 15, pad: 18 };

/** The frame as every stage draws it: labels at one readable size. */
export function prepareStage(frame: SceneFrame): SceneFrame {
  return {
    ...frame,
    layers: frame.layers.map((l): Layer => {
      if (l.kind === 'labels')
        return {
          ...l,
          items: l.items.map((it) => ({
            ...it,
            text: labelText(it.text),
            size: Math.max(it.size ?? FIT.label, 12),
          })),
        };
      // a wire ball is a tangle of lines: draw the same surface as thin glass with its rim
      if (l.kind === 'mesh' && l.wireframe)
        return { ...l, wireframe: false, opacity: Math.min(l.opacity ?? 1, 0.2) };
      // nearly solid reads as solid, without the seams that see-through faces show between them
      if (l.kind === 'mesh' && l.opacity !== undefined && l.opacity >= 0.8) return { ...l, opacity: 1 };
      return l;
    }),
  };
}

/** The groups a state shows: the ones it names and the scene's own context, or all when it names none. */
export const shownGroups = (
  def: Pick<SceneDef, 'context'>,
  listed?: readonly string[] | null,
): string[] | null => (listed ? [...new Set([...listed, ...(def.context ?? [])])] : null);

/** The view that fills the box with the visible groups, with room for their labels. */
export function fitStage(
  frame: SceneFrame,
  groups: readonly string[] | null,
  spec: CameraSpec | undefined,
  size: { W: number; H: number },
): View {
  const view = frame.iso && (spec ?? 'iso') === 'iso' ? frame.iso : spec;
  return fitView([{ frame, groups }], view, size, undefined, FIT.pad);
}

/** The frame of a state as it is drawn: dressed, with the labels that a solid would cover in this view moved beside it. */
export function dressStage(
  frame: SceneFrame,
  groups: readonly string[] | null,
  spec: CameraSpec | undefined,
  size: { W: number; H: number } = FIT,
): SceneFrame {
  const ready = prepareStage(frame);
  return { ...ready, layers: leadLabels(ready.layers, groups, fitStage(ready, groups, spec, size)) };
}

/** At most `max` points and atoms in all, evenly spaced, so a cloud stays a cloud and the page stays small. */
export function thinPoints(frame: SceneFrame, max: number): SceneFrame {
  let n = 0;
  for (const l of frame.layers) if (l.kind === 'points') n += l.positions.length;
  if (n <= max) return frame;
  const step = n / max;
  return {
    ...frame,
    layers: frame.layers.map((l): Layer => {
      if (l.kind !== 'points') return l;
      const keep = (_: unknown, i: number) => Math.floor(i / step) !== Math.floor((i - 1) / step);
      return {
        ...l,
        positions: l.positions.filter(keep),
        ...(Array.isArray(l.color) ? { color: l.color.filter(keep) } : {}),
        ...(l.labels ? { labels: l.labels.filter(keep) } : {}),
      };
    }),
  };
}

// Widths in pixels, by the rules of the figure engine (figure/space.ts, drawScene), at `s` pixels per scene unit. The live
// view reads them here; a test draws the same layers with the engine and compares.
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const linePx = (l: LinesLayer, s: number): number =>
  l.px ?? (l.tube ? clamp(l.tube * s * 2, 1.4, 9) : l.color === 'muted' ? 1 : 1.4);
export const curvePx = (l: CurveLayer, s: number): number =>
  l.px ?? (l.tube ? clamp(l.tube * s * 2, 1.8, 5) : 2);
/** Shaft width and head length of an arrow `full` pixels long; null when it is too short to draw. */
export function arrowPx(l: ArrowsLayer, full: number): { shaft: number; head: number } | null {
  if (!(full >= 1.2)) return null;
  const shaft = l.px ?? clamp(full * (l.thickness ?? 0.04), 1.3, 3.4);
  return { shaft, head: Math.min(4.2 * shaft + 3, Math.max(full * 0.45, 3)) };
}
