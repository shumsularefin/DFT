# Main column width and the track explainer (D-181)

## What was asked

The owner showed two pages. On Tools, the intro and each section description stopped about half way across while
the tool cards ran to the right edge. On the Learn track "The shapes of the math", the intro and every station sat
in a narrow left column with a large empty space to the right, and the explainer's animation did not work properly.

## Cause

- `base.css` gives every paragraph and list a 68ch measure. That reached page intros, section text and also
  `ol.track-stations`, the list that holds the track's explainer cards. `learning.css` added 80ch and 72rem caps.
- Inside an explainer card the picture sat under the equation and its terms, so on a wide screen half the card was
  empty.
- Pressing "Play the explainer" opened the player paused on its first frame. Nothing moved until a second Play
  button inside the player was pressed, which read as a broken animation. The equation was also shown twice, and a
  subscript a pixel too tall gave it a vertical scroll bar.

## What changed

- `src/styles/interface.css`: paragraphs and lists in the main column have no measure, so they reach the same right
  edge as the grids beside them on every page. Reading pages that set their own measure keep it.
- `src/styles/learning.css`: the 80ch and 72rem caps on Learn pages are gone.
- `src/components/explainer/Explainer.astro` and `explainer.css`: the card is a container. At 50rem and wider the
  still picture, or the live 3D view while it plays, sits beside the equation and terms, with Play and the steps
  under the equation. Cards that borrow a topic's stage, and narrow cards, stay one column. The live copy of the
  equation is hidden while the card's own sits beside the view, and the equation no longer scrolls vertically.
- `src/lib/explainer/mount.ts`: opening the explainer starts it playing (M17 rule 7: the reader pressed Play).
  Under reduced motion nothing plays by itself, as before.

## Gate results

- `npm run verify` passes locally.
- New e2e checks in `tests/e2e/layout-width.spec.ts`: on Tools at 1500 and 1024 px the intro and section text end
  within 2 px of the card grid, no card passes the column edge, no sideways scroll; on the track, the intro, station
  text and cards end at the table of contents' right edge, the picture and the live view sit beside the equation.
- `tests/e2e/explainers.spec.ts` updated for play on open, with a new check that reduced motion opens paused.
- Playwright's browser could not be installed in the cloud session, so e2e ran on CI only; CI also prints the
  review pictures from `ui-shots.spec.ts`.
