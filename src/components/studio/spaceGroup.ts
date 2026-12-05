// The Material Builder's space group, from moyo (D-171). The Info panel, the Symmetry tab, the tolerance scan and
// the structural report all show this one result, so the Builder never shows two answers for one structure. moyo runs
// in a Web Worker (symmetry-client.ts) shared with the other Symmetry tools; the first request starts it.
// @source S-032 (moyo: space group, operations, symbols), S-105 (Hermann-Mauguin symbols, crystal systems),
// S-034 (operations written as x, y, z, as in a CIF)
import { formatSymopComponent } from '../../lib/crystal/cif';
import { parsePoscar } from '../../lib/crystal/poscar';
import { SymmetryClient } from '../../lib/crystal/symmetry-client';
import type { SymmetryOperation, SymmetryResult } from '../../lib/crystal/symmetry';

let shared: SymmetryClient | null = null;
/** One symmetry worker for the whole Builder. */
export const sharedSymmetryClient = (): SymmetryClient => (shared ??= new SymmetryClient());

/** The tolerances of the scan in the Symmetry tab, in Å. */
export const SCAN_TOLERANCES = [0.0005, 0.001, 0.005, 0.01, 0.05, 0.1] as const;

/** "Fd-3m (No. 227)", the way the Builder names a space group. */
export const sgLabel = (r: Pick<SymmetryResult, 'number' | 'hmSymbol' | 'type'>): string =>
  `${r.type?.hmShort ?? r.hmSymbol.replace(/\s+/g, '')} (No. ${r.number})`;

/** Whether the operations contain the inversion -1 (rotation part minus the identity). */
export const isCentrosymmetric = (ops: readonly SymmetryOperation[]): boolean =>
  ops.some((o) => o.rotation.every((row, i) => row.every((c, j) => c === (i === j ? -1 : 0))));

/** A translation snapped to the nearest twelfth when it is within 1e-3 of one, for display. */
const snap = (t: number): number => {
  const q = Math.round(t * 12) / 12;
  return Math.abs(t - q) < 1e-3 ? q : t;
};

/** The operations as x', y', z' in terms of x, y, z (fractional, x' = R x + t), as a CIF lists them. */
export const jonesSymbols = (ops: readonly SymmetryOperation[]): string[] =>
  ops.map((o) => o.rotation.map((row, k) => formatSymopComponent(row, snap(o.translation[k]!))).join(', '));

/** What the scan says: the space group at the loosest tolerance that differs from the tightest, if any. */
export function breaking(
  scan: readonly { tol: number; result: SymmetryResult | null }[],
): { loose: string; tight: string } | null {
  const ok = scan.filter((s) => s.result);
  if (ok.length < 2) return null;
  const tight = ok[0]!;
  const loose = ok[ok.length - 1]!;
  if (tight.result!.number === loose.result!.number) return null;
  return {
    loose: `${sgLabel(loose.result!)} at ${loose.tol} Å`,
    tight: `${sgLabel(tight.result!)} at ${tight.tol} Å`,
  };
}

interface Vesta {
  getPOSCAR(): string;
  onChange(fn: () => void): void;
  toast(msg: string): void;
  log(msg: string, kind?: string): void;
}

export interface SiteSpaceGroup {
  /** The space group of the structure on screen, or null while it is being found or when none was found. */
  current(): SymmetryResult | null;
  label(): string | null;
  jonesOps(): string[] | null;
  /** Find it again (after Analyze, or a new tolerance). announce: say the result in the console. */
  refresh(opts?: { announce?: boolean }): void;
}

const $ = (id: string) => document.getElementById(id);
const setText = (id: string, text: string) => {
  const el = $(id);
  if (el) el.textContent = text;
};

export function initSpaceGroup(): SiteSpaceGroup | null {
  const found = (window as unknown as { VESTA?: Vesta }).VESTA;
  if (!found || !$('info-sg')) return null;
  const V: Vesta = found;
  const client = sharedSymmetryClient();
  let done: { poscar: string; tol: number; result: SymmetryResult | null } | null = null;
  let seq = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const tolerance = (): number => {
    const t = Number(($('sym-tol') as HTMLInputElement | null)?.value);
    return t > 0 && t <= 0.5 ? t : 0.001;
  };

  function show(result: SymmetryResult | null, tol: number, note?: string) {
    const label = result ? sgLabel(result) : (note ?? 'Not found');
    for (const id of ['info-sg', 'sym-sg']) {
      setText(id, label);
      $(id)?.setAttribute('title', `Found by moyo with a tolerance of ${tol} Å`);
    }
    setText('sym-system', result?.type?.crystalSystem ?? '-');
    setText('sym-pg', result?.type ? `${result.type.bravaisClass} · ${result.type.pointGroup}` : '-');
    setText('sym-nops', result ? String(result.operations.length) : '-');
    setText(
      'sym-inv',
      result
        ? isCentrosymmetric(result.operations)
          ? 'Yes (centrosymmetric)'
          : 'No (non-centrosymmetric)'
        : '-',
    );
  }

  function showScan(scan: { tol: number; result: SymmetryResult | null }[], tol: number) {
    const ladder = $('sym-tol-ladder');
    if (ladder) {
      ladder.innerHTML = scan
        .map((s) => {
          const active = Math.abs(s.tol - tol) < 1e-9;
          const sg = s.result ? (s.result.type?.hmShort ?? String(s.result.number)) : 'none';
          return `<button type="button" class="v-btn py-0.5 px-1 flex-col leading-tight${active ? ' v-btn-active' : ''}" data-scan-tol="${s.tol}" aria-pressed="${active}" aria-label="Tolerance ${s.tol} Å: ${sg}">
            <span class="sym-scan-tol text-mut">${s.tol} Å</span><span class="sym-scan-sg font-bold truncate max-w-full">${sg}</span></button>`;
        })
        .join('');
    }
    const brk = breaking(scan);
    $('sym-breaking-box')?.classList.toggle('hidden', !brk);
    if (brk) setText('sym-breaking-text', `${brk.loose} (parent) → ${brk.tight}`);
  }

  async function run(announce: boolean) {
    const id = ++seq;
    const poscar = V.getPOSCAR();
    const tol = tolerance();
    let structure;
    try {
      structure = parsePoscar(poscar).structure;
    } catch {
      done = { poscar, tol, result: null };
      show(null, tol, 'Not found');
      return;
    }
    if (structure.frac.length === 0) {
      done = { poscar, tol, result: null };
      show(null, tol, '-');
      return;
    }
    for (const el of ['info-sg', 'sym-sg']) setText(el, 'Finding...');
    let result: SymmetryResult | null = null;
    let err = '';
    try {
      result = await client.analyze(structure, { symprec: tol });
    } catch (e) {
      err = e instanceof Error ? e.message : String(e);
    }
    if (id !== seq) return;
    done = { poscar, tol, result };
    show(result, tol, result ? undefined : 'Not found, try a larger tolerance');
    if (announce)
      V.log(
        result
          ? `Space group ${sgLabel(result)}, ${result.operations.length} operations (moyo, tolerance ${tol} Å)`
          : `No space group found at ${tol} Å: ${err}`,
        result ? 'accent' : 'warn',
      );
    // The tolerance scan runs after the main answer, one tolerance at a time, and stops if the structure changes.
    const scan: { tol: number; result: SymmetryResult | null }[] = [];
    for (const t of SCAN_TOLERANCES) {
      let r: SymmetryResult | null;
      try {
        r = t === tol && result ? result : await client.analyze(structure, { symprec: t });
      } catch {
        r = null;
      }
      if (id !== seq) return;
      scan.push({ tol: t, result: r });
    }
    showScan(scan, tol);
  }

  function refresh(opts: { announce?: boolean } = {}) {
    clearTimeout(timer);
    timer = setTimeout(() => void run(!!opts.announce), opts.announce ? 0 : 250);
  }

  V.onChange(() => {
    if (done && V.getPOSCAR() === done.poscar && tolerance() === done.tol) return;
    refresh();
  });
  $('sym-tol')?.addEventListener('change', () => refresh({ announce: true }));
  $('sym-tol-ladder')?.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-scan-tol]');
    const input = $('sym-tol') as HTMLInputElement | null;
    if (!b || !input) return;
    input.value = b.dataset.scanTol!;
    // Analyze runs the Builder's own site analysis at this tolerance and asks for the space group again.
    $('btn-run-symmetry')?.click();
  });
  refresh();

  const fresh = () => (done && done.poscar === V.getPOSCAR() ? done : null);
  return {
    current: () => fresh()?.result ?? null,
    label: () => {
      const r = fresh()?.result;
      return r ? sgLabel(r) : null;
    },
    jonesOps: () => {
      const r = fresh()?.result;
      return r ? jonesSymbols(r.operations) : null;
    },
    refresh,
  };
}
