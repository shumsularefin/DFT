// D-126: text inside a card runs to the card's own margin, the bars and rails never draw one over another, the
// previous and next buttons stand out from the text, and a Workflow step has the handbook's stage beside its text.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const WIDE = { width: 1650, height: 900 };

/** Every handbook topic and Workflow step whose text has a Markdown table, as its URL. */
function pagesWithTables(): string[] {
  const urls: string[] = [];
  const walk = (dir: string, base: string, prefix: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, e.name);
      if (e.isDirectory()) walk(full, base, prefix);
      else if (e.name.endsWith('.mdx') && /^\|/m.test(readFileSync(full, 'utf8')))
        urls.push(`${prefix}${relative(base, full).replace(/\.mdx$/, '')}/`);
    }
  };
  for (const [dir, prefix] of [
    ['src/content/handbook', '/handbook/'],
    ['src/content/workflow', '/workflow/'],
  ] as const)
    walk(dir, dir, prefix);
  return urls.sort();
}
const PAGES = [
  '/workflow/prepare-inputs/',
  '/workflow/phonons/',
  '/handbook/06-vasp-files/incar/',
  '/handbook/12-properties/phonons/',
];

/** Paragraphs and lists that sit straight in a card, with how far each stops short of the card's content box. */
async function shortfalls(page: Page) {
  return page.evaluate(() => {
    const out: { text: string; short: number }[] = [];
    for (const card of document.querySelectorAll<HTMLElement>('main .card')) {
      const cs = getComputedStyle(card);
      const inner = card.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      for (const el of card.querySelectorAll<HTMLElement>(':scope > p, :scope > ul, :scope > ol')) {
        if (el.offsetParent === null) continue;
        out.push({
          text: (el.textContent ?? '').trim().slice(0, 40),
          short: inner - el.getBoundingClientRect().width,
        });
      }
    }
    return out;
  });
}

/** Words in table cells (outside code) that the browser split over two lines, and tables wider than their card. */
async function brokenCells(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const table of document.querySelectorAll<HTMLElement>('main .prose table')) {
      if (table.offsetParent === null) continue;
      const card = table.closest<HTMLElement>('.card');
      if (card && table.getBoundingClientRect().right > card.getBoundingClientRect().right + 1)
        out.push(`table wider than its card: ${(table.textContent ?? '').trim().slice(0, 30)}`);
      const walker = document.createTreeWalker(table, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (n.parentElement?.closest('code')) continue;
        const text = n.textContent ?? '';
        for (const m of text.matchAll(/[^\s\-\u2013/]+/g)) {
          const range = document.createRange();
          range.setStart(n, m.index);
          range.setEnd(n, m.index + m[0].length);
          const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
          if (tops.size > 1) out.push(m[0]);
        }
      }
    }
    return out;
  });
}

test.describe('text width and rails', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only (D-105)');

  for (const url of pagesWithTables())
    test(`${url}: table cells keep each word on one line`, async ({ page }) => {
      await page.setViewportSize(WIDE);
      await page.goto(url);
      await expect(page.locator('main .prose')).toBeVisible();
      const broken = await brokenCells(page);
      expect(broken, broken.slice(0, 8).join(', ')).toEqual([]);
    });

  test('a table of formulas that scrolls inside its card passes axe', async ({ page }) => {
    await page.setViewportSize(WIDE);
    await page.goto('/handbook/05-practical-choices/smearing/');
    const results = await new AxeBuilder({ page }).include('main .prose table').analyze();
    expect(results.violations).toEqual([]);
  });

  for (const url of PAGES)
    test(`${url}: paragraphs and lists fill their card`, async ({ page }) => {
      await page.setViewportSize(WIDE);
      await page.goto(url);
      const rows = await shortfalls(page);
      expect(rows.length).toBeGreaterThan(3);
      const short = rows.filter((r) => r.short > 2);
      expect(short, JSON.stringify(short.slice(0, 5))).toEqual([]);
    });

  for (const url of PAGES)
    test(`${url}: the reading bar, the open list and the text do not overlap`, async ({ page }) => {
      await page.setViewportSize(WIDE);
      await page.goto(url);
      await page.locator('[data-rail-toggle]').click();
      await expect(page.locator('.hb-rail')).toBeVisible();
      const overlaps = await page.evaluate(() => {
        const hit = (a: DOMRect, b: DOMRect) =>
          a.left < b.right - 0.5 &&
          b.left < a.right - 0.5 &&
          a.top < b.bottom - 0.5 &&
          b.top < a.bottom - 0.5;
        const found: string[] = [];
        const check = (els: HTMLElement[]) =>
          els.forEach((a, i) =>
            els.slice(i + 1).forEach((b) => {
              if (hit(a.getBoundingClientRect(), b.getBoundingClientRect()))
                found.push(
                  `${a.className || a.textContent?.trim()} / ${b.className || b.textContent?.trim()}`,
                );
            }),
          );
        const all = (sel: string) =>
          [...document.querySelectorAll<HTMLElement>(sel)].filter((e) => e.checkVisibility());
        check(all('.hb-bar, .hb-rail, .topic-text, .stage-col'));
        check(all('.hb-toggle, .hb-bar li'));
        check(all('.hb-rail a, .hb-rail summary'));
        return found;
      });
      expect(overlaps).toEqual([]);
      expect(await page.locator('.hb-bar li').count()).toBeGreaterThan(3);
    });

  test('previous and next are filled buttons: next in the accent colour, set off from the text', async ({
    page,
  }) => {
    await page.setViewportSize(WIDE);
    for (const url of ['/handbook/06-vasp-files/incar/', '/workflow/relaxation/']) {
      await page.goto(url);
      const nav = page.locator('nav.prev-next');
      const look = await nav.evaluate((n) => {
        const next = n.querySelector<HTMLElement>('a[rel="next"]')!;
        const prev = n.querySelector<HTMLElement>('a[rel="prev"]')!;
        const probe = document.createElement('span');
        probe.style.color = 'var(--accent)';
        document.body.append(probe);
        const accent = getComputedStyle(probe).color;
        probe.remove();
        return {
          next: getComputedStyle(next).backgroundColor,
          prev: getComputedStyle(prev).backgroundColor,
          page: getComputedStyle(document.body).backgroundColor,
          accent,
          rule: getComputedStyle(n).borderTopStyle,
        };
      });
      expect(look.next).toBe(look.accent);
      expect(look.prev).not.toBe(look.page);
      expect(look.prev).not.toBe('rgba(0, 0, 0, 0)');
      expect(look.rule).toBe('solid');
    }
  });
});

test.describe('workflow stage', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only (D-105)');

  for (const url of ['/workflow/', '/workflow/relaxation/', '/workflow/band-structure/'])
    test(`${url}: the 3D stage sits beside the text`, async ({ page }) => {
      await page.setViewportSize(WIDE);
      await page.goto(url);
      const stage = page.locator('[data-stage]');
      await expect(stage).toHaveCount(1);
      await expect(stage).toBeVisible();
      const text = (await page.locator('.topic-text').boundingBox())!;
      const box = (await stage.boundingBox())!;
      expect(box.x).toBeGreaterThan(text.x + text.width - 1);
      await expect(stage.locator('.stage-state').first()).toBeVisible();
    });
});

// D-181: in the main column, page intros, section text and lists run to the same right edge as the cards beside
// them, and an explainer on the Learn track sets its picture beside its equation instead of in a narrow column.
test.describe('main column text fills the row (D-181)', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only (D-105)');

  /** How far each element stops short of the right edge of the reference element. */
  async function gaps(page: Page, ref: string, sels: string[]) {
    return page.evaluate(
      ([r, ss]) => {
        const right = document.querySelector(r as string)!.getBoundingClientRect().right;
        return (ss as string[]).map((s) => {
          const el = document.querySelector(s);
          return { s, gap: el ? right - el.getBoundingClientRect().right : null };
        });
      },
      [ref, sels] as const,
    );
  }

  for (const width of [1500, 1024])
    test(`Tools at ${width}: intro and section text reach the edge of the card grid`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/tools/');
      for (const g of await gaps(page, '.tool-cards', ['.tool-index-head p', '.tool-stage-text']))
        expect(Math.abs(g.gap ?? Infinity), g.s).toBeLessThan(2);
      // no card pokes past the main column
      const over = await page.evaluate(() => {
        const main = document.querySelector('main .container')!;
        const edge = main.getBoundingClientRect().right - parseFloat(getComputedStyle(main).paddingRight);
        return [...document.querySelectorAll('.tool-cards .feature')].filter(
          (c) => c.getBoundingClientRect().right > edge + 1,
        ).length;
      });
      expect(over).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });

  test('Learn track: text and explainer fill the column, picture beside the equation', async ({ page }) => {
    await page.setViewportSize({ width: 1500, height: 900 });
    await page.goto('/learn/shapes-of-the-math/');
    for (const g of await gaps(page, '.track-toc', [
      '.track-page .page-h p:last-of-type',
      '.track-station > p',
      '.track-station .xp',
    ]))
      expect(Math.abs(g.gap ?? Infinity), g.s).toBeLessThan(2);
    // the linked panels sit beside the main one, and the figure plays in that very place
    const card = page.locator('[data-explainer="list-grid-cube"]');
    const main = (await card.locator('.xp-main').boundingBox())!;
    const side = (await card.locator('.xp-sides').boundingBox())!;
    expect(side.x).toBeGreaterThan(main.x + main.width);
    expect(Math.abs(side.y - main.y)).toBeLessThan(2);
    const view = card.locator('[data-xp-panel="main"]');
    await view.scrollIntoViewIfNeeded();
    await expect(card).toHaveAttribute('data-xp-state', 'live', { timeout: 30_000 });
    const [box, canvas] = [(await view.boundingBox())!, (await view.locator('canvas').boundingBox())!];
    expect(canvas).toEqual(box);
  });
});

// M18 (D-182): one reading column of a comfortable measure with its picture beside it. The list of topics stays shut
// until it is asked for, on all but very wide windows, and the choice is remembered.
test.describe('reading layout', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only (D-105)');
  const TOPIC = '/handbook/12-properties/elastic-constants/';

  /** Characters of running text that fit on one line of the first section. */
  const measure = (page: Page) =>
    page.evaluate(() => {
      const p = [...document.querySelectorAll<HTMLElement>('.topic-section > p')].find(
        (e) => e.getBoundingClientRect().height > 60,
      )!;
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.font = getComputedStyle(p).font;
      const text = p.textContent!.trim();
      return p.clientWidth / (ctx.measureText(text).width / text.length);
    });

  for (const [width, lo, hi] of [
    [1440, 60, 85],
    [1650, 60, 90],
    [1920, 60, 90],
    [2560, 60, 90],
  ] as const)
    test(`${width} px: a readable line, and a picture of at least 400 px beside it`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(TOPIC);
      const n = await measure(page);
      expect(n).toBeGreaterThan(lo);
      expect(n).toBeLessThan(hi);
      const text = (await page.locator('.topic-text').boundingBox())!;
      const stage = (await page.locator('[data-stage]').boundingBox())!;
      expect(stage.x).toBeGreaterThan(text.x + text.width - 1);
      expect(stage.width).toBeGreaterThan(400);
    });

  test('the list of topics is shut below 1680 px, opens from the keyboard, and is remembered', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(TOPIC);
    const rail = page.locator('.hb-rail');
    const button = page.getByRole('button', { name: 'Modules', exact: true });
    await expect(rail).toBeHidden();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(rail).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(rail.locator('[aria-current="page"]')).toBeInViewport();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.goto('/workflow/relaxation/');
    await expect(rail).toBeVisible();
    await page.getByRole('button', { name: 'All steps' }).click();
    await expect(rail).toBeHidden();
    await page.reload();
    await expect(rail).toBeHidden();
  });

  test('a very wide window shows the list from the start', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1000 });
    await page.goto(TOPIC);
    await expect(page.locator('.hb-rail')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Modules', exact: true })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  test('without JavaScript the list is simply there', async ({ browser }) => {
    const ctx = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 1440, height: 900 },
    });
    const page = await ctx.newPage();
    await page.goto(TOPIC);
    await expect(page.locator('.hb-rail')).toBeVisible();
    await expect(page.locator('.hb-toggle')).toBeHidden();
    await ctx.close();
  });

  test('"On this page" stays in view, marks the section being read, and its links land below the bars', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto(TOPIC);
    const toc = page.getByRole('navigation', { name: 'On this page' });
    await toc.getByRole('link', { name: 'Common mistakes' }).click();
    await expect(toc.locator('[aria-current="location"]')).toHaveText('Common mistakes');
    await expect(toc.locator('[aria-current="location"]')).toBeInViewport();
    const bar = (await page.locator('.hb-bar').boundingBox())!;
    const head = page.locator('#mistakes h2');
    await expect.poll(async () => (await head.boundingBox())!.y).toBeLessThan(400);
    expect((await head.boundingBox())!.y).toBeGreaterThan(bar.y + bar.height);
  });

  for (const url of [
    '/learn/',
    '/learn/shapes-of-the-math/',
    '/handbook/',
    TOPIC,
    '/workflow/',
    '/practice/',
    '/progress/',
  ])
    test(`${url}: nothing runs out of the window at 1024 px`, async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 768 });
      await page.goto(url);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
});
