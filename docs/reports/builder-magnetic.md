# Report: orderings in the Material Builder, one current structure, drop to open (D-127)

- **Date:** 2026-12-02
- **Branch:** `claude/serene-tesla-v0jcr2` (from `main` at 875f6c5)
- **Decision:** D-127. **Questions:** none opened.

## What the owner asked

1. Build A, C and G (and other) magnetic orderings in the Material Builder, where the spin arrows are drawn, instead of only in the separate Magnetic tool, whose view did not work well for them.
2. Stop losing the structure: after clicking through to the Magnetic tool and back, the Builder's file was gone.
3. One structure for the whole site: a file loaded once should be the one every tool works on.
4. Drop files or a folder on the 3D viewer to open them, as in VESTA.
5. Find other mistakes of this kind and list what the project still needs.

## What changed

- **Ordering card in the Builder's Magnetic tab:** FM, A, C, G and rock-salt II buttons; Cell (Smallest, Shared FM/A/C/G so energies compare, Keep this cell); the A and C axis; the magnetic elements with a starting moment each. Moments come from what is typed, from the moments already on the atoms, or from the labelled Materials Project fill (D-111); with none, it asks rather than guess. The result replaces the cell in the viewer with up and down arrows and MAGMOM in POSCAR order; the next ordering starts from the parent cell, and "Back to the parent cell" restores it with its moments. `src/components/studio/ordering.ts` wraps the golden-tested `namedOrdering`, `commonSupercell` and `magmomFor`; its unit tests prove the Builder and the Magnetic tool give the same POSCAR, signs and MAGMOM.
- **Current structure:** `src/lib/currentStructure.ts` (localStorage `dft:current-structure`, validated on read). The Builder saves after every change and when the page is hidden, restores on start, and does not save the untouched start-up sample. The Magnetic tool, k-path tool, Input Builder (with MAGMOM) and Planner start from it when opened directly and say "Using your current structure". A file loaded in those tools becomes the current structure. Hand-offs still take priority.
- **Drop to open:** files or folders dropped on the 3D viewer. One structure opens; several (from a folder) open the CONTCAR first and list the rest in a picker; POTCARs go to the POTCAR library; other files are reported in the console. Stray drops elsewhere in the workspace no longer navigate away. The viewer hint says "Drop files or a folder to open".
- **Other fixes found in the audit:** the structure menu kept saying "NiO (AFM-II Rocksalt)" after a file was opened (now "Your structure: name"); the Collinear and Non-collinear buttons did not follow moments set from a hand-off; the Planner threw React error 418 (hydration mismatch) because it read browser storage in its first render; the Magnetic tool showed where its cell came from only at the bottom of the output panel (now beside "1. Your cell").

## Audit: what else was checked

- Every one of the 141 built pages was opened in Chromium and checked for script errors and failed requests. Only two problems: the Planner error above (fixed), and `/studio/` and `/studio/project/` request `/data/mp/current.json`, which does not exist until real Materials Project data is built with an API key; the pages fall back to the labelled sample data, so this is expected, not a bug.
- `docs/PROGRESS.md`: every stage is `done`. `docs/OPEN_QUESTIONS.md`: 47 questions are open, nearly all waiting on the owner (licences, one real VASP or VASPKIT run, WebKit and Firefox checks, auditor sign-off).
- The local dev server (`npm run dev`) cannot boot the Builder ("@vitejs/plugin-react can't detect preamble"); the production build and `astro preview` work. Use a build to test the Builder.

## Checks

| Check | Result |
| --- | --- |
| `npm run verify` (format, lint, typecheck, unit tests, guards, content lint, build, links, size, contrast) | pass |
| New unit tests: `currentStructure.test.ts` (6), `ordering.test.ts` (8) | pass |
| New e2e: `tests/e2e/builder-magnetic.spec.ts` (drop, G and A orderings with MAGMOM, parent cell, axe on the Magnetic tab, the structure surviving a trip through the k-path and Magnetic tools, the untouched sample not saved, folder drop picker) | pass |
| Full e2e suite (Chromium) | 465 passed, 9 skipped (existing skips), 0 failed |
