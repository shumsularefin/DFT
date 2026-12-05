// Animated explainers (M17.3, D-177): the card is readable before JavaScript (equation, still, steps); Play borrows the
// page's live stage, runs the beats on one clock, lights a term's shapes, steps and scrubs from the keyboard, honours
// reduced motion, falls back to plots and text without WebGL, and hands the stage back on Close. Axe and CSP stay clean.
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const URL = '/handbook/02-quantum-basics/particles-and-waves/';

async function play(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(URL);
  const card = page.locator('[data-explainer="plane-wave"]');
  await expect(card).toBeVisible();
  await card.locator('[data-xp-play]').scrollIntoViewIfNeeded();
  await card.locator('[data-xp-play]').click();
  await expect(card).toHaveAttribute('data-xp-state', 'live', { timeout: 30_000 });
  return card;
}

/** Opening plays at once (D-181); pause and go back to the start so a test steps from a known beat. */
async function pauseAtStart(page: Page) {
  const toggle = page.locator('[data-xp-toggle]').first();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await page.locator('[data-xp-scrub]').first().fill('0');
}

test.describe('animated explainer', () => {
  test('server-rendered card: equation terms, a still with its plot, the steps', async ({ page }) => {
    await page.goto(URL);
    const card = page.locator('[data-explainer="plane-wave"]');
    await expect(card.locator('[data-xp-eq] math')).toHaveCount(1);
    for (const t of ['psi', 'k', 'r', 'omega', 'lambda'])
      await expect(card.locator(`[data-xp-eq] [data-term="${t}"]`)).toHaveCount(1);
    await expect(card.locator('[data-xp-poster] svg')).toHaveCount(2);
    await expect(card.locator('[data-xp-beats] li')).toHaveCount(5);
  });

  test('Play borrows the stage, runs the beats, and Close hands it back', async ({ page }) => {
    const card = await play(page);
    const stage = page.locator('[data-stage]');
    await expect(stage).toHaveClass(/is-explaining/);
    await expect(stage.locator('[data-stage-view] canvas')).toHaveCount(1);
    await expect(stage.locator('[data-xp-caption]')).toContainText('plane wave');
    await expect(stage.locator('.xp-plotbox svg')).toHaveCount(1);
    // opening plays at once: time moves and a later beat arrives, with no second Play to press
    await expect(stage.locator('[data-xp-toggle]')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => card.getAttribute('data-xp-beat'), { timeout: 8_000 }).toBe('turn');
    await stage.locator('[data-xp-toggle]').click();
    await expect(stage.locator('[data-xp-toggle]')).toHaveAttribute('aria-pressed', 'false');
    // close: the stage gets its states back
    await stage.locator('[data-xp-exit]').click();
    await expect(stage).not.toHaveClass(/is-explaining/);
    await expect(stage.locator('[data-xp-caption]')).toHaveCount(0);
    await expect(stage.locator('.stage-states')).toBeVisible();
    await expect(card.locator('[data-xp-play]')).toBeFocused();
  });

  test('keys step through the beats; a term lights its shapes; Escape closes', async ({ page }) => {
    const card = await play(page);
    const stage = page.locator('[data-stage]');
    await pauseAtStart(page);
    await expect(card).toHaveAttribute('data-xp-beat', 'sheet');
    await stage.locator('[data-xp-toggle]').focus();
    await page.keyboard.press(']');
    await expect(card).toHaveAttribute('data-xp-beat', 'turn');
    await page.keyboard.press(']');
    await expect(card).toHaveAttribute('data-xp-beat', 'shorten');
    // the settled values of a beat are its targets
    const params = JSON.parse((await card.getAttribute('data-xp-params'))!);
    expect(params.kmag).toBeCloseTo(2, 6);
    expect(params.angle).toBeCloseTo(60, 6);
    await page.keyboard.press('[');
    await expect(card).toHaveAttribute('data-xp-beat', 'turn');
    // the k term button pins k: the plot and the equation light it
    await card.locator('button[data-term="k"]').click();
    await expect(card).toHaveAttribute('data-xp-lit', 'k');
    await expect(card.locator('button[data-term="k"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(stage.locator('[data-xp-caption]')).toContainText('wave vector');
    await stage.locator('[data-xp-toggle]').focus();
    await page.keyboard.press('Escape');
    await expect(card).toHaveAttribute('data-xp-state', 'closed');
  });

  test('scrubbing sets the time and the plot follows', async ({ page }) => {
    const card = await play(page);
    const scrub = page.locator('[data-xp-scrub]');
    const max = Number(await scrub.getAttribute('max'));
    await scrub.fill(String(max));
    await expect(card).toHaveAttribute('data-xp-beat', 'travel');
    const params = JSON.parse((await card.getAttribute('data-xp-params'))!);
    expect(params.d).toBeCloseTo(3.14, 6);
  });

  test('reduced motion: nothing plays by itself, and every beat is a cut', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const card = await play(page);
    const stage = page.locator('[data-stage]');
    await expect(stage.locator('[data-xp-toggle]')).toHaveAttribute('aria-pressed', 'false');
    await stage.locator('[data-xp-next]').click();
    const params = JSON.parse((await card.getAttribute('data-xp-params'))!);
    expect(params.angle).toBeCloseTo(60, 6);
  });

  test('without WebGL the card still plays its plots and narration', async ({ page }) => {
    await page.addInitScript(() => {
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
    const card = await play(page);
    await pauseAtStart(page);
    // the live plot, wherever the player put it (the still in the card is hidden while it plays)
    await expect(page.locator('[data-xp-live="plane-wave"] .xp-plotbox svg').first()).toBeVisible();
    await page.locator('[data-xp-next]').click();
    await expect(card).toHaveAttribute('data-xp-beat', 'turn');
  });

  test('axe clean while playing, and no CSP violations', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await play(page);
    await expect(page.locator('[data-xp-toggle]')).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(800);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations).toEqual([]);
    expect(errors.filter((e) => /Content Security Policy/i.test(e))).toEqual([]);
  });
});

// Batch 1 (M17.4): every placed explainer renders its card on its page, goes live on Play and closes cleanly.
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

test.describe('placed explainers', () => {
  for (const [url, id] of PLACED)
    test(`${id} plays and closes`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(url);
      const card = page.locator(`[data-explainer="${id}"]`);
      await expect(card.locator('[data-xp-eq] math')).toHaveCount(1);
      await expect(card.locator('[data-xp-beats] li').first()).toBeVisible();
      await card.locator('[data-xp-play]').scrollIntoViewIfNeeded();
      await card.locator('[data-xp-play]').click();
      await expect(card).toHaveAttribute('data-xp-state', 'live', { timeout: 30_000 });
      await page.locator('[data-xp-toggle]').first().focus();
      const first = await card.getAttribute('data-xp-beat');
      await page.keyboard.press(']');
      await expect.poll(() => card.getAttribute('data-xp-beat')).not.toBe(first);
      await page.keyboard.press('Escape');
      await expect(card).toHaveAttribute('data-xp-state', 'closed');
      expect(errors).toEqual([]);
    });
});

// M17.8 audit: every page with an explainer is axe clean before Play, and every placed explainer still steps through its
// beats without WebGL and under reduced motion (plots, equation and narration carry the story).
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

const TRACK = '/learn/shapes-of-the-math/';
const TRACK_IDS = ['list-grid-cube', 'outer-product', 'kronecker', 'eigenvectors', 'stress-cube', 'mohr'];

test.describe('explainer audit (M17.8)', () => {
  for (const url of [...new Set(PLACED.map(([u]) => u)), TRACK])
    test(`axe clean: ${url}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(url);
      await expect(page.locator('[data-explainer]').first()).toBeVisible();
      const r = await new AxeBuilder({ page }).analyze();
      expect(r.violations).toEqual([]);
    });

  for (const [url, id] of PLACED)
    test(`${id} steps without WebGL, with reduced motion`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await noWebGL(page);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(url);
      const card = page.locator(`[data-explainer="${id}"]`);
      await card.locator('[data-xp-play]').scrollIntoViewIfNeeded();
      await card.locator('[data-xp-play]').click();
      await expect(card).toHaveAttribute('data-xp-state', 'live', { timeout: 30_000 });
      const first = await card.getAttribute('data-xp-beat');
      await page.locator('[data-xp-next]').first().click();
      await expect.poll(() => card.getAttribute('data-xp-beat')).not.toBe(first);
      expect(errors).toEqual([]);
    });
});

test.describe('Learn track "The shapes of the math" (M17.8)', () => {
  test('six stations in order, linked from Learn, each linking its topics', async ({ page }) => {
    await page.goto('/learn/');
    await page.locator(`a[href="${TRACK}"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`${TRACK}$`));
    await expect(page.locator('h1')).toHaveText('The shapes of the math');
    const ids = await page
      .locator('[data-explainer]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-explainer')));
    expect(ids).toEqual(TRACK_IDS);
    await expect(page.locator('.track-topics a[href^="/handbook/"]')).toHaveCount(7);
  });

  test('a card plays in its own view, one at a time, and every station topic links back', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(TRACK);
    const a = page.locator('[data-explainer="list-grid-cube"]');
    await a.locator('[data-xp-play]').click();
    await expect(a).toHaveAttribute('data-xp-state', 'live', { timeout: 30_000 });
    await expect(a.locator('.xp-own-view')).toHaveCount(1);
    const b = page.locator('[data-explainer="mohr"]');
    await b.locator('[data-xp-play]').scrollIntoViewIfNeeded();
    await b.locator('[data-xp-play]').click();
    await expect(b).toHaveAttribute('data-xp-state', 'live', { timeout: 30_000 });
    await expect(a).not.toHaveAttribute('data-xp-state', 'live');
    await expect(page.locator('canvas')).toHaveCount(1);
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
