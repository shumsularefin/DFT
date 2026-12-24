// Labels set as mathematics (M18, D-182). Expected runs follow the usual typesetting rules (variables italic, units and
// words upright), written out by hand.
import { describe, expect, it } from 'vitest';
import { mathHtml, mathPlain, mathRuns, textWidth, type Run } from './mathtext';

/** Compact form of the runs: i = italic, b = bold, ^ and _ = level. */
const runs = (s: string) =>
  mathRuns(s).map((r: Run) => {
    const mark = `${r.it ? 'i' : ''}${r.bold ? 'b' : ''}${r.lvl === 1 ? '^' : r.lvl === -1 ? '_' : ''}`;
    return mark ? `${mark}:${r.t}` : r.t;
  });

describe('mathRuns', () => {
  it.each([
    ['alpha', ['i:α']],
    ['Gamma', ['i:Γ']],
    ['hbar', ['i:ħ']],
    ['sigma_xx', ['i:σ', 'i_:xx']],
    ['|psi|^2', ['|', 'i:ψ', '|', '^:2']],
    ['E_F', ['i:E', 'i_:F']],
    ['k_x^2', ['i:k', 'i_:x', '^:2']],
    ['psi_{12}', ['i:ψ', '_:12']],
  ])('Greek and scripts: %s', (s, want) => {
    expect(runs(s)).toEqual(want);
  });

  it('leaves words that only contain a Greek name alone', () => {
    expect(runs('alphabet pieces')).toEqual(['alphabet pieces']);
    expect(runs('the sigma bond')).toEqual(['the ', 'i:σ', ' bond']);
  });

  it('nests a subscript inside a superscript with a small digit', () => {
    expect(runs('$T^{(e_1)}$')).toEqual(['i:T', '^:(', 'i^:e', '^:₁)']);
    expect(runs('$*T*^{(e_2)}$')).toEqual(['b:T', '^:(', 'i^:e', '^:₂)']);
  });

  it('mixes mathematics and words', () => {
    expect(runs('$H$ (eV)')).toEqual(['i:H', ' (eV)']);
    expect(runs('energy $E$ of band $n$')).toEqual(['energy ', 'i:E', ' of band ', 'i:n']);
    // between dollar signs everything is mathematics, also letters that are words outside
    expect(runs('$A$')).toEqual(['i:A']);
    expect(runs('A wave')).toEqual(['A wave']);
  });

  it('sets bold', () => {
    expect(runs('*a*_1')).toEqual(['b:a', '_:1']);
    expect(runs('*k* + *G*')).toEqual(['b:k', ' + ', 'b:G']);
  });

  it('sets the Bohr radius as a with a subscript 0', () => {
    expect(runs('r = 2 a0')).toEqual(['i:r', ' = 2 ', 'i:a', '_:0']);
    expect(runs('a0b')).not.toEqual(['i:a', '_:0', 'b']);
  });

  it('reads digits straight after a single letter as its index, and leaves words and formulas alone', () => {
    expect(mathHtml('b1 and C11')).toBe(
      '<i class="mv">b</i><sub>1</sub> and <i class="mv">C</i><sub>11</sub>',
    );
    expect(mathPlain('Nd4Cu4 has 2p3')).toBe('Nd4Cu4 has 2p3');
    expect(mathHtml('Nd4Cu4')).not.toContain('<sub>');
  });
  it('sets a letter index inside a script small as well', () => {
    expect(mathPlain('$*T*^{(e_j)}$')).toBe('T(eⱼ)');
  });
  it('uses a true minus sign before numbers and in exponents, and keeps hyphens in words', () => {
    expect(mathPlain('E = -3.4 eV')).toBe('E = −3.4 eV');
    expect(mathPlain('(-1, -2)')).toBe('(−1, −2)');
    expect(runs('Å^{-1}')).toEqual(['Å', '^:−1']);
    expect(runs('r^-2')).toEqual(['i:r', '^:−2']);
    expect(mathPlain('self-consistent k-mesh')).toBe('self-consistent k-mesh');
    expect(mathPlain('2024-05')).toBe('2024-05');
  });

  it('keeps a unit after a number upright and a variable italic', () => {
    expect(runs('5 K')).toEqual(['5 K']);
    expect(runs('K')).toEqual(['i:K']);
    expect(runs('3 m')).toEqual(['3 m']);
    expect(runs('1.2 eV/Å')).toEqual(['1.2 eV/Å']);
    expect(runs('13.6 eV')).toEqual(['13.6 eV']);
    // a Greek letter after a number is still a variable
    expect(runs('2 pi')).toEqual(['2 ', 'i:π']);
  });

  it('uses a true minus sign inside a stretch of mathematics', () => {
    expect(mathPlain('$E - V$')).toBe('E − V');
    expect(mathPlain('$-k$')).toBe('−k');
  });

  it('keeps a compound unit with a power upright', () => {
    expect(runs('1 J/m^2')).toEqual(['1 J/m', '^:2']);
    expect(runs('8 g/cm^3')).toEqual(['8 g/cm', '^:3']);
  });

  it('treats an unpaired dollar sign as text', () => {
    expect(mathPlain('cost $5')).toBe('cost $5');
    expect(runs('$a$ and $5')).toEqual(['i:a', ' and $5']);
    expect(mathPlain('$')).toBe('$');
    expect(mathPlain('$$')).toBe('$$');
  });

  it('terminates and loses nothing on odd input', () => {
    expect(mathRuns('')).toEqual([]);
    expect(mathPlain('*')).toBe('*');
    expect(mathPlain('_x')).toBe('_x');
    expect(mathPlain('a^')).toBe('a^');
  });
});

describe('mathHtml', () => {
  it('writes the runs as tags', () => {
    expect(mathHtml('sigma_xx')).toBe('<i class="mv">σ</i><sub><i class="mv">xx</i></sub>');
    expect(mathHtml('*k*^2')).toBe('<b>k</b><sup>2</sup>');
  });

  it.each([
    '<img src=x onerror=alert(1)>',
    '$<script>alert(1)</script>$',
    '*<b onclick="x">*',
    'a_{<i>}',
    'a^{"><svg onload=x>}',
    '&lt;script&gt;',
  ])('never lets a label inject markup: %s', (s) => {
    const html = mathHtml(s);
    const left = html.replace(/<i class="mv">|<\/?(b|i|sub|sup)>/g, '');
    expect(left).not.toMatch(/[<>"]/);
    expect(left).not.toMatch(/&(?!amp;|lt;|gt;|quot;)/);
    // and what is read back is the text that went in
    const back = left
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&');
    expect(back).toBe(mathPlain(s));
  });
});

describe('textWidth', () => {
  it('grows with the font size and ignores markup characters', () => {
    expect(textWidth('band', 20)).toBeCloseTo(2 * textWidth('band', 10));
    expect(textWidth('$H$', 12)).toBeCloseTo(textWidth('H', 12));
    expect(textWidth('x_2', 12)).toBeLessThan(textWidth('ox', 12));
    expect(textWidth('', 12)).toBe(0);
  });
});
