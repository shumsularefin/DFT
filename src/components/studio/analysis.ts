// Analysis tools of the Material Builder's Symmetry tab (D-152, VESTA's Utilities): the X-ray structure factors of
// the structure, the Fourier map of the electron density and the Patterson map made from them (shown in the Volume
// tab), and the Madelung (Ewald) energy of point charges. Loaded on the first visit to the Symmetry tab.
// @source S-180 (structure factors), S-184 (Fourier synthesis, Patterson function, Ewald sum), S-050 (Madelung
// constants), S-051 (oxidation-state frequencies for the first guess of the charges)
import { oxidationShares } from '../../lib/chem/oxidation';
import { ewaldEnergy, madelungConstant } from '../../lib/crystal/ewald';
import { fourierMap, structureFactors, type Reflection } from '../../lib/crystal/fourier';
import { cellVolume } from '../../lib/crystal/lattice';
import { parsePoscar } from '../../lib/crystal/poscar';
import type { Structure } from '../../lib/crystal/types';
import type { VolumetricFile } from '../../lib/vasp/volumetricFile';

interface Vesta {
  getPOSCAR(): string;
  getStructure(): { name?: string } | null;
  onChange(fn: () => void): void;
  toast(msg: string): void;
  log(msg: string, kind?: string): void;
}
interface SiteVolume {
  show?(file: VolumetricFile, name: string, about: string): Promise<void>;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** A first guess of the charges: common oxidation states that make the cell neutral (Heuristic). */
function guessCharges(s: Structure): Map<string, number> {
  const els = [...new Set(s.species)];
  const count = new Map(els.map((e) => [e, s.species.filter((x) => x === e).length]));
  const options = els.map((e) => oxidationShares(e).slice(0, 3));
  let best: { q: number[]; score: number } | null = null;
  const walk = (k: number, q: number[], score: number) => {
    if (k === els.length) {
      const net = els.reduce((a, e, i) => a + q[i]! * count.get(e)!, 0);
      if (Math.abs(net) < 1e-9 && (!best || score > best.score)) best = { q: [...q], score };
      return;
    }
    for (const o of options[k]!.length ? options[k]! : [{ ox: 0, share: 1 }])
      walk(k + 1, [...q, o.ox], score * o.share);
  };
  if (els.length <= 5) walk(0, [], 1);
  const pick = best as { q: number[] } | null;
  return new Map(els.map((e, i) => [e, pick ? pick.q[i]! : (options[i]![0]?.ox ?? 0)]));
}

export function initAnalysis(): { refresh(): void } | null {
  const found = (window as unknown as { VESTA?: Vesta }).VESTA;
  if (!found || !$('an-card')) return null;
  const V: Vesta = found;
  let last: { poscar: string; dMin: number; refl: Reflection[]; s: Structure } | null = null;

  const read = (): Structure | null => {
    try {
      return parsePoscar(V.getPOSCAR()).structure;
    } catch (e) {
      V.toast(`The structure could not be read: ${e instanceof Error ? e.message : String(e)}`);
      return null;
    }
  };
  const dMin = () => Number($<HTMLInputElement>('an-dmin')?.value);

  function reflections(): { refl: Reflection[]; s: Structure } | null {
    const d = dMin();
    if (!(d >= 0.5 && d <= 10)) {
      V.toast('d_min is in Å, from 0.5 to 10.');
      return null;
    }
    const poscar = V.getPOSCAR();
    if (last && last.poscar === poscar && last.dMin === d) return last;
    const s = read();
    if (!s) return null;
    try {
      last = { poscar, dMin: d, refl: structureFactors(s, d), s };
      return last;
    } catch (e) {
      V.toast(e instanceof Error ? e.message : String(e));
      return null;
    }
  }

  // ---- structure factors
  $('an-sf-go')?.addEventListener('click', () => {
    const r = reflections();
    const out = $('an-sf-out');
    if (!r || !out) return;
    // one of each Friedel pair (|F| is the same without anomalous scattering), (000) first
    const half = r.refl.filter(({ hkl: [h, k, l] }) => h > 0 || (h === 0 && (k > 0 || (k === 0 && l >= 0))));
    const shown = half.slice(0, 60);
    out.innerHTML = `<p class="m-0">${half.length} reflections with d ≥ ${dMin()} Å (one of each Friedel pair; F(000) = ${r.refl[0]!.amp.toFixed(1)} electrons, the electrons in the cell).${half.length > shown.length ? ` The ${shown.length} with the largest d:` : ''}</p>
      <div class="ed-sites" role="region" aria-label="Structure factors" tabindex="0"><table class="ed-table"><thead><tr><th scope="col">h k l</th><th scope="col">d (Å)</th><th scope="col">|F|</th><th scope="col">Phase (°)</th></tr></thead><tbody>${shown
        .map(
          (x) =>
            `<tr><td class="font-mono-code">${x.hkl.join(' ')}</td><td class="font-mono-code">${Number.isFinite(x.d) ? x.d.toFixed(4) : '∞'}</td><td class="font-mono-code">${x.amp.toFixed(3)}</td><td class="font-mono-code">${x.amp > 1e-6 ? x.phaseDeg.toFixed(1) : ''}</td></tr>`,
        )
        .join('')}</tbody></table></div>`;
    $<HTMLButtonElement>('an-sf-csv')!.disabled = false;
  });
  $('an-sf-csv')?.addEventListener('click', () => {
    const r = reflections();
    if (!r) return;
    const lines = ['h,k,l,d_A,F_re,F_im,F_abs,phase_deg'];
    for (const x of r.refl)
      lines.push(
        [
          ...x.hkl,
          Number.isFinite(x.d) ? x.d.toFixed(6) : 'inf',
          x.re.toFixed(6),
          x.im.toFixed(6),
          x.amp.toFixed(6),
          x.phaseDeg.toFixed(3),
        ].join(','),
      );
    const name = (V.getStructure()?.name || 'structure').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 40);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], { type: 'text/csv' }));
    a.download = `${name}_structure_factors.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  // ---- Fourier and Patterson maps, shown in the Volume tab
  async function map(kind: 'density' | 'patterson') {
    const r = reflections();
    const sv = (window as unknown as { SiteVolume?: SiteVolume }).SiteVolume;
    if (!r || !sv?.show) return;
    // about 0.2 A between grid points (at least 2.5 points per d_min), at most 64 along an axis
    const grid = r.s.lattice.map((v) =>
      Math.min(64, Math.max(8, 2 * Math.ceil(Math.hypot(...v) / Math.min(0.2, dMin() / 2.5) / 2))),
    ) as unknown as [number, number, number];
    const values = fourierMap(r.s.lattice, r.refl, grid, kind);
    const vol = cellVolume(r.s.lattice);
    const file: VolumetricFile = {
      kind: kind === 'density' ? 'charge' : 'potential',
      structure: r.s,
      grid,
      volumeA3: vol,
      fields: [
        kind === 'density'
          ? {
              key: 'fourier',
              label: 'Fourier map of the electron density (from the model)',
              unit: 'e/Å³',
              values,
              density: true,
              signed: false,
            }
          : {
              key: 'patterson',
              label: 'Patterson map (from |F|²)',
              unit: 'e²/Å³',
              values,
              density: false,
              signed: false,
            },
      ],
    };
    const nRefl = r.refl.length;
    await sv.show(
      file,
      kind === 'density' ? 'Fourier map' : 'Patterson map',
      `${kind === 'density' ? 'Fourier map of the electron density' : 'Patterson map'} from ${nRefl} reflections with d ≥ ${dMin()} Å, grid ${grid.join(' × ')}. Computed from this structure (X-ray scattering factors, no temperature factor); the series stops at d_min, so small ripples are expected.`,
    );
    V.log(
      `${kind === 'density' ? 'Fourier' : 'Patterson'} map made from ${nRefl} structure factors (d ≥ ${dMin()} Å).`,
      'accent',
    );
  }
  $('an-fourier')?.addEventListener('click', () => void map('density'));
  $('an-patterson')?.addEventListener('click', () => void map('patterson'));

  // ---- Madelung energy
  function renderCharges() {
    const box = $('an-q-list');
    const s = read();
    if (!box || !s) return;
    const g = guessCharges(s);
    box.innerHTML = [...g.entries()]
      .map(
        ([el, q]) =>
          `<label class="flex items-center gap-1 text-[10.5px]"><span class="font-mono-code w-7">${esc(el)}</span><input type="number" step="1" value="${q}" data-q-el="${esc(el)}" class="v-input py-0.5 w-14 text-center font-mono-code" aria-label="Charge of ${esc(el)} in e" /></label>`,
      )
      .join('');
  }
  $('an-q-guess')?.addEventListener('click', renderCharges);
  $('an-ew-go')?.addEventListener('click', () => {
    const s = read();
    const out = $('an-ew-out');
    if (!s || !out) return;
    const qEl = new Map<string, number>();
    document
      .querySelectorAll<HTMLInputElement>('#an-q-list [data-q-el]')
      .forEach((i) => qEl.set(i.dataset.qEl!, Number(i.value)));
    const missing = [...new Set(s.species)].filter((e) => !Number.isFinite(qEl.get(e) ?? NaN));
    if (missing.length) {
      renderCharges();
      out.textContent = 'Check the charges above (a first guess was filled in), then press Calculate again.';
      return;
    }
    const q = s.species.map((e) => qEl.get(e)!);
    if (s.species.length > 400) {
      out.textContent = 'More than 400 atoms: the sum would keep this page busy for too long.';
      return;
    }
    const e = ewaldEnergy(s.lattice, s.frac, q);
    const alpha = madelungConstant(s.lattice, s.frac, q, e.energy);
    const byEl = [...new Set(s.species)].map((el) => {
      const idx = s.species.map((x, i) => (x === el ? i : -1)).filter((i) => i >= 0);
      const mean = idx.reduce((a, i) => a + e.perAtom[i]!, 0) / idx.length;
      return `${el} (${qEl.get(el)! > 0 ? '+' : ''}${qEl.get(el)}): ${mean.toFixed(4)} eV per atom`;
    });
    out.style.whiteSpace = 'pre-line';
    out.textContent = [
      `Madelung energy ${e.energy.toFixed(4)} eV per cell (${(e.energy / s.species.length).toFixed(4)} eV per atom).`,
      alpha !== null
        ? `Madelung constant ${alpha.toFixed(5)} (referred to the shortest distance between opposite charges).`
        : '',
      e.netCharge
        ? `The cell has a net charge of ${e.netCharge} e: a uniform background of the opposite charge was added (${e.background.toFixed(4)} eV).`
        : '',
      `Share of each atom (half its charge times the potential at it): ${byEl.join('; ')}.`,
      'Point charges only: no electrons spread out, no polarisation. Real-space, reciprocal-space and self terms: ' +
        `${e.real.toFixed(3)}, ${e.reciprocal.toFixed(3)}, ${e.self.toFixed(3)} eV.`,
    ]
      .filter(Boolean)
      .join('\n');
  });
  V.onChange(() => {
    last = null;
    const shown = [...document.querySelectorAll<HTMLInputElement>('#an-q-list [data-q-el]')].map(
      (i) => i.dataset.qEl,
    );
    const s = read();
    if (s && [...new Set(s.species)].join() !== shown.join()) renderCharges();
  });
  renderCharges();
  return { refresh: renderCharges };
}
