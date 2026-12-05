// The explainer contract (M17.1, D-177). An explainer is a short story told by shapes: a list of beats on one timeline,
// whose parameter values drive every panel at once (3D views, plots, tables), with an equation whose terms name the
// shapes they draw. Like a scene, it is pure data and pure functions, so every frame of every beat is built and checked
// in Node before it reaches a browser.
import type { Badge, CameraSpec, Color, ParamDef, Params, SceneFrame } from '../viewer3d/types';

export type { Badge, Params };

/** How a beat moves from the previous values to its own. `cut` jumps (also what reduced motion does to every beat). */
export type Ease = 'linear' | 'inOut' | 'out' | 'cut';

/**
 * One term of the equation. The equation's TeX wraps it in `\htmlData{term=<id>}{...}`. `groups` are the layer groups
 * (3D) and series or marker ids (plots) it lights; `meaning` is read to screen readers when the term gets focus.
 */
export interface Term {
  id: string;
  label: string;
  meaning: string;
  groups: string[];
}

/** One step of the story. `to` sets parameter targets; values not named carry over from the previous beat. */
export interface Beat {
  id: string;
  /** One or two plain sentences: what the reader is watching and why it matters. */
  narration: string;
  to: Params;
  /** Length of the tween in milliseconds (ignored for `cut`). */
  ms: number;
  /** Time held at the end values before the next beat, in milliseconds (default 900). */
  hold?: number;
  ease?: Ease;
  /** Terms lit during this beat. */
  terms?: string[];
  /** Camera of the main 3D view for this beat (default: keep the reader's camera). */
  camera?: CameraSpec;
  /** Visible layer groups of the 3D views during this beat (default: all). */
  groups?: string[];
}

/** A 3D panel. Several share one canvas through scissor viewports (D-058). */
export interface View3D {
  id: string;
  title: string;
  build(p: Params): SceneFrame;
}

export interface PlotSeries {
  id: string;
  label: string;
  points: [number, number][];
  color: Color;
  dashed?: boolean;
  /** Shade the area between the curve and y = 0. */
  fill?: boolean;
}

export interface PlotMarker {
  id: string;
  /** Vertical line at x (a moving r, a cutoff). */
  x?: number;
  /** A dot at (x, y). */
  y?: number;
  /** Horizontal line at this y (a level, a threshold). */
  h?: number;
  label?: string;
  color: Color;
}

export interface PlotData {
  xLabel: string;
  yLabel: string;
  xRange: [number, number];
  yRange: [number, number];
  series: PlotSeries[];
  markers?: PlotMarker[];
  /** Bars at x positions (coefficient lists, histograms). */
  bars?: { id: string; x: number; y: number; color: Color; label?: string }[];
  /** What this plot shows right now, from the same numbers (read by screen readers). */
  describe: string;
}

/** A 2D plot panel, drawn as SVG (no GPU). */
export interface PlotPanel {
  id: string;
  title: string;
  build(p: Params): PlotData;
}

export interface TableData {
  columns: string[];
  rows: { cells: string[]; group?: string }[];
  caption: string;
}

/** A table panel: an index table, a log of iterations, a list of G vectors. Rows may name the group they light. */
export interface TablePanel {
  id: string;
  title: string;
  build(p: Params): TableData;
}

export interface ExplainerDef {
  id: string;
  title: string;
  /** One sentence: the idea the reader takes away. */
  summary: string;
  badge: Badge;
  /** Source ids for the physics (S-xxx in docs/SCIENCE_SOURCES.md). */
  sources: string[];
  /** Visible banner (toy models, sample data). */
  banner?: string;
  /** The parameter space the beats move through. `physics: true` marks the ones that change the picture. */
  params: ParamDef[];
  /** TeX with every term wrapped in `\htmlData{term=<id>}{...}`. */
  equation: string;
  terms: Term[];
  /** The first view is the main one; its camera follows the beats. */
  views: View3D[];
  plots?: PlotPanel[];
  tables?: TablePanel[];
  beats: Beat[];
}

export type ExplainerModule = { explainer: ExplainerDef };

/** Everything every panel needs at one instant of the timeline. */
export interface Sample {
  params: Params;
  beat: number;
  /** Progress of the beat's tween, 0 to 1 (1 during the hold). */
  progress: number;
  phase: 'tween' | 'hold';
  terms: string[];
  t: number;
}
