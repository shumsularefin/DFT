// The live equation of an explainer (M17.3, D-177). The site renders math at build time as MathML only (no KaTeX CSS or
// fonts, astro.config.mjs), and KaTeX's MathML output drops \htmlData. So each tagged term is swapped for a sentinel
// \textcolor, rendered, and the sentinel colour is turned back into data-term on the <mstyle> that KaTeX emits. The result
// is plain MathML whose terms the player can light and the reader can hover (a title gives the meaning; the keyboard
// reaches the same terms through the card's term buttons). Build time only.
import katex from 'katex';

const TAG = /\\htmlData\{term=([a-z0-9-]+)\}/g;
const sentinel = (i: number) => `#0a0b${i.toString(16).padStart(2, '0')}`;

const escAttr = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** TeX with the term tags removed (for the annotation and for copying). */
export const plainTex = (tex: string): string => tex.replace(TAG, '');

/** MathML of the equation with `data-term` on every tagged term. Throws on a TeX error, so a broken equation fails the build. */
export function renderEquation(
  tex: string,
  labels: Record<string, string> = {},
  tones: Record<string, string | undefined> = {},
): string {
  const ids: string[] = [];
  const swapped = tex.replace(TAG, (_m, id: string) => {
    ids.push(id);
    return `\\textcolor{${sentinel(ids.length - 1)}}`;
  });
  let html = katex.renderToString(swapped, {
    displayMode: true,
    output: 'mathml',
    strict: 'ignore',
    throwOnError: true,
  });
  ids.forEach((id, i) => {
    const label = labels[id] ? ` title="${escAttr(labels[id])}"` : '';
    html = html
      .split(`mathcolor="${sentinel(i)}"`)
      .join(`data-term="${id}" class="xp-term${tones[id] ? ` xc-${tones[id]}` : ''}"${label}`);
  });
  // the annotation carries the TeX a reader copies: give it without sentinels or tags
  html = html.replace(
    /<annotation encoding="application\/x-tex">[\s\S]*?<\/annotation>/,
    `<annotation encoding="application/x-tex">${escAttr(plainTex(tex))}</annotation>`,
  );
  if (/0a0b[0-9a-f]{2}/.test(html)) throw new Error('equation: a term tag was not converted');
  return html;
}
