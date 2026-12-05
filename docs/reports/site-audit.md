# Site audit (2026-12-04)

Whole-site audit asked for by the owner: structure, UX and flow, design consistency, animation and performance, dead
or conflicting code, accessibility and tests. Base: `main` at b5abc12 (PR #87). Branch `claude/project-thread-i8your`.

How it was checked: the project's own gates (`npm run verify`, before and after), a parser pass over all 142 built
pages (headings, ids, labels, titles, descriptions), source greps for colours, motion, buttons, names and unused
exports, and a read of the CI, deploy and hosting config. This environment has no Chromium and cannot download one,
so no page was rendered here; the end-to-end, axe and Lighthouse checks run in CI on the pull request.

## 1. Map

- 47 page files build 142 pages: 83 handbook topic pages, 17 Workflow pages, 12 tools, 11 demo pages under `/design/`,
  the rest content and reference pages.
- Source: about 129k lines of TypeScript, TSX, Astro and CSS in `src/`, plus 7,444 lines of older JavaScript in
  `public/dft-studio/js/` (the Material Builder's viewer and steps) and 2.4 MB of Builder data.
- CI: guards, verify, end-to-end with axe, Firestore rules and Lighthouse; deploy runs only after a green CI on main.
  The last four pushes to main were green and deployed. Baseline verify: 3715 tests pass, 0 type errors, all size and
  contrast budgets met.

## 2. UX, flow and design consistency

| Finding | State |
|---|---|
| Ctrl+K palette listed 15 routes: it missed Guided path, Workflow and its 16 steps, the 3 reference pages, Material and Molecule Builder, Screening, Planner, Error finder, Review, tolerance factor and work function | Fixed |
| One tool, several names: Input builder / Input Builder, Research planner / Research Planner, K-path tool / k-path tool; the starter project page's tab title differed from its heading | Fixed |
| Molecule mode kept the hidden heading "Material Builder" | Fixed |
| The sidebar groups tools as Build and Calculate; the tools page groups them by research stage (Structure, Inputs, Convergence, Run and review, Properties). k-path and Magnetic sit under Calculate in one and Inputs in the other; Error finder sits under Calculate | Proposal 2 |
| Three button looks: the site `.btn`, the review tool's `.rev-btn` (monospace, page background) and the tolerance tool's own buttons, plus the Builder's Tailwind buttons | Proposal 6 |
| Two plot palettes: Okabe-Ito in most labs, Open Color oranges and blues in the ENCUT lab, k-mesh lab and metal-insulator panel. The four Okabe-Ito colours were also written as literals in nine files | Literals fixed (one `SERIES` constant); palette is proposal 7 |
| The Builder sets 58 font sizes in pixels, 9.5 to 12.5 px, outside the site's type scale | Proposal 5 |
| The 11 `/design/` demo pages ship to the live site (noindex) and 9 of them were in the sitemap | Sitemap fixed; build is proposal 10 |

## 3. Animation and performance

- Every page is inside its budget. Content pages load 7 KB of JS; the heaviest are the OSZICAR and OUTCAR topic
  (176 of 200 KB) and the Input Builder (167 of 200 KB). The size check counts `client:visible` islands as initial,
  so real first loads are lower.
- Motion uses tokens that are 0 ms under reduced motion. Two Builder transitions used fixed times (and one animated
  `all`); both now use the tokens.
- The Builder's scripts and data in `public/dft-studio/` (about 424 KB of scripts and 384 KB of index data loaded with the page) are revalidated on
  every visit (`max-age=0`) because their names carry no hash. Proposal 4 would let them cache like `/_astro/`.
- Build noise: Vite warns about chunks over 500 kB and `node:fs` in RDKit. Both are the lazy RDKit worker and are
  expected (proposal 11).

## 4. Code: dead, duplicated, conflicting

- Two symmetry engines in the Builder. `vesta.js` has its own operation finder and guesses a space group that the
  Info panel, the Symmetry tab and the CONTCAR report show as "Space Group", with no Heuristic badge, while the
  Builder's Symmetry tools run moyo (golden-tested). The two can disagree on one structure. This conflicts with the
  rule that estimates are marked (proposal 1).
- Duplicated readers: `vesta.js` reads POSCAR, CIF and XYZ itself although `src/lib/crystal/io.ts` and `cif.ts` are
  golden-tested; `studio-analyze.js` reads DOSCAR and EIGENVAL beside `src/lib/vasp/` (it is labelled Heuristic);
  the Builder's KPOINTS step uses the VASPKIT spacing convention and the Input Builder the KSPACING one (both stated
  in their UI). Proposal 3.
- `public/dft-studio/js/` is excluded from ESLint and Prettier and has no unit tests; only end-to-end tests cover it.
- Removed: `analyze` and `registerMoyo` (an API that always threw, since nothing registered moyo), 7 other unused
  exports, unused variables in the Builder scripts (one was a radius lookup per atom pair in the bond loop), the
  never-imported `@/` path alias whose `baseUrl` TypeScript 6 deprecates (plain `tsc` failed on it), and Zod's
  deprecated `.finite()`.
- Left for a decision: `ToleranceExplorer.astro` was built for Module 10 and never embedded (proposal 9); 8 small
  helpers kept for tests and scenes (`expectedCorrect`, `hpkotPathFor`, `placeNear`, `quatConj`, `sampleAt`,
  `toFrac`, `triangleNormal`, `worstContrast`).

## 5. Accessibility and tests

- 19 Builder inputs, selects and text areas had no accessible name; their labels now point at them, and the rest
  have an `aria-label`. Two icon-only close buttons got the name Close. Fixed.
- `id="help-title"` was used twice on `/builder/` (shortcuts dialog and the Builder's help modal), so the dialog
  was named by the wrong element. Fixed.
- Builder inputs removed the focus outline; they now show a 2 px accent ring on keyboard focus. Fixed.
- No unit tests beside `volume.ts` (946 lines), `structureEditor.ts`, `molecule.ts` and `symmetryTools.ts`, nor for
  the 7,444 lines of Builder JavaScript (proposal 8).

## Proposed actions (need the owner's decision), most valuable first

1. **Builder space group from moyo.** Show moyo's result in the Info panel, Symmetry tab and reports, and drop the
   guesser. Cost: about one session. Risk: low to medium, Builder end-to-end tests cover it.
2. **One order for the tools.** Group the sidebar by the tools page's five research stages, or at least put k-path
   and Magnetic under Build. Cost: small. Risk: low; changes what users see in the sidebar.
3. **Retire the Builder's duplicate readers.** Read POSCAR, CIF and XYZ through `src/lib/crystal`, DOSCAR and
   EIGENVAL through `src/lib/vasp`. Cost: medium. Risk: medium, file round trips need re-testing.
4. **Move the Builder scripts into `src/` as modules.** Linted, typed, hashed and cached for a year. Cost: large.
   Risk: medium to high; do after 1 and 3.
5. **Builder type scale.** Replace 9.5 to 12.5 px with the site's steps (12 px minimum). Cost: small to medium.
   Risk: a denser panel may need layout tweaks.
6. **One button look.** Move the review and tolerance tools to `.btn` variants. Cost: small. Risk: low.
7. **One plot palette.** Okabe-Ito in the ENCUT lab, k-mesh lab and metal-insulator panel. Cost: small. Risk: low,
   colours change.
8. **Unit tests** for `volume.ts`, `structureEditor.ts` and `symmetryTools.ts`. Cost: medium. Risk: none.
9. **ToleranceExplorer:** embed it in Module 10 or delete it. Cost: very small.
10. **Keep `/design/` out of the live build** (the tests still need it, so a test-only build flag). Cost: small.
    Risk: low to medium for CI.
11. **Quiet the known RDKit build warnings.** Cost: very small.

## What was done with the proposals (2026-12-05)

The owner asked for all of them. Done: 1 (D-171), 2 (D-172), 3 (D-173; the Builder's CIF reader stays, because it
keeps partial occupancy, site labels and ADPs that the site's reader drops), 5 to 7 (D-174), 8 to 11 (D-175).
Not done: 4, moving the Builder scripts into `src/` as modules. It is the largest and riskiest item and changes no
behaviour; with 1 and 3 done, the scripts now call the site code through `SiteBridge` for symmetry and file reading,
so it can follow as its own stage. New building and editing tools in the Builder followed (D-176).

## Gate results

- `npm run verify` before the changes: pass. After: see the pull request (format, lint, typecheck, 243 test files,
  guards, content lint, build, links, size, contrast).
- End-to-end, axe and Lighthouse: not run here (no Chromium in this environment); they run in CI on the pull request.
