// Boots the Material Builder workspace (DFT Studio code) under the site CSP ('self' scripts only): provides
// the globals the Studio scripts expect (THREE, lucide, Plotly, JSZip) from local code, exposes the site bridge, then loads the scripts in order.
import { createIcons } from './iconShim';
import { MiniPlotly } from './miniPlot';
import { MiniZip } from './zipShim';
import { SiteBridge } from './bridge';
import { initMolecule } from './molecule';
import { kindFromName } from '../../lib/vasp/volumetricKind';

const BASE = '/dft-studio/';
// A hash of the Studio files (astro.config.mjs), so a new build never runs next to an old cached script.
const VERSION = typeof __STUDIO_VERSION__ === 'string' ? __STUDIO_VERSION__ : 'dev';
const SCRIPTS = [
  'data/crystals_index.js',
  'data/pp_index.js',
  'data/pp_local.js',
  'js/wasm_engine.js',
  'js/kconv-core.js',
  'js/studio-data.js',
  'js/vesta.js',
  'js/studio.js',
  'js/studio-kconv.js',
  'js/studio-analyze.js',
  'js/site-link.js',
];

// A script that throws while it runs still fires onload, so keep the first error raised during start-up
// to report it. Not only errors from the Studio files: WebGL fails inside the three.js chunk.
let scriptError: string | null = null;
const keepError = (e: ErrorEvent) => {
  if (scriptError === null) scriptError = e.message;
};
window.addEventListener('error', keepError);

function load(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `${BASE}${src}?v=${VERSION}`;
    s.async = false;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`could not load ${src}`));
    document.body.appendChild(s);
  });
}

/** Why the viewer did not start, in words a reader can act on. */
function startError(): Error {
  const msg = scriptError ?? 'the 3D viewer did not start';
  return new Error(
    /webgl/i.test(msg)
      ? 'this browser could not start 3D graphics (WebGL). Turn on hardware acceleration, or try another browser'
      : msg,
  );
}

async function boot() {
  const w = window as unknown as Record<string, unknown>;
  // Only the classes the viewer uses (threeSubset.ts), so the lazy three chunk stays inside its budget.
  w.THREE = { ...(await import('./threeSubset')) };
  w.lucide = { createIcons: () => createIcons(document) };
  w.Plotly = MiniPlotly;
  w.JSZip = MiniZip;
  w.SiteBridge = SiteBridge;
  for (const src of SCRIPTS) {
    await load(src);
    // Yield between scripts so no single start-up task blocks input for long.
    await new Promise((r) => setTimeout(r, 0));
    if (src === 'js/vesta.js') {
      const vesta = w.VESTA as { start: () => void } | undefined;
      if (!vesta) throw startError();
      vesta.start();
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  // Crystal | Molecule: the Molecule tab, and the switch between the two modes of this one workspace.
  initMolecule();
  // The space group of the Info panel and the Symmetry tab, from moyo (D-171). Its worker starts once the page is idle.
  const idle = (fn: () => void) =>
    'requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 1500);
  idle(
    () =>
      void import('./spaceGroup').then((m) => {
        w.SiteSpaceGroup = m.initSpaceGroup();
      }),
  );
  // Building tools (D-176): the right-click menu, Ctrl+A/C/V/D, Ctrl+arrows and the Build and transform card.
  idle(
    () =>
      void import('./buildTools').then((m) => {
        if (m.initBuildTools()) document.documentElement.dataset.buildTools = 'ready';
      }),
  );
  // Volume tab: CHGCAR, ELFCAR, LOCPOT isosurfaces, slices, profiles and integrals (D-144). Its code loads on first
  // use (the tab, its file box, or a volumetric file opened or dropped), so the page starts as fast as before.
  let volume: Promise<{
    open(f: File): Promise<void>;
    show(file: import('../../lib/vasp/volumetricFile').VolumetricFile, name: string, about: string): void;
  } | null> | null = null;
  const loadVolume = () => (volume ??= import('./volume').then((m) => m.initVolume()));
  w.SiteVolume = {
    claims: (name: string) => kindFromName(name) !== null,
    open: (f: File) => loadVolume().then((v) => v?.open(f)),
    // a map computed from the structure (analysis.ts, D-152)
    show: (file: import('../../lib/vasp/volumetricFile').VolumetricFile, name: string, about: string) =>
      loadVolume().then((v) => v?.show(file, name, about)),
  };
  document
    .querySelector('[data-right-tab="volume"]')
    ?.addEventListener('click', () => void loadVolume(), { once: true });
  document.getElementById('vol-file')?.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    if (f)
      void loadVolume()
        .then((v) => v?.open(f))
        .finally(() => (input.value = ''));
  });
  // Second phase for interfaces (D-148): loaded when a file is chosen.
  let phases: Promise<{ open(f: File): Promise<void> } | null> | null = null;
  document.getElementById('ph-file')?.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    if (!f) return;
    phases ??= import('./phases').then((m) => m.initPhases());
    void phases.then((p) => p?.open(f)).finally(() => (input.value = ''));
  });
  // Asymmetric unit and other moyo tools (D-146): loaded on the first visit to the Symmetry tab.
  document.querySelector('[data-right-tab="symmetry"]')?.addEventListener(
    'click',
    () => {
      void import('./symmetryTools').then((m) => m.initSymmetryTools());
      // Structure factors, maps and the Madelung energy (D-152)
      void import('./analysis').then((m) => m.initAnalysis());
      // Displacements from a reference structure (D-156)
      void import('./compare').then((m) => m.initCompare());
      // Polyhedron distortion and other structure statistics (D-161)
      void import('./structureStats').then((m) => m.initStructureStats());
      // Crystal shape from face indices (D-168)
      void import('./crystalShape').then((m) => m.initCrystalShape());
      // Thermal ellipsoids from a CIF's displacement parameters (D-169)
      void import('./ellipsoids').then((m) => m.initEllipsoids());
    },
    { once: true },
  );
  // STL model of the view for 3D printing (D-165): the writer loads on first use.
  document
    .getElementById('btn-stl')
    ?.addEventListener('click', () => void import('./stlExport').then((m) => m.saveStl()));
  // Structure parameters table (D-145): loaded on the first visit to the Atoms tab.
  document
    .querySelector('[data-right-tab="atoms"]')
    ?.addEventListener('click', () => void import('./structureEditor').then((m) => m.initStructureEditor()), {
      once: true,
    });
  window.removeEventListener('error', keepError);
  document.documentElement.dataset.studioReady = 'true';
}

boot().catch((e: unknown) => {
  const el = document.getElementById('studio-boot-error');
  if (el) {
    el.hidden = false;
    el.textContent = `The Material Builder could not start: ${e instanceof Error ? e.message : String(e)}. Reload the page.`;
  }
});
