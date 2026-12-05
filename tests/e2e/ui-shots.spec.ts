// Screenshots for review (no assertions): a Workflow step, a handbook topic and the previous and next buttons, at the
// width of the owner's screenshot. Saved to test-results/stage-shots with a ui- prefix; CI uploads them and prints
// them in a folded log group so a pull request can show them before and after a layout change.
import { test } from '@playwright/test';

const SHOTS = 'test-results/stage-shots';
const W = { width: 1650, height: 900 };

test.describe('ui shots', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only (D-105)');
  test.use({ reducedMotion: 'reduce' });

  test('workflow step, handbook topic, previous and next', async ({ page }) => {
    await page.setViewportSize(W);
    await page.goto('/workflow/prepare-inputs/');
    await page.screenshot({ path: `${SHOTS}/ui-workflow-1-top.png` });
    await page.locator('h2', { hasText: 'Five ways to run VASPkit' }).first().scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -260));
    await page.screenshot({ path: `${SHOTS}/ui-workflow-2-body.png` });
    const wfNav = page.locator('nav.prev-next').first();
    await wfNav.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/ui-workflow-3-prevnext.png` });

    await page.goto('/handbook/06-vasp-files/incar/');
    await page.screenshot({ path: `${SHOTS}/ui-handbook-1-top.png` });
    await page.locator('nav.prev-next').first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/ui-handbook-2-prevnext.png` });
  });
});

// The main column at the owner's width: page intros and section text run to the same right edge as the cards, and an
// explainer on the Learn track sets its picture beside its equation. Also the explainer playing in its own view.
test.describe('ui shots: page width and the track explainer', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only (D-105)');
  const PAGES: [string, string][] = [
    ['tools', '/tools/'],
    ['learn', '/learn/'],
    ['handbook-index', '/handbook/'],
    ['workflow-index', '/workflow/'],
    ['practice', '/practice/'],
    ['track', '/learn/shapes-of-the-math/'],
  ];

  test('main column pages at 1500 and 1024 wide', async ({ page }) => {
    for (const width of [1500, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [name, url] of PAGES) {
        await page.goto(url);
        await page.screenshot({ path: `${SHOTS}/ui-width-${width}-${name}.png` });
      }
    }
  });

  test('track explainer opens, plays and shows its view', async ({ page }) => {
    const logs: string[] = [];
    page.on(
      'console',
      (m) => ['error', 'warning'].includes(m.type()) && logs.push(`${m.type()}: ${m.text()}`),
    );
    page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
    await page.setViewportSize({ width: 1500, height: 900 });
    await page.goto('/learn/shapes-of-the-math/');
    const card = page.locator('[data-explainer="list-grid-cube"]');
    await card.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -80));
    await page.screenshot({ path: `${SHOTS}/ui-track-1-card.png` });
    await card.locator('[data-xp-play]').click();
    await page.locator('[data-xp-state="live"]').waitFor({ timeout: 30_000 });
    await page.waitForTimeout(1500);
    await card.screenshot({ path: `${SHOTS}/ui-track-2-opened.png` });
    await page.waitForTimeout(4000);
    await card.screenshot({ path: `${SHOTS}/ui-track-3-later.png` });
    const view = await card.locator('.xp-own-view').evaluate((e) => {
      const r = e.getBoundingClientRect();
      const c = e.querySelector('canvas');
      return {
        w: r.width,
        h: r.height,
        hidden: (e as HTMLElement).hidden,
        canvas: c ? [c.width, c.height] : null,
      };
    });
    console.log('track view', JSON.stringify(view), 'beat', await card.getAttribute('data-xp-beat'));
    console.log('track logs', JSON.stringify(logs));
  });
});
