// The Volume tab's number-to-slider and number-to-colour maps (D-160 and the volumetric cards), kept apart from the
// DOM code so they can be tested. The colour maps are display choices, not data.
/** What the level slider needs of a loaded field: its kind and its smallest and largest value. */
export interface LevelRange {
  file: { kind: string };
  st: { min: number; max: number };
}

/** A value as the Volume tab prints it: four decimals, or exponent form when very large or very small. */
export const fmt = (x: number) =>
  Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-3 && x !== 0) ? x.toExponential(3) : x.toFixed(4);

/** Level from the slider (0 to 1000): a share of the largest |value| (squared, so small levels are reachable) for
 * densities and ELF, and a point between the smallest and largest value for a potential. */
export function levelFromSlider(l: LevelRange, r: number): number {
  const t = r / 1000;
  if (l.file.kind === 'potential') return l.st.min + (l.st.max - l.st.min) * t;
  const m = Math.max(Math.abs(l.st.min), Math.abs(l.st.max));
  return m * t * t;
}
export function sliderFromLevel(l: LevelRange, level: number): number {
  if (l.file.kind === 'potential')
    return Math.round((1000 * (level - l.st.min)) / (l.st.max - l.st.min || 1));
  const m = Math.max(Math.abs(l.st.min), Math.abs(l.st.max)) || 1;
  return Math.round(1000 * Math.sqrt(Math.min(1, Math.abs(level) / m)));
}

/** A colour for t in [0, 1]: dark blue to yellow (sequential), or blue, white, red around 0 (signed). */
export function colour(t: number, signed: boolean): [number, number, number] {
  const c = Math.max(0, Math.min(1, t));
  const stops: [number, number, number][] = signed
    ? [
        [33, 102, 172],
        [247, 247, 247],
        [178, 24, 43],
      ]
    : [
        [68, 1, 84],
        [59, 82, 139],
        [33, 145, 140],
        [94, 201, 98],
        [253, 231, 37],
      ];
  const x = c * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  const a = stops[i]!;
  const b = stops[i + 1]!;
  return [0, 1, 2].map((k) => Math.round(a[k]! + (b[k]! - a[k]!) * f)) as [number, number, number];
}
export function scaleOf(s: { min: number; max: number }, signed: boolean): (v: number) => number {
  if (signed) {
    const m = Math.max(Math.abs(s.min), Math.abs(s.max)) || 1;
    return (v) => 0.5 + v / (2 * m);
  }
  const span = s.max - s.min || 1;
  return (v) => (v - s.min) / span;
}
