// Animated explainers (M17.3, redrawn in M18, D-182): the figure is readable before JavaScript (equation, still, every
// step); it plays in its own place while it is in view and loops; the reader pauses, steps, scrubs and turns it from the
// mouse or the keyboard; a term lights its shapes; nothing on the page moves; reduced motion never starts it; it needs no
// WebGL. Axe and CSP stay clean.
import { expect, test, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const URL = '/handbook/02-quantum-basics/particles-and-waves/';
const TRACK = '/learn/shapes-of-the-math/';

/** Scroll a figure's main picture to the middle of the window and wait until the player has taken over. */
async function show(page: Page, id: string): Promise<Locator> {
  const card = page.locator(`[data-explainer="${id}"]`);
  await card
    .locator('[data-xp-panel="main"]')
    .evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(card).toHaveAttribute('data-xp-state', 'live', { timeout: 30_000 });
  return card;
}

async function open(page: Page, url = URL, id = 'plane-wave'): Promise<Locator> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  return show(page, id);
}

/** Pause, then go back to the start, so a test steps from a known beat. */
async function pauseAtStart(card: Locator) {
  await expect(card).toHaveAttribute('data-xp-playing', 'true');
  await card.getByRole('button', { name: 'Pause' }).click();
  await expect(card).toHaveAttribute('data-xp-playing', 'false');
  await card.locator('[data-xp-scrub]').fill('0');
}

const time = (card: Locator) => card.getAttribute('data-xp-t').then(Number);
const params = async (card: Locator) => JSON.parse((await card.getAttribute('data-xp-params'))!);
/** A cheap fingerprint of what a panel shows. */
const pixels = (card: Locator, panel = 'main') =>
  card
    .locator(`[data-xp-panel="${panel}"] canvas`)
    .evaluate((c: HTMLCanvasElement) => c.toDataURL('image/png'));

/** Every box of the figure relative to the figure, and the figure's height. The player bar is sticky, so it is left out. */
const boxes = (card: Locator) =>
  card.evaluate((e) => {
    const o = e.getBoundingClientRect();
    const sel =
      '.xp-board, .fg-panel, .fg-view, .xp-eq, .xp-eq math, .xp-readouts, .xp-readouts > div, .xp-story, .xp-beats, .xp-terms, .xp-foot';
    const round = (x: number) => Math.round(x * 2) / 2;
    return [e, ...e.querySelectorAll(sel)].map((x) => {
      const r = x.getBoundingClientRect();
      return `${x.getAttribute('class') ?? x.tagName} ${round(r.x - o.x)} ${round(r.y - o.y)} ${round(r.width)} ${round(r.height)}`;
    });
  });

function noWebGL(page: Page) {
  return page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      id: string,
      ...rest: unknown[]
    ) {
      if (/webgl/i.test(id)) return null;
      return (orig as (...a: unknown[]) => unknown).call(this, id, ...rest);
    } as typeof orig;
  });
}

test.describe('animated explainer', () => {
  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('equation terms, a still of every panel and every step are on the page, and no dead controls', async ({
      page,
    }) => {
      await page.goto(URL);
      const card = page.locator('[data-explainer="plane-wave"]');
      for (const t of ['psi', 'k', 'r', 'omega', 'lambda'])
        await expect(card.locator(`[data-xp-eq] [data-term="${t}"]`)).toHaveCount(1);
      const panels = card.locator('[data-xp-panel]');
      expect(await panels.count()).toBeGreaterThan(1);
      for (const p of await panels.all()) await expect(p.locator('svg')).toBeVisible();
      await expect(card.locator('[data-xp-beats] li')).toHaveCount(5);
      for (const li of await card.locator('[data-xp-beats] li').all()) await expect(li).toBeVisible();
      await expect(card.locator('.xp-bar')).toBeHidden();
      await expect(card.locator('[data-xp-full]')).toBeHidden();
    });
  });

  test('plays by itself in view, moves the picture, tells the next step, and leaves the stage alone', async ({
    page,
  }) => {
    const card = await open(page);
    await expect(card).toHaveAttribute('data-xp-playing', 'true');
    await expect(card.getByRole('button', { name: 'Pause' })).toBeVisible();
    const a = await pixels(card);
    const t = await time(card);
    await expect.poll(() => time(card)).toBeGreaterThan(t + 400);
    expect(await pixels(card)).not.toBe(a);
    await expect.poll(() => card.getAttribute('data-xp-beat'), { timeout: 12_000 }).toBe('turn');
    await expect(card.locator('[data-xp-beats] li[aria-current="step"]')).toHaveCount(1);
    await expect(card.locator('[data-xp-beats] li:visible')).toHaveCount(1);
    // the figure is no longer a guest in the topic's stage
    await expect(page.locator('[data-stage] [data-xp-panel]')).toHaveCount(0);
    await expect(page.locator('[data-stage] .stage-states')).toBeVisible();
  });

  test('plays only while at least half of it is in view; a pause by the reader lasts', async ({ page }) => {
    const card = await open(page);
    await expect(card).toHaveAttribute('data-xp-playing', 'true');
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await expect(card).toHaveAttribute('data-xp-playing', 'false');
    await show(page, 'plane-wave');
    await expect(card).toHaveAttribute('data-xp-playing', 'true');
    await card.getByRole('button', { name: 'Pause' }).click();
    await expect(card).toHaveAttribute('data-xp-playing', 'false');
    const t = await time(card);
    await page.waitForTimeout(400);
    expect(await time(card)).toBe(t);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(200);
    await show(page, 'plane-wave');
    await page.waitForTimeout(400);
    await expect(card).toHaveAttribute('data-xp-playing', 'false');
    await card.getByRole('button', { name: 'Play' }).click();
    await expect.poll(() => time(card)).toBeGreaterThan(t + 100);
  });

  test('loops: after the last step the story starts again without a press', async ({ page }) => {
    const card = await open(page);
    await pauseAtStart(card);
    const scrub = card.locator('[data-xp-scrub]');
    const max = Number(await scrub.getAttribute('max'));
    await scrub.fill(String(max - 300));
    await expect(card).toHaveAttribute('data-xp-beat', 'travel');
    await card.getByRole('button', { name: 'Play' }).click();
    await expect.poll(() => card.getAttribute('data-xp-beat')).toBe('sheet');
    await expect(card).toHaveAttribute('data-xp-playing', 'true');
    expect(await time(card)).toBeLessThan(max / 2);
  });

  test('the buttons and the [ and ] keys step to settled pictures; Space plays and pauses', async ({
    page,
  }) => {
    const card = await open(page);
    await pauseAtStart(card);
    await expect(card).toHaveAttribute('data-xp-beat', 'sheet');
    await card.getByRole('button', { name: 'Next step' }).click();
    await expect(card).toHaveAttribute('data-xp-beat', 'turn');
    await page.keyboard.press(']');
    await expect(card).toHaveAttribute('data-xp-beat', 'shorten');
    // the settled values of a beat are its targets, and the step is read out
    const p = await params(card);
    expect(p.kmag).toBeCloseTo(2, 6);
    expect(p.angle).toBeCloseTo(60, 6);
    const shown = (await card
      .locator('[data-xp-beats] li[aria-current="step"] > span')
      .last()
      .textContent())!;
    await expect(card.locator('[data-xp-status]')).toHaveText(shown.trim());
    await page.keyboard.press('[');
    await expect(card).toHaveAttribute('data-xp-beat', 'turn');
    await card.getByRole('button', { name: 'Previous step' }).click();
    await expect(card).toHaveAttribute('data-xp-beat', 'sheet');
    await card.locator('[data-xp-panel="main"]').focus();
    await page.keyboard.press(' ');
    await expect(card).toHaveAttribute('data-xp-playing', 'true');
    await page.keyboard.press(' ');
    await expect(card).toHaveAttribute('data-xp-playing', 'false');
    // the last step's Next goes round to the first
    for (let i = 0; i < 5; i++) await page.keyboard.press(']');
    await expect(card).toHaveAttribute('data-xp-beat', 'sheet');
  });

  test('scrubbing sets the time, by value and with the arrow keys, and the panels follow', async ({
    page,
  }) => {
    const card = await open(page);
    await pauseAtStart(card);
    const scrub = card.locator('[data-xp-scrub]');
    const before = await pixels(card);
    const max = Number(await scrub.getAttribute('max'));
    await scrub.fill(String(max));
    await expect(card).toHaveAttribute('data-xp-beat', 'travel');
    expect((await params(card)).d).toBeCloseTo(3.14, 6);
    expect(await pixels(card)).not.toBe(before);
    await expect(scrub).toHaveAttribute('aria-valuetext', /^Step 5 of 5: /);
    await scrub.focus();
    await page.keyboard.press('Home');
    await expect(card).toHaveAttribute('data-xp-beat', 'sheet');
    await page.keyboard.press('ArrowRight');
    expect(await time(card)).toBeGreaterThan(0);
  });

  test('a term lights its shapes on hover, on focus, and stays lit on click', async ({ page }) => {
    const card = await open(page);
    await pauseAtStart(card);
    const plain = await pixels(card);
    const k = card.locator('button[data-term="k"]');
    await card.locator('[data-xp-eq] [data-term="k"]').hover();
    await expect(card).toHaveAttribute('data-xp-lit', 'k');
    expect(await pixels(card)).not.toBe(plain);
    await page.mouse.move(5, 5);
    await expect(card).toHaveAttribute('data-xp-lit', '');
    expect(await pixels(card)).toBe(plain);
    // Tab from the button before it: focus alone lights the term
    await card.locator('button[data-term="psi"]').focus();
    await page.keyboard.press('Tab');
    await expect(card).not.toHaveAttribute('data-xp-lit', '');
    await k.click();
    await page.mouse.move(5, 5);
    await expect(card).toHaveAttribute('data-xp-lit', 'k');
    await expect(k).toHaveAttribute('aria-pressed', 'true');
    await expect(card.locator('[data-xp-eq] [data-term="k"]')).toHaveClass(/is-lit/);
    await expect(card.locator('[data-xp-status]')).toContainText('wave vector');
    await page.keyboard.press('Escape');
    await expect(k).toHaveAttribute('aria-pressed', 'false');
  });

  test('drag and arrow keys turn the picture, R puts it back, and a click leaves Down to the page', async ({
    page,
  }) => {
    const card = await open(page);
    await pauseAtStart(card);
    const main = card.locator('[data-xp-panel="main"]');
    const plain = await pixels(card);
    const b = (await main.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + 80, b.y + b.height / 2 + 10, { steps: 5 });
    await page.mouse.up();
    expect(await pixels(card)).not.toBe(plain);
    // focused by the mouse: the page keeps Up and Down
    const turn = await card.getAttribute('data-xp-turn');
    const y = await page.evaluate(() => scrollY);
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y);
    expect(await card.getAttribute('data-xp-turn')).toBe(turn);
    await page.keyboard.press('r');
    await expect(card).toHaveAttribute('data-xp-turn', '0.00,0.00');
    // focused by the keyboard: all four arrows turn it and the page stays
    await card.getByRole('button', { name: 'Fill the screen' }).focus();
    await page.keyboard.press('Tab');
    await expect(main).toBeFocused();
    const y2 = await page.evaluate(() => scrollY);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowDown');
    await expect(card).toHaveAttribute('data-xp-turn', '-0.12,-0.12');
    expect(await page.evaluate(() => scrollY)).toBe(y2);
  });

  test('speed, all steps, and full screen', async ({ page }) => {
    const card = await open(page);
    await pauseAtStart(card);
    const speed = card.locator('[data-xp-speed]');
    await speed.click();
    await expect(speed).toHaveAttribute('aria-label', '0.5× speed');
    const all = card.getByRole('button', { name: 'All steps' });
    await all.click();
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(card.locator('[data-xp-beats] li:visible')).toHaveCount(5);
    await all.click();
    await expect(card.locator('[data-xp-beats] li:visible')).toHaveCount(1);
    const isFull = () => page.evaluate(() => document.fullscreenElement?.getAttribute('data-explainer'));
    await card.getByRole('button', { name: 'Fill the screen' }).click();
    await expect.poll(isFull).toBe('plane-wave');
    await expect(card.locator('.xp-bar')).toBeInViewport();
    await page.keyboard.press('f');
    await expect.poll(isFull).toBeUndefined();
  });

  test.describe('layout', () => {
    // the service worker would answer for the player's chunk before the test can hold it back
    test.use({ serviceWorkers: 'block' });
    test('nothing moves: not when the player takes over, not while it plays, not between steps', async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await page.addInitScript(() => {
        (window as never as { shifts: string[] }).shifts = [];
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as (PerformanceEntry & { sources: { node?: Node }[] })[])
            for (const s of e.sources) {
              const el = s.node instanceof Element ? s.node : s.node?.parentElement;
              const xp = el?.closest('.xp');
              // the player bar sticks to the window while the page scrolls: that is not a shift of the layout
              if (xp && !el!.closest('.xp-bar'))
                (window as never as { shifts: string[] }).shifts.push(`${xp.id} ${el!.className}`);
            }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      for (const width of [1440, 1024]) {
        await page.setViewportSize({ width, height: 900 });
        for (const [url, id] of [
          [TRACK, 'stress-cube'],
          [URL, 'plane-wave'],
          ['/handbook/02-quantum-basics/orbitals/', 'hydrogen-orbital'],
        ] as const) {
          // hold the player back until the still has been measured, wherever the figure is on the page
          let release = () => {};
          const held = new Promise<void>((done) => (release = done));
          await page.route(/\/_astro\/mount[^/]*\.js/, async (route) => {
            await held;
            await route.continue();
          });
          await page.goto(url);
          await page.evaluate(() => document.fonts.ready);
          const card = page.locator(`[data-explainer="${id}"]`);
          await expect(card).toHaveAttribute('data-xp-state', 'idle');
          const still = await boxes(card);
          release();
          await show(page, id);
          const seen = () => expect(boxes(card)).resolves.toEqual(still);
          for (let i = 0; i < 5; i++) {
            await seen();
            await page.waitForTimeout(150);
          }
          const n = await card.locator('[data-xp-beats] li').count();
          for (let i = 0; i <= n; i++) {
            await card.locator('[data-xp-next]').click();
            await seen();
          }
          expect(await page.evaluate(() => (window as never as { shifts: string[] }).shifts)).toEqual([]);
          // the equation is not cut off: it wraps between its formulas
          const eq = card.locator('[data-xp-eq]');
          expect(await eq.evaluate((e) => e.scrollWidth - e.clientWidth), `${id} at ${width}`).toBeLessThan(
            2,
          );
          await page.unroute(/\/_astro\/mount[^/]*\.js/);
        }
      }
    });
  });

  test('the live picture starts as the still: same box, same shapes', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(TRACK);
    const card = await show(page, 'list-grid-cube');
    for (const panel of await card.locator('[data-xp-panel]').all()) {
      const [svg, canvas] = [
        await panel.locator('svg').boundingBox(),
        await panel.locator('canvas').boundingBox(),
      ];
      expect(canvas).toEqual(svg);
    }
  });

  test('reduced motion: nothing plays by itself, every step is a cut, Play still works', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const card = await open(page);
    await page.waitForTimeout(700);
    await expect(card).toHaveAttribute('data-xp-playing', 'false');
    expect(await time(card)).toBe(0);
    await card.getByRole('button', { name: 'Next step' }).click();
    expect((await params(card)).angle).toBeCloseTo(60, 6);
    await card.getByRole('button', { name: 'Play' }).click();
    await expect(card).toHaveAttribute('data-xp-playing', 'true');
  });

  test('without WebGL the figure plays all its panels', async ({ page }) => {
    await noWebGL(page);
    const card = await open(page);
    await expect(card).toHaveAttribute('data-xp-playing', 'true');
    await pauseAtStart(card);
    for (const c of await card.locator('[data-xp-panel] canvas').all()) await expect(c).toBeVisible();
    await card.locator('[data-xp-next]').click();
    await expect(card).toHaveAttribute('data-xp-beat', 'turn');
  });

  test('without a 2D canvas the still and every step stay', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(TRACK);
    const card = page.locator('[data-explainer="list-grid-cube"]');
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveAttribute('data-xp-state', 'failed', { timeout: 30_000 });
    await expect(card.locator('[data-xp-panel="main"] svg')).toBeVisible();
    for (const li of await card.locator('[data-xp-beats] li').all()) await expect(li).toBeVisible();
  });

  test('on paper: the stills and every step, no controls', async ({ page }) => {
    const card = await open(page);
    await page.emulateMedia({ media: 'print' });
    await expect(card.locator('[data-xp-panel="main"] svg')).toBeVisible();
    await expect(card.locator('[data-xp-panel="main"] canvas')).toBeHidden();
    await expect(card.locator('[data-xp-beats] li:visible')).toHaveCount(5);
    await expect(card.locator('.xp-bar')).toBeHidden();
  });

  test('axe clean while playing, light and dark, and no CSP violations', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      const card = await open(page);
      await expect(card).toHaveAttribute('data-xp-playing', 'true');
      await page.waitForTimeout(800);
      const r = await new AxeBuilder({ page }).analyze();
      expect(r.violations).toEqual([]);
    }
    expect(errors.filter((e) => /Content Security Policy/i.test(e))).toEqual([]);
  });
});

// Every explainer that is placed on a topic page.
const PLACED: [string, string][] = [
  ['/handbook/02-quantum-basics/the-wavefunction/', 'helix'],
  ['/handbook/02-quantum-basics/the-wavefunction/', 'superposition'],
  ['/handbook/02-quantum-basics/orbitals/', 'hydrogen-orbital'],
  ['/handbook/02-quantum-basics/particle-in-a-box/', 'outer-product'],
  ['/handbook/03-many-electrons/the-exponential-wall/', 'exponential-wall'],
  ['/handbook/05-practical-choices/plane-waves-and-encut/', 'fourier-build'],
  ['/handbook/05-practical-choices/plane-waves-and-encut/', 'encut-sphere'],
  ['/handbook/02-quantum-basics/particle-in-a-box/', 'box-standing'],
  ['/handbook/03-many-electrons/from-wavefunction-to-density/', 'wavefunction-to-density'],
  ['/handbook/05-practical-choices/kpoints-and-the-brillouin-zone/', 'reciprocal-lattice'],
  ['/handbook/05-practical-choices/kpoints-and-the-brillouin-zone/', 'bloch'],
  ['/handbook/05-practical-choices/kpoints-and-the-brillouin-zone/', 'brillouin-build'],
  ['/handbook/05-practical-choices/kpoints-and-the-brillouin-zone/', 'kmesh-fold'],
  ['/handbook/09-analysis/band-structures/', 'bands-surface'],
  ['/handbook/09-analysis/density-of-states/', 'dos-build'],
  ['/handbook/04-kohn-sham/hohenberg-kohn-theorems/', 'hohenberg-kohn'],
  ['/handbook/04-kohn-sham/the-kohn-sham-idea/', 'kohn-sham-idea'],
  ['/handbook/04-kohn-sham/the-kohn-sham-idea/', 'eigenvectors'],
  ['/handbook/04-kohn-sham/the-scf-loop/', 'scf-loop'],
  ['/handbook/05-practical-choices/plane-waves-and-encut/', 'hamiltonian-grid'],
  ['/handbook/02-quantum-basics/spin-and-the-pauli-principle/', 'kronecker'],
  ['/handbook/12-properties/elastic-constants/', 'stress-cube'],
  ['/handbook/12-properties/elastic-constants/', 'mohr'],
  ['/handbook/12-properties/elastic-constants/', 'elastic-tensor'],
  ['/handbook/05-practical-choices/smearing/', 'smearing-levels'],
  ['/handbook/05-practical-choices/pseudopotentials-and-paw/', 'pseudo-smooth'],
  ['/handbook/09-analysis/charge-density/', 'fft-grid'],
  ['/handbook/05-practical-choices/spin-polarized-calculations/', 'spin-density'],
  ['/handbook/05-practical-choices/relaxation/', 'forces-relax'],
  ['/handbook/12-properties/phonons/', 'phonon-mode'],
];

const PAGES = [...new Set(PLACED.map(([u]) => u))];

test.describe('placed explainers', () => {
  for (const url of PAGES)
    test(`${url}: every figure starts, plays, steps, and is axe clean`, async ({ page }) => {
      test.setTimeout(90_000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(url);
      const ids = PLACED.filter(([u]) => u === url).map(([, id]) => id);
      const r = await new AxeBuilder({ page }).analyze();
      expect(r.violations).toEqual([]);
      for (const id of ids) {
        const card = await show(page, id);
        expect(await card.locator('[data-xp-eq] math').count()).toBeGreaterThan(0);
        await expect(card).toHaveAttribute('data-xp-playing', 'true');
        const t = await time(card);
        await expect.poll(() => time(card)).toBeGreaterThan(t);
        await card.locator('[data-xp-toggle]').click();
        await expect(card).toHaveAttribute('data-xp-playing', 'false');
        await card.locator('[data-xp-scrub]').fill('0');
        const n = await card.locator('[data-xp-beats] li').count();
        for (let i = 1; i < n; i++) {
          const from = await card.getAttribute('data-xp-beat');
          await page.keyboard.press(']');
          await expect(card).not.toHaveAttribute('data-xp-beat', from!);
        }
      }
      expect(errors).toEqual([]);
    });

  for (const url of PAGES)
    test(`${url}: every figure steps without WebGL, with reduced motion`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await noWebGL(page);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(url);
      for (const [, id] of PLACED.filter(([u]) => u === url)) {
        const card = await show(page, id);
        await expect(card).toHaveAttribute('data-xp-playing', 'false');
        const first = await card.getAttribute('data-xp-beat');
        await card.locator('[data-xp-next]').click();
        await expect(card).not.toHaveAttribute('data-xp-beat', first!);
      }
      expect(errors).toEqual([]);
    });
});

const TRACK_IDS = ['list-grid-cube', 'outer-product', 'kronecker', 'eigenvectors', 'stress-cube', 'mohr'];

test.describe('Learn track "The shapes of the math" (M17.8)', () => {
  test('six stations in order, linked from Learn, each linking its topics, axe clean', async ({ page }) => {
    await page.goto('/learn/');
    await page.locator(`a[href="${TRACK}"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`${TRACK}$`));
    await expect(page.locator('h1')).toHaveText('The shapes of the math');
    const ids = await page
      .locator('[data-explainer]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-explainer')));
    expect(ids).toEqual(TRACK_IDS);
    await expect(page.locator('.track-topics a[href^="/handbook/"]')).toHaveCount(7);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations).toEqual([]);
  });

  test('every figure plays in its own place, only while in view, and every station topic links back', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(TRACK);
    let before: Locator | undefined;
    for (const id of TRACK_IDS) {
      const card = await show(page, id);
      await expect(card).toHaveAttribute('data-xp-playing', 'true');
      if (before) await expect(before).toHaveAttribute('data-xp-playing', 'false');
      before = card;
    }
    expect(errors).toEqual([]);
    const topics = await page
      .locator('.track-topics a')
      .evaluateAll((els) => els.map((e) => e.getAttribute('href')!));
    for (const href of new Set(topics)) {
      await page.goto(href);
      await expect(page.locator(`a[href="${TRACK}"]`).first()).toBeAttached();
    }
  });
});
