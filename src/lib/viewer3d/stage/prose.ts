// Captions and descriptions of a stage (M18): running text in which only the words written as formulas ("2p_z",
// "|psi|^2", "E_F") are set as mathematics. The rest stays plain, so the article "a" or a file name never changes.
import { mathHtml, mathPlain } from '../../figure/mathtext';
import { labelText } from '../labelText';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A word that carries a sub- or superscript; names in capitals (KPOINTS_OPT) are file names and tags. */
const isMath = (w: string): boolean =>
  /[A-Za-z0-9)|\]][_^][A-Za-z0-9{(+-]/.test(w) && !/[A-Z]{3,}_[A-Z]/.test(w) && !w.includes('*');

/** Splits running text, sends its formulas through `math` and the rest through `plain`. */
const set = (text: string, math: (s: string) => string, plain: (s: string) => string): string =>
  text
    .split(/(\s+)/)
    .map((w) => {
      if (!isMath(w)) return plain(w);
      const [, open, core, close] = /^(["'(]?(?![^()]*\)[_^]))(.*?)([.,;:!?"']*)$/.exec(w) ?? ['', '', w, ''];
      const formula = core!
        .replace(/\bd_z2\b/g, 'd_{z²}')
        .replace(/\bt_2g\b/g, 't_{2g}')
        .replace(/\^\(([^()]+)\)/g, '^{$1}');
      return plain(open!) + math(labelText(formula)) + plain(close!);
    })
    .join('');

/** The text as HTML; the input is escaped. */
export const proseHtml = (text: string): string => set(text, mathHtml, esc);

/** The text as plain Unicode, for places that take no markup (the options of a list). */
export const prosePlain = (text: string): string => set(text, mathPlain, (s) => s);
