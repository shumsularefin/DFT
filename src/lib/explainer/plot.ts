// Small numeric helpers for plots (M17.1, D-177): sample a function, pick round ticks, find a y range. Pure. The drawing
// itself is the figure engine's (src/lib/figure/plot2d.ts).

/** Sample f on [x0, x1] at n points. Non-finite values are dropped (a pole never draws a vertical line). */
export function sampleFn(f: (x: number) => number, x0: number, x1: number, n = 200): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n - 1);
    const y = f(x);
    if (Number.isFinite(y)) out.push([x, y]);
  }
  return out;
}

/** Round tick values covering [lo, hi]: steps of 1, 2 or 5 times a power of ten, about `count` of them. */
export function niceTicks(lo: number, hi: number, count = 5): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / Math.max(1, count);
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  const step = (m >= 7 ? 10 : m >= 3 ? 5 : m >= 1.5 ? 2 : 1) * p;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step)
    out.push(Math.abs(v) < step * 1e-9 ? 0 : +v.toPrecision(12));
  return out;
}

/** The y range of some points with a margin, always including 0 (so the axis is in view). */
export function yRangeOf(sets: readonly [number, number][][], margin = 0.08): [number, number] {
  let lo = 0;
  let hi = 0;
  for (const s of sets)
    for (const [, y] of s) {
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
  const pad = (hi - lo || 1) * margin;
  return [lo - (lo < 0 ? pad : 0), hi + pad];
}
