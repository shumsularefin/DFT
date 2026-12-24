// One palette in two places (M18, D-182): the canvas reads palette3d.ts, the still and the equation read CSS. They must
// agree in both themes, and words must be readable on the panel.
// @source S-056 (WCAG 2.x: relative luminance and the 4.5:1 contrast of text)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hexToRgb01, resolveColor, textColor, TONE_NAMES, type Theme } from '../viewer3d/palette3d';
import type { Color } from '../viewer3d/types';
import { MUTED_TEXT } from './prim';

const read = (p: string) =>
  readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const FIGURE = read('../../components/figure/figure.css');
const EXPLAINER = read('../../components/explainer/explainer.css');
const TOKENS = read('../../styles/tokens.css');

/** Custom properties of every rule with exactly this selector. */
function vars(css: string, selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    if (m[1]!.trim() === selector)
      for (const v of m[2]!.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[v[1]!] = v[2]!.trim();
  return out;
}
const SELECTORS = {
  light: ':root',
  dark: ":root[data-theme='dark']",
  'dark by the system': ":root:not([data-theme='light'])",
} as const;
const themeOf = (k: string): Theme => (k === 'light' ? 'light' : 'dark');
const tokens = (theme: Theme) => ({
  ...vars(TOKENS, ':root'),
  ...(theme === 'dark' ? vars(TOKENS, SELECTORS.dark) : {}),
});

const FROM_TOKENS = ['ink', 'muted', 'paper'];
const NAMED = TONE_NAMES.filter((t) => !FROM_TOKENS.includes(t));

/** The declaration of a property for an element with these classes: the last rule with the most classes wins. */
function declared(classes: string[], prop: string): string | undefined {
  let best: { n: number; v: string } | undefined;
  for (const m of FIGURE.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    for (const sel of m[1]!.split(',').map((s) => s.trim())) {
      if (!/^(\.[\w-]+)+$/.test(sel)) continue;
      const need = sel.slice(1).split('.');
      const v = new RegExp(`(?:^|[;\\s])${prop}\\s*:\\s*([^;]+);`).exec(m[2]!)?.[1]?.trim();
      if (v && need.every((c) => classes.includes(c)) && need.length >= (best?.n ?? 0))
        best = { n: need.length, v };
    }
  return best?.v;
}
/** Follow var(--x, fallback) to a hex colour. */
function hexOf(value: string, table: Record<string, string>): string {
  const m = /^var\((--[\w-]+)(?:,\s*(.+))?\)$/.exec(value);
  if (!m) return value;
  return hexOf(table[m[1]!] ?? m[2] ?? 'missing', table);
}

describe.each(Object.keys(SELECTORS) as (keyof typeof SELECTORS)[])('figure.css, %s', (key) => {
  const theme = themeOf(key);
  const css = vars(FIGURE, SELECTORS[key]);
  it('has every tone of the palette, with the same value', () => {
    expect(Object.fromEntries(NAMED.map((t) => [t, css[`--fg-${t}`]]))).toEqual(
      Object.fromEntries(NAMED.map((t) => [t, resolveColor(t, theme)])),
    );
  });
  it('has the text shade of every tone, with the same value', () => {
    expect(Object.fromEntries(NAMED.map((t) => [t, css[`--fg-${t}-t`] ?? css[`--fg-${t}`]]))).toEqual(
      Object.fromEntries(NAMED.map((t) => [t, textColor(t, theme)])),
    );
  });
});

describe.each(['light', 'dark'] as const)('classes and canvas agree, %s', (theme) => {
  const table = {
    ...tokens(theme),
    ...vars(EXPLAINER, '.xp'),
    ...vars(FIGURE, theme === 'light' ? SELECTORS.light : SELECTORS.dark),
  };
  const css = (classes: string[], prop: string) => hexOf(declared(classes, prop) ?? 'missing', table);

  it.each(TONE_NAMES)('%s: fills, lines, words and equation terms', (t) => {
    expect(css([`fs-${t}`], 'stroke'), 'line').toBe(resolveColor(t, theme));
    expect(css([`ff-${t}`], 'fill'), 'filled shape').toBe(resolveColor(t, theme));
    const words = t === 'muted' ? MUTED_TEXT[theme] : textColor(t, theme);
    expect(css(['fg-t', `ff-${t}`], 'fill'), 'words').toBe(words);
    if (NAMED.includes(t)) expect(css([`xc-${t}`], 'color'), 'equation term').toBe(words);
  });
});

const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb01(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe('contrast of words on the panel', () => {
  it('is computed as WCAG defines it', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 9);
    expect(contrast('#ffffff', '#ffffff')).toBe(1);
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 2); // the well-known lightest grey that passes
  });

  describe.each(['light', 'dark'] as const)('%s', (theme) => {
    const table = { ...tokens(theme), ...vars(EXPLAINER, '.xp') };
    const page = hexOf('var(--fg-page)', table);
    it('the panel is the paper tone', () => {
      expect(page).toBe(resolveColor('paper', theme));
    });
    it.each(TONE_NAMES.filter((t) => t !== 'paper'))('%s reaches 4.5:1', (t) => {
      const words = t === 'muted' ? MUTED_TEXT[theme] : textColor(t, theme);
      expect(contrast(words, page)).toBeGreaterThanOrEqual(4.5);
    });
  });

  it('literal and atom colours keep their value as text', () => {
    for (const c of ['#123456', 'c3'] as Color[])
      expect(textColor(c, 'light')).toBe(resolveColor(c, 'light'));
  });
});
