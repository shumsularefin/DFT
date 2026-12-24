// The board of an explainer (M18, D-182): several panels that read one clock. Given a time, it returns the shapes of every
// panel, the readouts and the description. The server calls it at time 0 for the still; the player calls it every frame.
// The camera is part of the timeline (a function of time, not of what was shown before), so scrubbing back shows exactly
// the picture that playing showed.
import { compile, ease, sample, type Compiled } from '../explainer/timeline';
import type {
  ArtPanel,
  ExplainerDef,
  Params,
  PlotPanel,
  Sample,
  TablePanel,
  View3D,
} from '../explainer/types';
import type { Readout } from '../viewer3d/types';
import { drawPlot, drawTable } from './plot2d';
import type { Panel } from './prim';
import { drawScene, fitView, mixView, turnView, type Turn, type View } from './space';

export const MAIN = { W: 600, H: 400 };
export const HALF = { W: 300, H: 200 };
export const WIDE = { W: 440, H: 210 };

const SWAY_MS = 13_000;
const CAMERA_MS = 1100;

export interface PanelInfo {
  id: string;
  title: string;
  size: { W: number; H: number };
  wide: boolean;
}

export interface BoardFrame {
  sample: Sample;
  /** Shapes by panel, in the order of `panels`. */
  panels: Panel[];
  describe: string;
  readouts: Readout[];
}

/** Step parameters count in whole steps; `id~` carries the exact value so a shape can grow in instead of popping. */
export function withSmooth(def: ExplainerDef, c: Compiled, s: Sample): Params {
  const out: Params = { ...s.params };
  const from = s.beat === 0 ? c.start : c.ends[s.beat - 1]!;
  const to = c.ends[s.beat]!;
  const k = ease(c.spans[s.beat]!.ease, s.progress);
  for (const p of def.params) {
    const a = from[p.id];
    const b = to[p.id];
    if (typeof a === 'number' && typeof b === 'number') out[`${p.id}~`] = a + (b - a) * k;
  }
  out['~t'] = s.t / 1000;
  return out;
}

/** The exact value of a parameter during a tween (whole at rest). */
export const smooth = (p: Params, id: string): number => Number(p[`${id}~`] ?? p[id]);
/** How far item i of a growing list has appeared: 0 before its turn, 1 after. */
export const grown = (value: number, i: number): number => {
  const x = Math.min(1, Math.max(0, value - i));
  return 1 - (1 - x) * (1 - x);
};
/** Story time in seconds, for motion that repeats while a beat is held. */
export const seconds = (p: Params): number => Number(p['~t'] ?? 0);

type Source =
  | { kind: 'view'; v: View3D }
  | { kind: 'art'; v: ArtPanel }
  | { kind: 'plot'; v: PlotPanel }
  | { kind: 'table'; v: TablePanel };

export class Board {
  readonly c: Compiled;
  /** The panels beside the main one. */
  readonly side: PanelInfo[];
  private readonly sources: { src: Source; size: { W: number; H: number } }[];
  private readonly views: View[] = [];
  private readonly sway: number = 0;

  constructor(
    readonly def: ExplainerDef,
    reduced = false,
  ) {
    this.c = compile(def, reduced);
    const all: Source[] = [
      ...def.views.slice(0, 1).map((v): Source => ({ kind: 'view', v })),
      ...(def.art ?? []).map((v): Source => ({ kind: 'art', v })),
      ...(def.plots ?? []).map((v): Source => ({ kind: 'plot', v })),
      ...(def.tables ?? []).map((v): Source => ({ kind: 'table', v })),
    ];
    const lead = all.find((s) => (def.lead ? s.v.id === def.lead : true))!;
    const rest = all.filter((s) => s !== lead);
    const odd = rest.length % 2 === 1;
    this.side = rest.map(({ v }, i) => {
      const wide = odd && i === 0;
      return { id: v.id === 'main' ? 'view' : v.id, title: v.title, wide, size: wide ? WIDE : HALF };
    });
    this.sources = [{ src: lead, size: MAIN }, ...rest.map((src, i) => ({ src, size: this.side[i]!.size }))];
    const view = this.sources.find((s) => s.src.kind === 'view');
    if (!view) return;
    const v = view.src.v as View3D;

    // the frames of every beat at rest; beats that share a camera share one framing
    const still = def.beats.map((b, i) => ({
      frame: v.build(this.at(this.c.starts[i]! + this.c.spans[i]!.ms).p),
      groups: b.groups ?? null,
    }));
    let spec = def.beats[0]!.camera ?? still[0]!.frame.camera;
    const specs = def.beats.map((b, i) => (spec = b.camera ?? still[i]!.frame.camera ?? spec));
    const headOn = specs.some((x) => x === 'top' || x === 'front' || x === 'side');
    this.sway = reduced ? 0 : ((v.sway ?? (headOn ? 0 : 7)) * Math.PI) / 180;
    const turns: Turn[] = [{ yaw: 0, pitch: 0 }];
    if (this.sway) turns.push({ yaw: this.sway, pitch: 0 }, { yaw: -this.sway, pitch: 0 });
    const keys = specs.map((x, i) => JSON.stringify(x ?? 'iso') + (v.fit === 'beat' ? i : ''));
    const done = new Map<string, View>();
    keys.forEach((key, i) => {
      let w = done.get(key);
      if (!w) {
        w = fitView(
          still.filter((_, j) => keys[j] === key),
          specs[i],
          view.size,
          turns,
          view.size === MAIN ? 24 : 14,
        );
        done.set(key, w);
      }
      this.views.push(w);
    });
  }

  private at(t: number): { s: Sample; p: Params } {
    const s = sample(this.def, this.c, t);
    return { s, p: withSmooth(this.def, this.c, s) };
  }

  /** The view at a time: the beat's own framing, eased in from the last one, with the slow sway on top. */
  private viewAt(s: Sample, turn: Turn): View {
    const i = s.beat;
    let v = this.views[i]!;
    if (i > 0 && this.views[i - 1] !== v) {
      // the camera arrives with the beat: a beat that cuts, as every beat does under reduced motion, cuts its camera too
      const ms = Math.min(CAMERA_MS, this.c.spans[i]!.ms);
      v = mixView(this.views[i - 1]!, v, ms > 0 ? ease('inOut', (s.t - this.c.starts[i]!) / ms) : 1);
    }
    return turnView(v, {
      yaw: turn.yaw + this.sway * Math.sin((2 * Math.PI * s.t) / SWAY_MS),
      pitch: turn.pitch,
    });
  }

  render(t: number, turn: Turn = { yaw: 0, pitch: 0 }, opts: { maxTriangles?: number } = {}): BoardFrame {
    const { s, p } = this.at(t);
    const describe: string[] = [];
    let readouts: Readout[] = [];
    const panels = this.sources.map(({ src, size }): Panel => {
      switch (src.kind) {
        case 'view': {
          const f = src.v.build(p);
          describe.push(f.describe);
          if (f.readouts?.length) readouts = f.readouts;
          return {
            ...size,
            prims: drawScene(f, {
              ...size,
              view: this.viewAt(s, turn),
              groups: this.def.beats[s.beat]!.groups ?? null,
              ...(size === MAIN ? {} : { labelSize: 12 }),
              ...opts,
            }),
          };
        }
        case 'art': {
          const r = src.v.build(p, size);
          describe.push(r.describe);
          if (r.readouts?.length) readouts = r.readouts;
          return { ...size, prims: r.prims };
        }
        case 'plot': {
          const d = src.v.build(p);
          describe.push(d.describe);
          return { ...size, prims: drawPlot(d, size) };
        }
        case 'table': {
          const d = src.v.build(p);
          describe.push(d.caption);
          return { ...size, prims: drawTable(d, size) };
        }
      }
    });
    return { sample: s, panels, describe: describe.join(' '), readouts };
  }
}
