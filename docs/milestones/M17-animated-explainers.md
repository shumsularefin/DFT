# M17 Animated explainers: watch the equation become the shape

Added 2026-12-05 at the author's request (D-177). M16 gave every topic a live 3D stage that the reader can turn and change. The author's original idea goes one step further: a learner with basic knowledge should **understand an idea just by watching it**, the way the author's two references do (a stress cube with `T(e_j) = sigma_ij e_i`, a vector as a list, a matrix as a grid, a tensor as a cube, an outer product as stacked layers with their numbers, a Kronecker product with its index table, and a hydrogen panel where one moving radius marker runs through the radial plot, the cross-section and the cut-away 3D orbital at the same time). Today a stage shows a state; it does not tell a story, and its equation sits in the text column with no link to the picture.

This milestone adds **explainers**: short, scrubbable animations in which each term of an equation is tied to a shape, every number on screen comes from a tested library, and several linked panels (a 3D view, a plot, a cross-section, a table) move together from one shared timeline.

Read with: `docs/milestones/M16-3d-handbook.md` (the engine and the stage this builds on), D-007, D-023, D-058, D-102, D-105, D-106, D-122.

## 1. What counts as an explainer (binding for every stage)

An explainer ships only if all seven hold. `scripts/guard/check-explainers.mjs` (M17.1) and the explainer e2e spec enforce them.

1. **It moves for a reason.** Every beat changes the geometry or the physics (a parameter tween, a term being added, a sum growing), not only the camera.
2. **The equation is live.** Each term of the equation names the layer groups it draws. Hovering or focusing a term lights its shapes and dims the rest; picking a shape lights its term. The current beat's term is lit by itself.
3. **Panels agree.** All panels read one parameter set sampled from one timeline, so a marker at r = 60 a0 is at 60 a0 in every panel at every frame (tested).
4. **Numbers are real.** Every value comes from a tested library in `src/lib/physics/`, `src/lib/crystal/` or a golden dataset, with `@source` ids. A drawing of an idea with no numbers carries the `illustrative` badge.
5. **It reads without the animation.** Every beat has a plain-language narration and the scene's generated `describe()` text, rendered on the server as an ordered list, so a reader without WebGL, without JavaScript or with reduced motion gets the whole explanation.
6. **It is operable from the keyboard.** Play, pause, previous and next beat, scrub, and term focus all work with keys; focus is visible; axe is clean.
7. **It respects the reader.** Under `prefers-reduced-motion` beats cut instead of tween and nothing autoplays. Nothing plays until the reader presses Play. **Changed by M18 (D-182): a figure plays in place while at least half of it is in view and can be paused at any time; under reduced motion it still never starts by itself.**

## 2. Architecture

> Changed by M18 (D-182): the player no longer borrows the page's stage or uses WebGL. Cards draw flat shapes with `src/lib/figure/` and play in place. The contract, timeline and bindings below still hold.

```
src/lib/explainer/                pure, no DOM, tested in Node
  types.ts        ExplainerDef: scene, panels, equation terms, table, beats
  timeline.ts     sample(def, tMs) -> params, beat index, beat progress, lit terms (easing, holds, cuts)
  bindings.ts     validate term -> group and table row -> item bindings against built frames
  plot.ts         2D panels as data: curves, markers, shaded areas, from the same params
  registry.ts     id -> lazy import of an explainer module (code split per explainer)
  explainers/     one file per explainer, each with its own test
src/lib/viewer3d/
  Viewer3D.ts     + updateFrame(): update GPU buffers in place when the layer shapes match (no rebuild per frame)
                  + emphasize(groups): dim every other group, outline the chosen ones
  viewports.ts    several 3D panels drawn by one renderer with scissor viewports (one WebGL context, D-058)
src/components/explainer/
  Explainer.astro   server: KaTeX equation with each term tagged, narration list, table, poster; zero JS until played
  player.ts         framework-free controller (like StageApp): play, pause, step, scrub, speed, term hover, live region
  PlotPanel.ts      SVG plot panel, redrawn from plot.ts data
  explainer.css
scripts/guard/check-explainers.mjs   rule checks of section 1 on every registered explainer
tests/e2e/explainers.spec.ts         play, scrub, keys, reduced motion, no WebGL, axe, CSP, panel agreement
```

**One timeline, many panels.** An explainer is a list of beats. A beat sets target parameter values, a duration, an easing, the terms it lights and a narration line. `timeline.sample()` turns a time into one parameter set; the player passes that set to every panel. Numbers tween smoothly, choices switch at the start of a beat, and integer steps (terms added to a sum, SCF iterations) advance one at a time so each new term is visible.

**Equation linked to shapes.** The equation is written in TeX with `\htmlData{term=k}{...}` around each term and rendered by KaTeX on the server (already pinned, 0 KB of client math). The player wires hover, focus and click on `[data-term]` to `Viewer3D.emphasize()` and to the plot panels.

**One canvas per page.** On a topic page the explainer card sits in the text column with its poster and a Play button; Play loads it into the page's one stage (D-058), which gains an explainer mode with the equation strip on top, the panels, and the player bar. Several 3D panels share that canvas through scissor viewports. On the guided path the same controller drives `StageView`. 2D plots are SVG, so they cost no GPU.

**Performance on modest machines.** Explainer code and its scene load only on Play (a lazy chunk per explainer, at most 20 KB gzip each, a new `explainer` budget line). Frames update GPU buffers in place when the shapes match, and fall back to a rebuild only when the topology changes (a new term, a new atom). The player measures build time and lowers its update rate (60, 30, 20 Hz) so a frame never blocks for more than 8 ms; the device pixel ratio stays capped at 2; the stage pauses when hidden or off screen. Heavy geometry (orbital isosurfaces) keeps using the existing worker.

**No new runtime dependency.** three.js 0.186.1, KaTeX 0.19.1 and React stay as pinned (D-002).

## 3. The explainer list

Grouped by where they live. Each row: what is animated, the linked equation or table, the panels, and the data. Badge: C computed from a tested library, T toy model, I illustrative. Batch is the build order (section 4).

### The language of the math (new short Learn track, linked from every topic that uses the idea)

| # | Explainer | What moves | Equation or table | Panels | Badge | Batch |
|---|---|---|---|---|---|---|
| E1 | A list, a grid, a cube | Dots fly from a column (vector) into a square (matrix) into a cube (3-tensor); then each shape is named where DFT uses it: plane-wave coefficients, the Hamiltonian matrix, the density on the FFT grid | `v_i`, `M_ij`, `T_ijk`; index table | 3D, table | I | 1 |
| E2 | Outer product as stacked layers | Three number vectors u, v, w along the axes multiply into layers of numbers, layer by layer; then the same product makes the 3D box wavefunction from three 1D waves | `T_ijk = u_i v_j w_k`, `psi(x,y,z) = X(x) Y(y) Z(z)` | 3D, three 1D plots | C | 1 |
| E3 | Kronecker product and the index table | Two small matrices combine block by block; the r, c, v table fills row by row; then spin times space builds a spin-orbital basis | `A (x) B`, index table | 3D grid, table | C | 3 |
| E4 | The stress cube | Arrows grow on each face of a cube, one column of sigma at a time; a strain slider deforms the cube and the arrows follow | `T(e_j) = sigma_ij e_i` | 3D, matrix | C | 4 |
| E5 | Principal stresses and Mohr's circle | The cube turns; normal and shear arrows change; a point runs round Mohr's circle; at the principal angle the shear arrows vanish (eigenvectors) | Mohr's circle, eigenvalues of sigma | 3D, 2D circle | C | 4 |
| E6 | Eigenvectors: directions a matrix only stretches | A matrix acts on a field of arrows; most turn, the eigenvectors only stretch; then `H psi = E psi` as the same picture | `M v = lambda v` | 3D, 2D | C | 3 |

### Module 2, quantum basics

| # | Explainer | What moves | Equation | Panels | Badge | Batch |
|---|---|---|---|---|---|---|
| E7 | A plane wave and its wave vector | Wavefronts as sheets in 3D; the k arrow turns and the sheets turn with it; k grows and the spacing shrinks | `psi = e^{i k . r}`, `lambda = 2 pi / abs(k)` | 3D, 1D cut | C | 1 |
| E8 | The complex wavefunction as a helix | The helix turns in time with phase `e^{-iEt/hbar}`; real and imaginary shadows; the density band stays still | `psi = A e^{i(kx - omega t)}`, `abs(psi)^2` | 3D, two 1D plots | C | 1 |
| E9 | Superposition | Two plane waves add point by point; then many add into a wave packet whose envelope narrows as terms are added | `psi = sum c_k e^{ikx}` | 3D, coefficient bars | C | 1 |
| E10 | Particle in a box | Left and right moving waves add into a standing wave; n steps up, nodes appear, the energy ladder grows as n squared | `E_n = n^2 h^2 / 8 m L^2` | 3D, level ladder | C | 2 |
| E11 | Hydrogen orbitals, linked panels | One radius marker moves through the radial plot, the cross-section and the cut-away orbital at once (the author's second reference) | `psi_nlm = R_nl(r) Y_lm(theta, phi)` | radial plot, spherical harmonic, cross-section, cut-away 3D | C | 1 |

### Module 3, many electrons

| # | Explainer | What moves | Equation | Panels | Badge | Batch |
|---|---|---|---|---|---|---|
| E12 | The exponential wall | One electron's wavefunction is a list, two make a grid, three a cube; the storage counter explodes as electrons are added | `Psi(r_1, ..., r_N)`, grid points `M^{3N}` | 3D, counter table | C | 2 |
| E13 | From wavefunction to density | The two-electron grid collapses by summing along one axis into a single curve: the density | `n(r) = N integral abs(Psi)^2 dr_2 ...` | 3D, 1D plot | T | 2 |

### Module 4, Kohn-Sham

| # | Explainer | What moves | Equation | Panels | Badge | Batch |
|---|---|---|---|---|---|---|
| E14 | Hohenberg-Kohn: the density decides | Potentials and densities as two rows of shapes; each potential maps to one density and back | `V_ext <-> n(r)` | 3D | I | 3 |
| E15 | The Kohn-Sham idea | Electrons joined by springs become free electrons in one shared landscape; the landscape is built by stacking its terms | `V_eff = V_ext + V_H + V_xc` | 3D surfaces, term bars | T | 3 |
| E16 | The SCF loop | Density in, potential out, new density, mixing; the loop turns until the change drops below the threshold; the table logs each iteration | `n -> V_eff -> psi -> n'`, `dE` table | 3D, convergence plot, table | T | 3 |
| E17 | The Hamiltonian as a grid | The plane-wave Hamiltonian fills: kinetic energy on the diagonal, the potential off it; diagonalising gives the levels | `H_GG' = (hbar^2/2m) abs(k+G)^2 delta + V(G-G')` | 3D matrix, levels | T | 3 |

### Module 5, practical choices

| # | Explainer | What moves | Equation | Panels | Badge | Batch |
|---|---|---|---|---|---|---|
| E18 | Building a function from plane waves | Plane waves are added one at a time; the sum sharpens toward the target; the coefficient list fills; truncation is ENCUT | `psi(x) = sum_G c_G e^{iGx}` | 3D, coefficient bars, error plot | C | 1 |
| E19 | Reciprocal lattice and G vectors | The real lattice, then its reciprocal; the condition `a_i . b_j = 2 pi delta_ij` lit pair by pair | `b_1 = 2 pi (a_2 x a_3) / V` | 3D, dot-product table | C | 2 |
| E20 | The ENCUT sphere grows | The cutoff sphere grows; G vectors pop in with their kinetic energy; the count follows `E^{3/2}` | `hbar^2 abs(k+G)^2 / 2m <= ENCUT` | 3D, count plot, table | C | 1 |
| E21 | Bloch's theorem | A plane-wave envelope times a cell-periodic function gives a Bloch wave; k slides and the envelope stretches | `psi_k = e^{ik.r} u_k(r)` | 3D, three 1D plots | C | 2 |
| E22 | Building the Brillouin zone | Bisecting planes to the nearest reciprocal points cut away space until the zone is left | Wigner-Seitz rule | 3D | C | 2 |
| E23 | Sampling the zone with k-points | A mesh fills the zone; symmetry folds points onto the irreducible wedge; weights are counted | k-mesh, weights table | 3D, table | C | 2 |
| E24 | Bands from a moving k | k walks the path; the energies at each k are drawn as it goes; in 2D the bands rise as surfaces and the Fermi plane cuts them | `E_n(k)` | 3D, band plot | T | 2 |
| E25 | The density of states from bands | Energies from every k-point fall into bins and build the DOS | `g(E) = sum delta(E - E_nk)` | 3D, DOS plot | T | 2 |
| E26 | Smearing | The occupation step softens as sigma grows; partly filled levels light up | Fermi-Dirac and Gaussian occupations | 2D, levels | C | 4 |
| E27 | Pseudopotentials | The wiggly all-electron wave and the smooth pseudo wave agree beyond r_c; fewer plane waves are needed | `r_c`, plane-wave count | 3D, radial plot | T | 4 |
| E28 | Real space and reciprocal space by FFT | The density cube transforms into its G sphere and back | FFT, NGX, NGY, NGZ | two 3D panels | C | 4 |
| E29 | Spin up, spin down | Two densities, their difference is the magnetisation; collinear arrows then free arrows | `m = n_up - n_down` | 3D, 1D plot | T | 4 |

### Modules 9 and 12, analysis and properties

| # | Explainer | What moves | Equation | Panels | Badge | Batch |
|---|---|---|---|---|---|---|
| E30 | Forces and relaxation | Atoms roll downhill on an energy landscape along minus the gradient; steps shrink near the minimum | `F = -grad E` | 3D surface, energy plot | T | 4 |
| E31 | A phonon is an eigenvector | Balls on springs vibrate in one normal mode at a time; the dynamical matrix grid lights the mode | `D u = omega^2 u` | 3D, matrix | T | 4 |
| E32 | The elastic tensor | A cube is strained along each Voigt direction; the 6 by 6 matrix fills; the direction surface of Young's modulus grows | `sigma_i = C_ij epsilon_j` | 3D, matrix | C | 4 |

## 4. Stages

| Stage | Title | Depends on | Size | Tier |
|---|---|---|---|---|
| M17.1 | Explainer core: types, timeline, bindings, plot data, guard | M16 | M | A |
| M17.2 | Engine: in-place frame updates, emphasis, scissor viewports | M17.1 | M | A |
| M17.3 | Explainer card, player, stage explainer mode, e2e | M17.1, M17.2 | L | B |
| M17.4 | Batch 1: E1, E2, E7, E8, E9, E11, E18, E20 | M17.3 | L | A |
| M17.5 | Batch 2: E10, E12, E13, E19, E21 to E25 | M17.4 | L | A |
| M17.6 | Batch 3: E3, E6, E14 to E17 | M17.4 | L | A |
| M17.7 | Batch 4: E4, E5, E26 to E32 | M17.4 | L | A |
| M17.8 | Learn track "The shapes of the math", guided path wiring, audit | M17.4 to M17.7 | M | B |

Each batch is its own pull request: every check green, then the author is asked before merge and deploy.

## M17.1 Explainer core: types, timeline, bindings, plot data, guard (Tier A)

**Goal**: An explainer is pure data and pure functions, checked in Node before it reaches a browser.
**Depends on**: M16.1, M16.3
**Size**: M
**Budget**: 60 min.
**Sources**: none of its own; each explainer cites its own.
**Deliverables**:
- `src/lib/explainer/types.ts`, `timeline.ts`, `plot.ts`, `bindings.ts`, `registry.ts`, `eager.ts`.
- `scripts/guard/check-explainers.mjs`, registered in `run-all.mjs`.
**Tasks**:
- Beats on one timeline: tween numbers, step integers one at a time, switch selects at a beat's start, wrap time; reduced motion makes every beat a cut.
- `checkExplainer` enforces section 1: physics parameters move, terms bind to drawn groups, narration and describe present, sources set.
**Tests and reference values**: `timeline.test.ts`, `plot.test.ts`, `bindings.test.ts`, `explainers.test.ts` (every registered explainer passes the rules; a frame builds in under 40 ms).
**Done when**: unit tests and the guard pass; an explainer missing a test or a placed `<Explainer id>` that does not exist fails the guard.
**Not in this stage**: any browser code.

## M17.2 Engine: in-place frame updates, emphasis, scissor viewports (Tier A)

**Goal**: A beat updates the live view without rebuilding it, and a term can dim every shape it does not draw.
**Depends on**: M17.1
**Size**: M
**Budget**: 60 min.
**Sources**: none.
**Deliverables**:
- `Viewer3D.updateFrame(frame)`, `emphasize(groups)`, `sameShape`; dimmed labels in `v3d.css`.
**Tasks**:
- Same layer shapes: update buffers and labels in place; otherwise rebuild only the changed layer, or the whole frame.
- Scissor viewports for several 3D panels on one canvas, when an explainer needs them.
**Tests and reference values**: `engine.test.ts` block "Viewer3D frame updates and emphasis (M17.2)".
**Done when**: engine tests pass; a frame update of the same shape allocates no new geometry.
**Not in this stage**: the player.

## M17.3 Explainer card, player, stage explainer mode, e2e (Tier B)

**Goal**: A reader presses Play on a card in a topic and watches the equation, the 3D view and the plots move together.
**Depends on**: M17.1, M17.2
**Size**: L
**Budget**: 90 min.
**Sources**: none of its own.
**Deliverables**:
- `src/components/explainer/Explainer.astro`, `explainer.css`; `src/lib/explainer/equation.ts`, `clock.ts`, `mount.ts`.
- `StageApp.hostExplainer()` and `stageFor()`; stage slots in `TopicStage.astro`.
- `tests/e2e/explainers.spec.ts`; an `explainer` lazy chunk budget.
**Tasks**:
- Server-render the equation (MathML, terms tagged), a still of the first beat with its plots, the steps and the sources.
- Play borrows the page's stage (one canvas, D-058) or opens a view in the card; without WebGL the plots and narration still play.
- Keys Space, [ , ] and Escape; scrub; speed; pause when the tab is hidden; reduced motion cuts.
**Tests and reference values**: `equation.test.ts`, `clock.test.ts`, the e2e spec (play, keys, scrub, reduced motion, no WebGL, axe, CSP).
**Done when**: `npm run verify` and the e2e spec pass; content pages keep 15 KB initial JS.
**Not in this stage**: new explainers beyond E7.

## M17.4 Batch 1: E1, E2, E7, E8, E9, E11, E18, E20 (Tier A)

**Goal**: The first eight explainers, placed in their topics.
**Depends on**: M17.3
**Size**: L
**Budget**: 120 min.
**Sources**: as each row of section 3 needs, registered in `docs/SCIENCE_SOURCES.md`.
**Deliverables**:
- `src/lib/explainer/explainers/<id>.ts` and `<id>.test.ts` for each; `<Explainer id>` in its topic.
**Tasks**:
- Reuse `src/lib/physics` where it already computes the numbers (hydrogen, box, wave packet).
**Tests and reference values**: each explainer's test checks its pure numbers against a cited value or a golden file.
**Done when**: every explainer passes the guard and its test; e2e and axe clean on each page.
**Not in this stage**: batch 2.

## M17.5 Batch 2: E10, E12, E13, E19, E21 to E25 (Tier A)

**Goal**: Explainers for the box, the many-electron wall, reciprocal space, Bloch waves, the zone and bands.
**Depends on**: M17.4
**Size**: L
**Budget**: 120 min.
**Sources**: as each row of section 3 needs.
**Deliverables**:
- One module and one test per explainer; placed in its topic.
**Tasks**:
- As M17.4.
**Tests and reference values**: as M17.4.
**Done when**: as M17.4.
**Not in this stage**: batch 3.

## M17.6 Batch 3: E3, E6, E14 to E17 (Tier A)

**Goal**: Explainers for products of matrices, eigenvectors and the Kohn-Sham machinery.
**Depends on**: M17.4
**Size**: L
**Budget**: 120 min.
**Sources**: as each row of section 3 needs.
**Deliverables**:
- One module and one test per explainer; placed in its topic.
**Tasks**:
- Table panels (index tables, SCF logs) render from the same parameters as the 3D view.
**Tests and reference values**: as M17.4.
**Done when**: as M17.4.
**Not in this stage**: batch 4.

## M17.7 Batch 4: E4, E5, E26 to E32 (Tier A)

**Goal**: Explainers for stress, smearing, pseudopotentials, FFT, spin, forces, phonons and the elastic tensor.
**Depends on**: M17.4
**Size**: L
**Budget**: 120 min.
**Sources**: as each row of section 3 needs.
**Deliverables**:
- One module and one test per explainer; placed in its topic.
**Tasks**:
- As M17.4.
**Tests and reference values**: as M17.4.
**Done when**: as M17.4.
**Not in this stage**: the Learn track.

## M17.8 Learn track "The shapes of the math", guided path wiring, audit (Tier B)

**Goal**: A short Learn track built from E1 to E6, linked from every topic that uses those ideas, and an audit of all explainers.
**Depends on**: M17.4, M17.5, M17.6, M17.7
**Size**: M
**Budget**: 90 min.
**Sources**: those of the explainers it uses.
**Deliverables**:
- The track's stations; links from topics; an audit report.
**Tasks**:
- Check every explainer page for axe, size, reduced motion and no WebGL.
**Tests and reference values**: e2e over every page with an explainer.
**Done when**: the audit finds nothing open.
**Not in this stage**: audio or video export.

## 5. Done when (every stage)

- `npm run verify` and the explainer e2e spec pass; axe is clean on every page with an explainer.
- Every explainer passes the guard: beats move geometry, every term binds to a group that exists, narration and describe text present, sources registered, badge honest.
- Size budgets hold: content pages stay at 15 KB initial JS; each explainer chunk at most 20 KB gzip.

## 6. Not in M17

- Narrated audio or video export.
- Explainers for module 6 to 8 file and job topics (files and jobs are not shapes; their stages from M16 stay).
- Phone layouts beyond "nothing overflows and nothing is lost" (D-105).
