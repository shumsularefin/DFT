# Report: orderings in the Material Builder, one current structure, drop to open (D-127)

- **Date:** 2026-12-02
- **Branch:** `claude/serene-tesla-v0jcr2` (from `main` at 875f6c5)
- **Decisions:** D-127, D-128, D-129 and D-130 (follow-ups the same day). **Questions:** none opened.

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

## Follow-up (D-128): the owner's NdCuO3 cell

The owner tried the first version on a relaxed Pbnm NdCuO3 cell: only FM worked, every atom's moment could not be set, arrows were always on, and the current structure was not visible outside the tools.

- **Why A, C and G failed.** (1) Nd and Cu were both ticked by default, so they were treated as one mixed sublattice, which is not a cubic grid. (2) The grid finder took one distance shell; in this cell each Cu has two Cu neighbours at 3.59 A and four at 4.14 A, so the shell held two. Fixed by using the six nearest neighbours (D-128); undistorted cells give the same result, so the golden tests are unchanged and still pass.
- **Rare-earth sites.** Nd is displaced about 0.6 A from its ideal site and has no grid of its own; it is placed at the cube centres of the Cu grid. Unit test: the same signs as the same cell with Nd moved to its ideal sites, where Nd finds its own grid.
- **Checked by hand against the definitions (S-058)** for this cell: Cu G `1 -1 -1 1`, A `1 1 -1 -1`, C `1 -1 1 -1`; Nd G `3 -3 3 -3`, A `3 -3 -3 3`, C `3 3 -3 -3`. Cu G with Nd G gives the owner's `MAGMOM = 3 -3 3 -3   1 -1 -1 1   12*0.0`. The unit tests check the Cu orderings against the golden Pnma neighbour counts.
- **One ordering per element**, with its own moment; a negative moment flips that sublattice. Rare earths are offered but not ticked when a d-block element is present.
- **Every atom's moment** has a number field in the Magnetic tab (cells up to 400 atoms list every atom).
- **Arrows** are off until an ordering is built or a moment is set, and off again after Zero all moments.
- **Current structure on every page:** a chip in the top bar (label and atom count) links to the Builder and has a Forget button. The symmetry and unit-cell labs offer "Use my current structure". The guided Learn page and the handbook topics use fixed teaching structures and were left as they are; the Convergence plotter takes energies, not a structure, so it shows only the chip.
- The Magnetic tool uses the same library, so it also builds A, C and G on distorted cells now.

## Follow-up (D-129): design tools and display

- **Already there (answered to the owner):** per-element show and hide, colour and polyhedra (Boundary tab, Species & Polyhedra); visual boundary; Ball & Stick, Polyhedral, Space-Filling, Stick and Wireframe; atom, bond and polyhedra sliders; atom labels; supercell and transformation matrix, vacuum, slab, catalyst slab and overlayers (Cell and Catalyst tabs); substitution, vacancy, interstitial and selective dynamics (Atoms tab); symmetry; distance, angle and dihedral tools; undo; image snapshot; POSCAR and CIF export.
- **Added:** Show Bonds; arrows of one length (option to follow |m|); lattice planes (hkl) with d-spacing; doping, strain and rattle with seeds; ordering notes in a disclosure; boundary fields wide enough for -0.05.
- Unit tests: `src/components/studio/design.test.ts` (7: cubic and hexagonal d-spacing against the closed forms, plane polygons, strain, doping, rattle bounds, generator). e2e: `tests/e2e/builder-design.spec.ts`.

## Follow-up (D-130): duplicates removed from the Magnetic tool

The owner asked to keep the Magnetic tool only for what the Builder does not do. Removed: the FM, A-type, C-type, G-type and Rock-salt II tabs with their 3D views, and the Custom per-site tab. Kept: Standard set (which orderings go into one comparable cell and zip), Enumerate, Analyse, moments, cell policy, DFT+U, downloads and hand-offs, with a "Show the files of" menu and a link to the Builder. The handbook overview (module 11) and the tools list now say which tool does what. `tests/e2e/magnetic.spec.ts` was updated to the new tabs: the golden checks (atom counts, common cell, axis, enumeration classes, analysis) are unchanged; the keyboard test now walks the three tabs, and the per-site keyboard test moved with the feature to the Builder's per-atom test.

## Checks

| Check | Result |
| --- | --- |
| `npm run verify` (format, lint, typecheck, unit tests, guards, content lint, build, links, size, contrast) | pass |
| New unit tests: `currentStructure.test.ts` (6), `ordering.test.ts` (8) | pass |
| New e2e: `tests/e2e/builder-magnetic.spec.ts` (drop, G and A orderings with MAGMOM, parent cell, axe on the Magnetic tab, the structure surviving a trip through the k-path and Magnetic tools, the untouched sample not saved, folder drop picker; D-128: NdCuO3 FM, A, C, G and per-element orderings, per-atom moment, arrows, top-bar chip and labs) | pass (6 tests) |
| D-128 unit tests: `src/lib/magnetism/distorted.test.ts` (13) | pass |
| Full e2e suite (Chromium), after D-128 | 467 passed, 9 skipped (existing skips), 0 failed |

## D-131 follow-up (2026-12-03): Magnetic tool fix and motion polish

- Cause of "the Magnetic tool does not work": for NdCuO3 both Nd and Cu were ticked and ordered as one mixed sublattice; the eight sites have no six-neighbour pseudocubic grid, so every ordering failed with an error. The example cell built orderings but showed no MAGMOM until a moment was typed.
- Fix: rare earths start unticked next to a d-block element; several elements that are not one sublattice are each ordered on their own in one shared cell (`magneticModel.ts`, `perElement`); moments prefilled from the Materials Project table.
- Motion: `Viewer3D` morph between options; `StageView` poster underlay fades into the live canvas; CSS view transitions and hover prefetch.

| Check | Result |
| --- | --- |
| New unit tests: NdCuO3 suggestion and per-element parity with `buildComposite` (2), viewer morph and reduced-motion (2) | pass |
| New e2e: `magnetic.spec.ts` NdCuO3 (Cu G, A, C MAGMOM; Nd plus Cu per element) | pass |
| Targeted e2e: magnetic, learn, module-02 | 30 passed |

## D-132 follow-up (2026-12-03): VESTA files and moments in the POSCAR download

- `.vesta` reader (`src/lib/crystal/vesta.ts`, 4 unit tests: identity-only file, face-centring operations giving 8 atoms, a non-group refused, a missing section). The VESTA manual was fetched but does not describe the file format; the SYMOP layout is Q-079.
- POSCAR download: `name | MAGMOM = ...` comment line when moments are set; read back on opening.

| Check | Result |
| --- | --- |
| New e2e in `builder-magnetic.spec.ts`: POSCAR download keeps MAGMOM and reopening restores it; dropped .vesta opens as 8 atoms | pass (8 of 8 in the file) |

## D-133 follow-up (2026-12-03): A-type axis on supercells

- Reproduced: A-type on NdCuO3 supercells 2x1x1, 1x2x1 and 2x2x1 stacked along a or b (the longest vector of the supercell), not along the parent's c. Fixed with `repeatsAlong` in `src/lib/magnetism/sublattice.ts`.
- Sources read this session: VASP wiki MAGMOM (format, 1.2 to 1.5 times the expected moment, final state depends on the start), VASP wiki Available pseudopotentials (Nd_3: 4f in core), arXiv abstracts for LaMnO3 A-type (S-177) and LaCuO3 (S-176). The Bilbao MAGNDATA server failed TLS through the session proxy and was not used; the VASP forum was not searched.

| Check | Result |
| --- | --- |
| New unit tests in `distorted.test.ts`: repeat counting, A, C, G on five supercells match the parent site by site (16) | pass |

## D-134 follow-up (2026-12-03): magnetic CIF for VESTA

- The VESTA examples (VESTA-Examples.zip) hold no vectors, and the manual does not describe the .vesta vector sections, so the export is a magnetic CIF. Its tag spellings were checked against VESTA 3.5.8's own tag strings; opening the file in VESTA is Q-080.

| Check | Result |
| --- | --- |
| New unit tests `src/lib/magnetism/mcif.test.ts` (3) and e2e `.mcif export carries the moments` | pass |

## D-135 and D-136 follow-up (2026-12-03): robustness audit

- Named orderings are checked by an independent oracle (brute-force nearest magnetic neighbours, S-058, S-177): FM 6/0, A 4/2, C 2/4, G 0/6, rock-salt II 6/6 of 12, the A or C axis the same line at every site, compensation, and MAGMOM in POSCAR order. Structures: cubic and tetragonal perovskite, Pnma, Pbnm NdCuO3, rock salt, each as given, 2x1x1, 1x2x1, 1x1x2, 2x2x2, rotated sqrt2 x sqrt2 x 1, shuffled and shifted; plus all 39 reference structures (correct or refused with a MagneticError).
- Bug found and fixed: the rotated supercell of Pnma put the axis on c. The axis is now chosen on the repeating cell (`repeatUnit`).
- Input Builder audit: MAGMOM count and order, LDAU count and order, handoff MAGMOM (collinear and non-collinear), convergence series. Bugs found and fixed: interleaved species (MAGMOM in file order while the POSCAR was regrouped) and labelled groups (LDAU short by one value). New tests in `src/lib/vasp/order.test.ts`.

## D-137 follow-up (2026-12-04): .mcif after switching orderings

- Reported: in VESTA the .mcif did not change from AFM-A to AFM-C, and the arrows stood straight, unlike the Builder.
- Found: on SrMnO3 the A, C and G files differed only in the cell (2 Mn each, one up, one down); the moments were written along c, which in the slanted C and G cells is not the drawn direction; and every file had the same name.
- Fixed: arrows written as the drawn vectors; file name and title carry the ordering. Tests: `the .mcif follows the ordering and the drawn arrow direction` (e2e, A, C, G, back-converted to Cartesian) and a monoclinic round trip in `mcif.test.ts`.

## D-138 follow-up (2026-12-04): sharp PNG

- Reported: the saved image is blurry when zoomed. Found: the button copied the screen canvas. Fixed: drawn again at 4x the view (GPU-capped, at most 8192 px), 300 DPI pHYs chunk. Test: `the PNG snapshot is high resolution and tagged 300 DPI` (size, aspect, pHYs bytes, viewer restored).

## D-139 follow-up (2026-12-04): Builder layout

- Resizable side panels (mouse and keyboard, kept across reloads), no footer or status line on the Builder pages, RS-II label on one line. Test: `side panels resize, no footer, ordering buttons on one line`.

## D-140 and D-141 follow-up (2026-12-04): VESTA parity, levels, status-line links, panel toggles

- Asked: put the footer links in the status line; make the two look-alike sidebar toggles clear; match the VESTA feature list (View, Edit, Objects, Utilities menus); sort the Builder's features by level; keep the science exact.
- Found while auditing: the Builder's old powder XRD used an unsourced scattering table (one row invented), stopped at index 6 and assumed B = 0.5. Replaced by `src/lib/crystal/xrd.ts`, a port of pymatgen's XRDCalculator (S-180, S-034), golden-tested peak by peak (2theta to 1e-6 degrees, intensity to 1e-4 percent, d, family counts).
- Added: Niggli-reduced cell (`niggliCell.ts`, S-055); unit-cell lines (none, one cell, every cell in the boundary; solid, dashed, dotted; width); bond search by element pair (min, max); orientation along [uvw] or normal to (hkl); Utilities card; Escape closes the report dialog.
- Levels (reading level D-011, switcher in the header): Beginner: view, styles, display options, scales, a, b, c views, distance and angle, supercell, atoms table and editing, checks, exports, workflow. Intermediate adds: Boundary, Orientation, Lattice tab and planes, cell lines, bond rules, Symmetry, Magnetic, VASP tab, slab and vacuum, design (dope, strain, rattle), add atom, XRD. Pro adds: Catalyst tab, transformation matrix P, Niggli cell, dihedral angle, a*, b*, c* views.

### VESTA parity

| VESTA | Builder | Level |
| --- | --- | --- |
| View: parallel or perspective, zoom, fit, view along axes | yes (orthographic toggle, fit, a, b, c and a*, b*, c*) | B, P for reciprocal |
| View: overall appearance (background colour) | theme only | gap 6 |
| Edit: undo, redo | yes | B |
| Edit data: unit cell, structure parameters (atoms) | yes (Lattice tab, atoms table, add atom) | B, I |
| Edit data: phase (several phases), volumetric data, crystal shape | no | gaps 1, 3, 5 |
| Edit: bonds (search by pair, min and max) | yes (by pair, one search mode) | I |
| Edit: vectors | yes for magnetic moments | I |
| Edit: lattice planes (hkl), distance | yes (hkl and d); no colour, offset or best plane for selected atoms | I, gap 7 |
| Objects: styles (ball-and-stick, space-filling, polyhedral, wireframe, stick) | yes | B |
| Objects: unit cell lines (none, single, all; solid, dotted, dashed; width) | yes | I |
| Objects: atoms and bonds radius, scale | scales yes; per-element colour and radius no | B, gap 6 |
| Objects: polyhedra (style, opacity, edges) | opacity and edges yes; the six VESTA styles no | B, gap 6 |
| Objects: asymmetric unit only, dot surface | no | gap 8 |
| Objects: isosurfaces, sections | no | gap 1 |
| Objects: boundary (fractional ranges) | yes; cutoff planes no | I, gap 7 |
| Objects: orientation ([uvw], (hkl)) | yes | I |
| Utilities: equivalent positions, symmetry operations | yes (Symmetry tab, report) | I |
| Utilities: geometrical parameters | distances, angles, dihedral, nearest neighbours | B, P |
| Utilities: standardization | transformation matrix P only; no automatic standard setting | gap 4 |
| Utilities: Niggli-reduced cell | yes | P |
| Utilities: powder diffraction pattern | yes, X-ray Cu K alpha 1, tested | I |
| Utilities: structure factors table, site potentials and Madelung energy, Fourier synthesis, model densities, Patterson | no | gaps 2, 4 |

### Missing, in the order to build them (each needs a cited source and a golden test first)

1. Volumetric data (CHGCAR, LOCPOT) with isosurfaces and sections: the most used VASP output; needs a lazy-loaded marching-cubes worker and a golden from pymatgen's VolumetricData. Intermediate.
2. Structure-factor table (|F|, phase per hkl): falls out of `xrd.ts`; golden from pymatgen. Pro.
3. Several phases in one view (for interfaces and heterostructures). Pro.
4. Standardization to the conventional setting (spglib `standardize_cell`) and site potentials with Madelung energy (Ewald sum with oxidation states, golden from pymatgen EwaldSummation). Pro.
5. Crystal shape (Wulff construction from surface energies, golden from pymatgen WulffShape). Pro.
6. Appearance: background colour, per-element colour and radius, polyhedra styles. Beginner (cosmetic, no science).
7. Boundary cutoff planes; lattice plane colour, offset and best plane through selected atoms (least squares). Intermediate.
8. Show only the asymmetric unit; dot surface. Intermediate.
- Fourier synthesis, Patterson and model electron densities need measured structure factors, which a DFT workflow does not produce; they stay out unless asked for.

| Check | Result |
| --- | --- |
| Unit tests `xrd.test.ts` (23) and `niggliCell.test.ts` (39) | pass |
| e2e `levels, cell lines, bond rules, orientation, XRD and Niggli utilities`, `side panels resize, no footer, ...` (site links in the status line) | pass |
