// Colours of the 3D stage (M16.1): theme tones for light and dark pages and the two colour maps. Pure.
// @source S-057 (Okabe-Ito colour-blind-safe palette: atoms, the two signs), S-056 (WCAG contrast, checked in tests)
import { ATOM_PALETTE } from '../three/palette';
import type { Color } from './types';

export type Theme = 'light' | 'dark';

type Tone = Exclude<Color, `c${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}` | `#${string}`>;

const TONES: Record<Theme, Record<Tone, string>> = {
  // ink and muted follow --text and --border-strong in tokens.css; pos and neg are Okabe-Ito vermillion and blue. The
  // named tones (M18) are the figure palette: solid mid-tones that read on both pages, one per equation term.
  light: {
    ink: '#1f1e1b',
    muted: '#8a8780',
    accent: '#1463d1',
    pos: '#d55e00',
    neg: '#0072b2',
    paper: '#ffffff',
    rust: '#c4472b',
    orange: '#d9731a',
    amber: '#dda21a',
    green: '#2b8a57',
    blue: '#2f62c4',
    crimson: '#c8203f',
    teal: '#0b7f83',
    purple: '#7a2f91',
  },
  dark: {
    ink: '#ecebe6',
    muted: '#8a877d',
    accent: '#6cb4ff',
    pos: '#f08a3c',
    neg: '#56b4e9',
    paper: '#21201e',
    rust: '#e0694b',
    orange: '#ec8f3e',
    amber: '#e8b84a',
    green: '#53b581',
    blue: '#7ba3f0',
    crimson: '#f0667f',
    teal: '#43b9b9',
    purple: '#c48bd8',
  },
};

export const TONE_NAMES = Object.keys(TONES.light) as Tone[];
export const isTone = (c: Color): c is Tone => c in TONES.light;

/** A colour of the layer contract as #rrggbb for the given theme. */
export function resolveColor(c: Color, theme: Theme): string {
  if (c.startsWith('#')) return c;
  if (/^c[0-7]$/.test(c)) return ATOM_PALETTE[Number(c[1])]!;
  return TONES[theme][c as Tone];
}

export function hexToRgb01(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// Diverging: blue, near-white, orange (the two signs). Sequential: a perceptually ordered dark-blue to yellow ramp.
const DIVERGING = ['#0072b2', '#56b4e9', '#e8eef5', '#f0a35e', '#d55e00'];
const SEQUENTIAL = ['#26185f', '#1f5a8c', '#18877e', '#3fb05a', '#a3c93a', '#f6e04b'];

// One tone from pale to deep, by meaning, so a surface wears the tone its quantity has in the drawn figures (D-182): density
// teal, energies purple (deepest at the lowest energy, where the state settles), any other amount blue.
const TONED = {
  density: ['#e6f2f1', '#a9d5d3', '#5fb0b0', '#23888b', '#0a6064'],
  energy: ['#5b2470', '#8a4ba0', '#b685c6', '#d9bde2', '#f3eaf6'],
  amount: ['#e9effa', '#b3cbef', '#7aa3df', '#3f76c6', '#1f4e9a'],
} as const;
export type Colormap = 'diverging' | 'sequential' | keyof typeof TONED;

function ramp(stops: readonly string[], t: number): [number, number, number] {
  const x = Math.max(0, Math.min(1, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  const a = hexToRgb01(stops[i]!);
  const b = hexToRgb01(stops[i + 1]!);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

// Four tones are too pale for words on a white page, so text wears a darker shade of the same hue there (S-056, 4.5:1).
const TEXT_ON_LIGHT: Partial<Record<Tone, string>> = {
  pos: '#b04c00',
  orange: '#a4520a',
  amber: '#855d00',
  green: '#1f7446',
};

/** The colour of a label drawn in a tone: at least 4.5:1 against the panel, checked by a test. */
export function textColor(c: Color, theme: Theme): string {
  return (theme === 'light' && isTone(c) && TEXT_ON_LIGHT[c]) || resolveColor(c, theme);
}

/** Map values onto RGB triples (0..1) packed in one array. Diverging maps are symmetric about zero unless a range is given. */
export function colormap(values: readonly number[], kind: Colormap, range?: [number, number]): Float32Array {
  let lo = range?.[0] ?? Infinity;
  let hi = range?.[1] ?? -Infinity;
  if (!range)
    for (const v of values) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  if (kind === 'diverging' && !range) {
    const m = Math.max(Math.abs(lo), Math.abs(hi)) || 1;
    lo = -m;
    hi = m;
  }
  const span = hi - lo || 1;
  const out = new Float32Array(values.length * 3);
  const stops = kind === 'diverging' ? DIVERGING : kind === 'sequential' ? SEQUENTIAL : TONED[kind];
  values.forEach((v, i) => out.set(ramp(stops, (v - lo) / span), 3 * i));
  return out;
}
