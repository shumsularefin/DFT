// The explainer timeline (M17.1, D-177): time in, one parameter set out. Pure, deterministic and the only clock every
// panel reads, so a moving marker is at the same value in the plot, the cross-section and the 3D view at every frame.
// Beat i tweens from the end values of beat i - 1 (beat -1 is the parameter defaults) to its own end values, then holds.
// Numbers glide; integer steps advance one at a time so each new term of a sum is seen; choices switch when a beat starts.
import type { ParamDef, Params } from '../viewer3d/types';
import type { Beat, Ease, ExplainerDef, Sample } from './types';

export const DEFAULT_HOLD = 900;

/** Easing curves on [0, 1]. `cut` is 1 everywhere (the end value at once). */
export function ease(kind: Ease, k: number): number {
  const x = Math.min(1, Math.max(0, k));
  switch (kind) {
    case 'linear':
      return x;
    case 'out':
      return 1 - (1 - x) * (1 - x);
    case 'cut':
      return 1;
    case 'inOut':
    default:
      return x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x);
  }
}

export interface Compiled {
  /** Parameter values at the end of each beat. */
  ends: Params[];
  /** Values before the first beat (the defaults). */
  start: Params;
  /** Start time of each beat in ms, and the total. */
  starts: number[];
  total: number;
  /** Tween and hold length of each beat after reduced motion is applied. */
  spans: { ms: number; hold: number; ease: Ease }[];
}

export function compile(def: Pick<ExplainerDef, 'params' | 'beats'>, reducedMotion = false): Compiled {
  const start: Params = Object.fromEntries(def.params.map((p) => [p.id, p.value]));
  const ends: Params[] = [];
  const starts: number[] = [];
  const spans: Compiled['spans'] = [];
  let prev = start;
  let t = 0;
  for (const b of def.beats) {
    const e = { ...prev, ...b.to };
    ends.push(e);
    starts.push(t);
    const cut = reducedMotion || b.ease === 'cut';
    const span = {
      ms: cut ? 0 : Math.max(0, b.ms),
      hold: Math.max(0, b.hold ?? DEFAULT_HOLD),
      ease: (cut ? 'cut' : (b.ease ?? 'inOut')) as Ease,
    };
    spans.push(span);
    t += span.ms + span.hold;
    prev = e;
  }
  return { ends, start, starts, total: t, spans };
}

function blend(p: ParamDef, from: number, to: number, k: number): number {
  if (p.kind === 'step') {
    // one integer at a time, so the reader sees each step, and never past the target
    const v = from + (to - from) * k;
    return to >= from ? Math.min(to, Math.floor(v + 1e-9)) : Math.max(to, Math.ceil(v - 1e-9));
  }
  return from + (to - from) * k;
}

/** Parameter values a fraction `k` (eased already) of the way from `a` to `b`. */
export function between(params: ParamDef[], a: Params, b: Params, k: number): Params {
  const out: Params = {};
  for (const p of params) {
    const x = a[p.id];
    const y = b[p.id];
    if (typeof x === 'number' && typeof y === 'number') {
      let v = blend(p, x, y, k);
      if (p.kind === 'time' && p.period > 0) v = ((v % p.period) + p.period) % p.period;
      out[p.id] = v;
    } else out[p.id] = (k > 0 ? y : x) as never;
  }
  return out;
}

/** Index of the beat playing at time t (clamped to the last beat). */
export function beatAt(c: Compiled, t: number): number {
  let i = 0;
  while (i + 1 < c.starts.length && t >= c.starts[i + 1]!) i++;
  return i;
}

/** Everything the panels need at time t (milliseconds from the start, clamped to the timeline). */
export function sample(def: ExplainerDef, c: Compiled, tMs: number): Sample {
  const t = Math.min(c.total, Math.max(0, tMs));
  const i = beatAt(c, t);
  const span = c.spans[i]!;
  const local = t - c.starts[i]!;
  const raw = span.ms > 0 ? Math.min(1, local / span.ms) : 1;
  const k = ease(span.ease, raw);
  const from = i === 0 ? c.start : c.ends[i - 1]!;
  const beat: Beat = def.beats[i]!;
  return {
    params: between(def.params, from, c.ends[i]!, k),
    beat: i,
    progress: raw,
    phase: raw < 1 ? 'tween' : 'hold',
    terms: beat.terms ?? [],
    t,
  };
}

/** Time at which beat i starts, for previous and next buttons and the scrub marks. */
export const beatStart = (c: Compiled, i: number): number =>
  c.starts[Math.min(c.starts.length - 1, Math.max(0, i))] ?? 0;

/** Time at which beat i has reached its end values (start of its hold). */
export const beatSettled = (c: Compiled, i: number): number => {
  const j = Math.min(c.starts.length - 1, Math.max(0, i));
  return (c.starts[j] ?? 0) + (c.spans[j]?.ms ?? 0);
};
