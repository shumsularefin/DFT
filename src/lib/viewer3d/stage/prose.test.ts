// Captions (M18): formulas in running text are set as mathematics, everything else is left alone.
import { describe, expect, it } from 'vitest';
import { proseHtml, prosePlain } from './prose';

const bare = (s: string) => proseHtml(s).replace(/ class="mv"/g, '');

describe('proseHtml', () => {
  it('sets sub- and superscripts, with the punctuation outside', () => {
    expect(bare('the 2p_z orbital')).toBe('the 2<i>p</i><sub><i>z</i></sub> orbital');
    expect(bare('(r_c), at |psi|^2.')).toBe('(<i>r</i><sub><i>c</i></sub>), at |<i>ψ</i>|<sup>2</sup>.');
    expect(bare('t_2g')).toBe('<i>t</i><sub>2</sub><sub><i>g</i></sub>');
  });
  it('leaves words, the article a, tags, file names and starred names as they are', () => {
    for (const s of ['a band of k-points in a cell', 'KPOINTS_OPT and LDAUU', 'the m* of 2*3', 'ion 2 of 5'])
      expect(proseHtml(s)).toBe(s);
  });
  it('escapes its input, in words and in formulas', () => {
    expect(proseHtml('<img src=x> & a_<b>')).not.toMatch(/<img|<b>/);
    expect(proseHtml('E_F<script>')).not.toContain('<script>');
  });
  it('has a plain form without underscores for lists', () => {
    expect(prosePlain('Cu d_xy (e_g)')).not.toMatch(/[_<]/);
  });
});
