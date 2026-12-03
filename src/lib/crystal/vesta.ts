// Reader for VESTA's own structure file (.vesta), D-132. VESTA writes plain text with keyword sections:
//   CELLP: a b c alpha beta gamma (Angstrom, degrees), then a line of standard uncertainties;
//   STRUC: one line per site of the asymmetric unit "index element label occupancy x y z ...", then a line of
//          uncertainties, ended by a line "0 0 0 0 0";
//   SYMOP: one line per operation "t1 t2 t3 W11 W12 W13 W21 W22 W23 W31 W32 W33 mult", ended by "-1.0 -1.0 -1.0 ...".
// @source S-043 (VESTA 3, Momma and Izumi 2011; the file layout is read from files VESTA writes, see OPEN_QUESTIONS
// Q-079). A site at fractional x is mapped by x' = W x + t. A file exported from a POSCAR carries only the
// identity, so its sites are read as they are. With more operations the set is checked to be a group (closed under
// products modulo lattice translations) before it is used; otherwise the file is refused rather than guessed at.
import { ParseError } from './errors';
import { fromParameters } from './lattice';
import type { Structure, Vec3 } from './types';

type Op = { W: number[][]; t: Vec3 };
const v3 = (f: (i: number) => number): Vec3 => [f(0), f(1), f(2)];

const mod1 = (x: number): number => {
  const r = x - Math.floor(x);
  return r > 1 - 1e-6 ? 0 : r;
};
const close1 = (a: number, b: number, tol: number): boolean => {
  const d = Math.abs(a - b) % 1;
  return d < tol || 1 - d < tol;
};

function section(lines: string[], key: string): number {
  return lines.findIndex((l) => l.trim().toUpperCase() === key);
}

function isGroup(ops: Op[]): boolean {
  const same = (a: Op, b: Op) =>
    a.W.every((r, i) => r.every((v, j) => v === b.W[i]![j])) && a.t.every((v, i) => close1(v, b.t[i]!, 1e-4));
  for (const a of ops)
    for (const b of ops) {
      const W = a.W.map((r) =>
        [0, 1, 2].map((j) => r[0]! * b.W[0]![j]! + r[1]! * b.W[1]![j]! + r[2]! * b.W[2]![j]!),
      );
      const t = v3((i) => {
        const r = a.W[i]!;
        return r[0]! * b.t[0] + r[1]! * b.t[1] + r[2]! * b.t[2] + a.t[i]!;
      });
      if (!ops.some((o) => same(o, { W, t }))) return false;
    }
  return true;
}

/** Is this text a VESTA file? */
export function looksLikeVesta(text: string): boolean {
  return (
    /^\s*#VESTA_FORMAT_VERSION/m.test(text) || (/^\s*CELLP\s*$/m.test(text) && /^\s*STRUC\s*$/m.test(text))
  );
}

export function parseVesta(text: string): { structure: Structure; warnings: string[] } {
  const lines = text.split(/\r?\n/);
  const warnings: string[] = [];
  const ic = section(lines, 'CELLP');
  if (ic < 0) throw new ParseError('this VESTA file has no CELLP section (cell parameters)');
  const p = (lines[ic + 1] ?? '').trim().split(/\s+/).map(Number);
  if (p.length < 6 || p.slice(0, 6).some((x) => !Number.isFinite(x) || x <= 0))
    throw new ParseError('CELLP must give a b c alpha beta gamma', ic + 2);
  const lattice = fromParameters(p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!);

  const is = section(lines, 'STRUC');
  if (is < 0) throw new ParseError('this VESTA file has no STRUC section (atom sites)');
  const sites: { el: string; f: Vec3 }[] = [];
  let partial = false;
  for (let i = is + 1; i < lines.length; i++) {
    const t = lines[i]!.trim().split(/\s+/);
    if (t[0] === '0' || t[0] === undefined || t[0] === '') break;
    // index element label occupancy x y z ... ; the next line holds uncertainties
    if (!/^\d+$/.test(t[0]) || t.length < 7) throw new ParseError('unexpected line in STRUC', i + 1);
    const el = t[1]!.replace(/[^A-Za-z]/g, '');
    const occ = Number(t[3]);
    const f = [Number(t[4]), Number(t[5]), Number(t[6])] as Vec3;
    if (!el || f.some((x) => !Number.isFinite(x)))
      throw new ParseError('a site needs an element and x y z', i + 1);
    if (Number.isFinite(occ) && occ < 0.999) partial = true;
    sites.push({ el: el[0]!.toUpperCase() + el.slice(1).toLowerCase(), f });
    i++; // uncertainties line
  }
  if (sites.length === 0) throw new ParseError('STRUC lists no atoms');
  if (partial)
    warnings.push(
      'Some sites are partly occupied; every site is placed as a full atom. Check the composition.',
    );

  const ops: Op[] = [];
  const iy = section(lines, 'SYMOP');
  if (iy >= 0)
    for (let i = iy + 1; i < lines.length; i++) {
      const v = lines[i]!.trim().split(/\s+/).map(Number);
      if (v.length < 12 || v[0]! <= -1) break;
      if (v.some((x) => !Number.isFinite(x))) throw new ParseError('unexpected line in SYMOP', i + 1);
      ops.push({ t: [v[0]!, v[1]!, v[2]!], W: [v.slice(3, 6), v.slice(6, 9), v.slice(9, 12)] });
    }
  if (ops.length === 0)
    ops.push({
      t: [0, 0, 0],
      W: [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ],
    });
  if (ops.length > 1 && !isGroup(ops))
    throw new ParseError(
      'the symmetry operations in this VESTA file do not form a group as read, so the full cell cannot be built safely. Export it from VESTA as POSCAR (File > Export Data > VASP) or CIF and open that.',
    );

  const species: string[] = [];
  const frac: Vec3[] = [];
  for (const s of sites) {
    const seen: Vec3[] = [];
    for (const o of ops) {
      const g = v3((i) => {
        const r = o.W[i]!;
        return mod1(r[0]! * s.f[0] + r[1]! * s.f[1] + r[2]! * s.f[2] + o.t[i]!);
      });
      if (seen.some((q) => q.every((x, i) => close1(x, g[i]!, 1e-3)))) continue;
      seen.push(g);
    }
    for (const g of seen) {
      species.push(s.el);
      frac.push(ops.length === 1 ? s.f : g);
    }
  }
  const it = section(lines, 'TITLE');
  const title = it >= 0 ? (lines[it + 1] ?? '').trim() : '';
  return { structure: { lattice, species, frac, ...(title ? { comment: title } : {}) }, warnings };
}
