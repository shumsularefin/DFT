# Builder atom labels on their atoms (D-178)

## What was asked

The owner reported that atom labels in the Material Builder did not sit on the atoms, and that they jittered and
shook whenever the structure was turned or moved. They asked for each label to be fixed on its atom and to move
with it, as in VESTA.

## Cause

Every frame of a turn ran the label layout of D-154 again from scratch. Each label took the first of eight sides
around its atom, past the ball's edge, that covered no label of a nearer atom. While the view turned, atoms passed
each other on screen, so a label jumped from one side of its atom to another, and a label with no free side vanished
for a frame and came back. The labels were also never on the atom: the nearest place was beside the ball.

## What was built

- **Position** (Style tab, under Show Atom Labels): On the atom (the default, as VESTA) centres each label on its
  atom as text with a thin outline in the page colour, so it moves rigidly with the atom. Beside the atom keeps the
  D-154 layout.
- **Keep labels apart** is off by default. On the atom, it leaves out a label that would cover a nearer one and
  never moves a label. Beside the atom, each label keeps the side it had in the last frame while that side is free.
- Labels moved by hand (D-167) work in both positions.

Code: `placeLabels` in `src/components/studio/labels.ts` (position and the last frame's sides), the label pass in
`public/dft-studio/js/vesta.js`, the Position control in `src/components/studio/studio-body.html`.

## Gate results

- Unit tests: `src/components/studio/labels.test.ts` (12 tests, 3 new).
- e2e: `tests/e2e/builder.spec.ts`, "atom labels sit on their atoms and move with them while the view turns": on
  NiO, through six steps of a drag that turns the view, every label's centre stays within 1 px of its atom's centre
  on screen and none is left out; the labels move with the view; Beside the atom still puts them past the ball; axe
  clean. The D-154 label test still passes with the new defaults.
- The cloud session had no Chromium (Playwright's browser download is blocked there), so the e2e tests ran in CI
  only.

## Science traceability

No formula or data. Sources as D-154 (S-181, S-185).

## Not done

Labels drawn into exported images other than the view itself (unchanged from D-154).
