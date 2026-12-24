// Text on a figure (M18, D-182). One string becomes runs: upright words, italic variables, Greek letters, sub- and
// superscripts. The same runs feed the SVG still, the live canvas and the HTML labels, so "sigma_xx", "|psi|^2" or
// "r = 2 a0" read as mathematics everywhere instead of as program text. `$...$` marks a stretch
// that is all mathematics, inside a longer label or as the whole of it ("$H$ (eV)").
export interface Run {
  t: string;
  /** Italic serif: a variable. */
  it?: boolean;
  bold?: boolean;
  /** 1 superscript, -1 subscript. */
  lvl?: 1 | -1;
}

const GREEK: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  eps: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  phi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Sigma: 'Σ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
  hbar: 'ħ',
};

const SCRIPT = /^([_^])(\{[^}]*\}|[+-]?[0-9]+|[A-Za-zα-ω]+'?|[↑↓])/;
/** Single letters that are words or units, not variables, in running text. */
const NOT_VARIABLE = new Set(['A', 'a', 'I', 'Å']);

const greekIn = (s: string) => s.replace(/[A-Za-z]+/g, (w) => GREEK[w] ?? w);
const isLetters = (s: string) => /^[A-Za-zα-ωΑ-Ωħ]/.test(s);

const SUB_FROM = '0123456789aehijklmnoprstuvx';
const SUB_TO = '₀₁₂₃₄₅₆₇₈₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ';
/** A subscript inside a script ("T^{(e_j)}") has no room for a third level: it uses the small Unicode character. */
const inner = (s: string) =>
  s.replace(/_([0-9aehijklmnoprstuvx])(?![A-Za-z])/g, (_, c: string) => SUB_TO[SUB_FROM.indexOf(c)]!);

/** Split a label into runs. */
export function mathRuns(input: string): Run[] {
  const out: Run[] = [];
  // odd pieces lie between two dollar signs; an unpaired sign is ordinary text
  const pieces = input.split(/\$([^$]+)\$/);
  pieces.forEach((s, i) => addRuns(out, s, i % 2 === 1));
  return out;
}

function addRuns(out: Run[], input: string, all: boolean): void {
  let s = input;
  const push = (r: Run) => {
    const p = out[out.length - 1];
    if (p && p.it === r.it && p.bold === r.bold && p.lvl === r.lvl) p.t += r.t;
    else if (r.t) out.push(r);
  };
  let afterNumber = false;
  // inside a unit such as J/m^2 or g/cm^3, where letters stay upright
  let unit = false;
  while (s) {
    const sc = SCRIPT.exec(s);
    if (sc && out.length) {
      const body = greekIn(inner(sc[2]!.replace(/^\{|\}$/g, ''))).replace(/-/g, '−');
      const lvl = sc[1] === '^' ? 1 : -1;
      for (const part of body.match(/[A-Za-zα-ω']+|[^A-Za-zα-ω']+/g) ?? [])
        push({ t: part, lvl, ...(isLetters(part) && part.length <= 3 ? { it: true } : {}) });
      s = s.slice(sc[0].length);
      afterNumber = false;
      continue;
    }
    const bold = /^\*([^*]+)\*/.exec(s);
    if (bold) {
      push({ t: greekIn(bold[1]!), bold: true });
      s = s.slice(bold[0].length);
      continue;
    }
    // a letter with its index written straight after it: a1, C11, and the Bohr radius a0
    const indexed = /^([A-Za-z])(\d{1,2})(?![A-Za-z0-9])/.exec(s);
    if (indexed && !/[A-Za-z0-9]$/.test(input.slice(0, input.length - s.length))) {
      push({ t: indexed[1]!, it: true });
      push({ t: indexed[2]!, lvl: -1 });
      s = s.slice(indexed[0].length);
      afterNumber = false;
      continue;
    }
    const w = /^[A-Za-zα-ωΑ-Ωħ]+/.exec(s);
    if (w) {
      const g = GREEK[w[0]];
      const t = g ?? w[0];
      const next = s.slice(w[0].length);
      const scripted = SCRIPT.test(next);
      if (unit && !g) {
        push({ t });
        s = next;
        unit = false;
        continue;
      }
      const inUnit = afterNumber && !all && /^\/[A-Za-z]/.test(next);
      const apostrophe = /['’]$/.test(input.slice(0, input.length - s.length));
      const single =
        t.length === 1 &&
        !(NOT_VARIABLE.has(t) && !scripted) &&
        !(afterNumber && !g && !scripted) &&
        !apostrophe;
      push(all || g || single || (scripted && t.length <= 2) ? { t, it: true } : { t });
      s = next;
      afterNumber = false;
      unit = inUnit;
      continue;
    }
    const other = /^[^A-Za-zα-ωΑ-Ωħ_^*]+/.exec(s) ?? [s[0]!];
    const t = other[0];
    push({ t: all ? t.replace(/-/g, '−') : t.replace(/(^|[\s(,=])-(?=[\d.])/g, '$1−') });
    afterNumber = /[\d.]\s*$/.test(t);
    s = s.slice(t.length);
  }
}

/** The label as one plain Unicode string (for titles and accessible names). */
export const mathPlain = (s: string): string =>
  mathRuns(s)
    .map((r) => r.t)
    .join('');

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The label as HTML: <i>, <b>, <sub>, <sup>. Input is escaped. */
export function mathHtml(s: string): string {
  return mathRuns(s)
    .map((r) => {
      let h = esc(r.t);
      if (r.it) h = `<i class="mv">${h}</i>`;
      if (r.bold) h = `<b>${h}</b>`;
      if (r.lvl) h = r.lvl > 0 ? `<sup>${h}</sup>` : `<sub>${h}</sub>`;
      return h;
    })
    .join('');
}

/** Rough width of a label in pixels at a font size (no DOM: used to frame a picture around its labels). */
export function textWidth(s: string, size: number): number {
  let w = 0;
  for (const r of mathRuns(s)) w += r.t.length * size * (r.lvl ? 0.36 : 0.54);
  return w;
}
