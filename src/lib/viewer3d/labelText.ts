// The short forms the scenes write, turned into the notation of a book (M18, D-182). Small and pure: captions use it too.
const LOW = '₀₁₂₃₄₅₆₇₈₉';
const low = (d: string) => LOW[Number(d)]!;

/**
 * Labels as they are printed in a book, from the short forms the scenes write: numbers and axes under their letter ("x1",
 * "4a1", "Gx", "V/V0"), powers, roots, formulas ("TiO2", "Cu3+") and units ("5.64 A"). Only known patterns change.
 */
export const labelText = (s: string): string =>
  s
    .replace(/_x2-y2\b/g, '_{x²-y²}')
    .replace(/(?<=\S) x (?=\d)/g, ' × ')
    .replace(
      /(, ?x ?|\(x )(\d+)(?=\))/g,
      (_, a: string, d: string) => `${a[0]}${a[0] === ',' ? ' ' : ''}× ${d}`,
    )
    .replace(/(\d)\*(?=\d)/g, '$1∗')
    .replace(/(?<![A-Za-z_$^])([a-ce-hkmnqrtxyzEV])(\d)(?![\d.A-Za-z+-])/g, '$1_$2')
    .replace(/(?<![A-Za-z_$^])eps(\d)/g, 'eps_$1')
    .replace(/(?<![A-Za-z_$^])([kGL])([xyz])\b/g, '$1_$2')
    .replace(/\brc\b/g, 'r_c')
    .replace(/\bFmax\b/g, 'F_{max}')
    .replace(/\bt2g\b/g, 't_{2g}')
    .replace(/\beg\b/g, 'e_g')
    .replace(/\bsqrt\(/g, '√(')
    .replace(/\b(\d+)e-(\d+)\b/g, (_, m: string, e: string) => `${m === '1' ? '' : `${m} × `}10^-${e}`)
    .replace(/\^(-?\d+\.\d+)/g, '^{$1}')
    .replace(/\blog10\b/g, 'log_{10}')
    .replace(/\b(La|Cu)3\+/g, '$1³⁺')
    .replace(/\b((?:[A-Z][a-z]?)*O)(\d)\b/g, (_, f: string, d: string) => f + low(d))
    .replace(/\b(?=[ABC]*2)([ABC2]{2,4})\b/g, (m) => m.replace(/\d/g, low))
    .replace(/(\d) A\b/g, '$1 Å')
    .replace(/1\/A\b/g, '1/Å');
