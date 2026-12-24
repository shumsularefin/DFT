# M18 Drawn figures: the Study section as a moving textbook board

Added 2026-12-22 at the author's request (D-182). The author's reference is a short film that explains the tensor with solid, outlined, flat-coloured shapes in linked panels, labels set as mathematics on the shapes, and equations lit one term at a time. Against it the Study section fell short: pressing Play took the picture out of its place and played it small in the side stage, pictures were thin lines with tiny arrows, labels read as program text, stage pictures jumped when they went live, and their colours were too dark.

Read with: `M17-animated-explainers.md` (the explainer contract; this milestone changes its section 2 and rule 7), `M16-3d-handbook.md` (the topic stage), D-058, D-105, D-177, D-181, D-182.

Budget: L for each part. Tier A.

## What changes

1. **One drawing engine** (`src/lib/figure/`). A figure is a list of flat shapes. The server prints them as SVG; the browser paints the same list on a canvas in the same box. The still is the first frame of the film, so nothing moves when it starts.
2. **Figures play in place.** An explainer plays inside its own card when at least half of it is in view, loops, and stops when it leaves the view. It has pause, step, scrub, speed, all steps, full screen, and turning by drag or arrow keys. Under `prefers-reduced-motion` it never starts by itself. This replaces rule 7 of M17 and the loan of the page's stage.
3. **One visual language.** Solid shapes with an ink outline; tones with a fixed meaning (real part orange, imaginary part blue and dashed, density teal, k and cutoffs crimson, energies purple); each term of an equation wears the tone of its shapes; labels are set as mathematics.
4. **Topic stages** use the same engine for the still, one box size before and after going live, the same fit, colours and labels.
5. **Topic pages** give the text and the picture the room that navigation took.

## Milestone done when

- Every explainer starts, steps and loops in its own card; no box moves between still and live (measured in e2e).
- The still equals the first live frame for all 32 explainers (unit test).
- A stage's box and object keep place, size and angle when it goes live (e2e).
- No label shows program text such as `sigma_xx`; every term has the tone of its shapes.
- At most 3000 shapes in any panel at any moment (unit test).
- Reduced motion, no JavaScript and no WebGL each leave a complete, readable explanation.
- `npm run verify`, the full e2e suite and axe pass; JS and CSS budgets hold; no new dependency.

## Not in this milestone

New physics, new topics, sound or video export, phones (D-105), the Material Builder and the other tools.

## M18.1 Drawn-figure engine (Tier A)

- **Goal**: One list of flat shapes that the server prints as SVG and the browser paints on a canvas, identically.
- **Depends on**: M17.8
- **Size**: L
- **Deliverables**: `src/lib/figure/{mathtext,prim,space,plot2d,board,shapes3d}.ts`, `src/components/figure/figure.css`, tones in `palette3d.ts`.
- **Tasks**: Labels set as mathematics; shapes with an ink outline and a tone; projection, fit and depth order; plots and tables; the board that holds linked panels and moves between beats.
- **Tests and reference values**: Unit tests beside each file; geometry is checked against closed forms (projection, winding, fit). No physics is added.
- **Done when**: The still equals the first live frame, and no panel holds more than 3000 shapes, for all 32 explainers.
- **Not in this stage**: The player, the explainers' content.

## M18.2 Player and card (Tier A)

- **Goal**: An explainer plays in its own place, and nothing moves when it starts.
- **Depends on**: M18.1
- **Size**: M
- **Deliverables**: `Explainer.astro`, `explainer.css`, `mount.ts`, `clock.ts`, `tests/e2e/explainers.spec.ts`.
- **Tasks**: Start at half in view, loop, stop out of view; pause, step, scrub, speed, all steps, full screen, turning by drag and arrow keys; reduced motion and no JavaScript.
- **Tests and reference values**: Unit tests of the clock; e2e measures the box before and after the start.
- **Done when**: Every explainer starts, steps and loops in its own card, by mouse and by keyboard.
- **Not in this stage**: The topic stages.

## M18.3 The 32 explainers redrawn (Tier A)

- **Goal**: Every explainer explains with solid shapes, linked panels and terms lit in step.
- **Depends on**: M18.1
- **Size**: L
- **Deliverables**: `src/lib/explainer/explainers/*.ts` and their tests.
- **Tasks**: Redraw each one; keep the physics and its reference values; write scales and cut-offs on the picture; have the result checked by an independent science review.
- **Tests and reference values**: The reference values of M17 stay as they are; a corrected claim gets a test against the solver or a closed form.
- **Done when**: All findings of the science review are fixed or listed in the report.
- **Not in this stage**: New physics, new explainers.

## M18.4 Topic stages (Tier A)

- **Goal**: The 3D view beside a topic keeps place, size and angle when it goes live, and reads clearly.
- **Depends on**: M18.1
- **Size**: L
- **Deliverables**: `src/lib/viewer3d/**`, `src/components/stage/**`, `tests/e2e/stage.spec.ts`.
- **Tasks**: Still and live view share one box, fit, colours and labels; labels behind solids are hidden; smooth transitions; repair the weak scenes.
- **Tests and reference values**: Unit tests of the fit, the layers and the hidden labels; e2e compares the still with the live view.
- **Done when**: Box and object keep place, size and angle on going live (e2e).
- **Not in this stage**: New scenes, the Material Builder.

## M18.5 Study layout and audit (Tier A)

- **Goal**: Text and picture get the room that navigation took, and the whole section passes its gates.
- **Depends on**: M18.2, M18.3, M18.4
- **Size**: M
- **Deliverables**: `ReadingBar.astro`, `reading-bar.ts`, `HandbookLayout.astro`, `WorkflowLayout.astro`, `learning.css`, `workflow.css`, `docs/reports/M18.md`.
- **Tasks**: One sticky bar on topic and Workflow pages; the module list shut below 1680 px and remembered; review of the real pages; report.
- **Tests and reference values**: E2e of the shell, the widths and the keyboard; axe. No reference values.
- **Done when**: `npm run verify`, the full e2e suite and axe pass, and the budgets hold.
- **Not in this stage**: Pages outside the Study section.

