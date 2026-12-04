import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// BUILDER_LEVEL: most Builder controls are Intermediate or Pro (D-141); run these specs at Pro unless a test sets a level.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('dft:level'))
      localStorage.setItem('dft:level', JSON.stringify({ v: 1, data: 'pro' }));
  });
});

// D-129: tools for designing a material in the Material Builder: bonds on or off, equal arrows, lattice planes,
// doping, strain and rattle (src/components/studio/design.ts, unit-tested in design.test.ts).
const CUBE = `Cubic perovskite (illustrative geometry)
1.0
4.0 0.0 0.0
0.0 4.0 0.0
0.0 0.0 4.0
La Mn O
1 1 3
Direct
0.0 0.0 0.0
0.5 0.5 0.5
0.5 0.0 0.5
0.0 0.5 0.5
0.5 0.5 0.0
`;

type S = { lattice: number[][]; atoms: { el: string; frac: number[] }[] };
const structure = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as { VESTA: { getStructure(): S } }).VESTA.getStructure());

test('bonds toggle, lattice planes, doping, strain and rattle (D-129)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/builder/');
  await page.locator('html[data-studio-ready="true"]').waitFor({ timeout: 30_000 });
  await page.evaluate((t) => {
    const dt = new DataTransfer();
    dt.items.add(new File([t], 'LaMnO3.vasp'));
    const vp = document.getElementById('viewport-wrap')!;
    for (const type of ['dragenter', 'dragover', 'drop'])
      vp.dispatchEvent(new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, CUBE);
  await expect(page.locator('#hud-title')).toHaveText(/\(5 atoms\)/);

  await expect(page.locator('#chk-bonds')).toBeChecked();
  await page.locator('#chk-bonds').uncheck();
  await expect(page.locator('#chk-vec-by-moment')).not.toBeChecked();

  await page.locator('[data-left-tab="objects"]').click();
  await page.locator('#plane-h').fill('1');
  await page.locator('#plane-k').fill('1');
  await page.locator('#plane-l').fill('0');
  await page.locator('#btn-plane-show').click();
  // cubic a = 4: d(110) = 4 / sqrt(2) (design.test.ts)
  await expect(page.locator('#plane-info')).toContainText('d = 2.8284 Å');

  await page.locator('[data-right-tab="atoms"]').click();
  await page.locator('#dope-from').fill('la');
  await page.locator('#dope-to').fill('sr');
  await page.locator('#btn-dope').click();
  await expect(page.locator('#design-status')).toContainText('Replaced 1 of 1 La sites by Sr');
  expect((await structure(page)).atoms.map((a) => a.el)).toContain('Sr');

  await page.locator('#strain-c').fill('2');
  await page.locator('#btn-strain').click();
  const s = await structure(page);
  expect(s.lattice[2]![2]).toBeCloseTo(4.08, 10);
  expect(s.lattice[0]![0]).toBeCloseTo(4, 10);

  const before = s.atoms.map((a) => a.frac);
  await page.locator('#btn-rattle').click();
  await expect(page.locator('#design-status')).toContainText('Moved every atom by up to 0.05');
  const after = (await structure(page)).atoms.map((a) => a.frac);
  expect(after).not.toEqual(before);

  // a bad request explains itself
  await page.locator('#dope-from').fill('Ba');
  await page.locator('#btn-dope').click();
  await expect(page.locator('#design-status')).toContainText('No Ba site');

  const axe = await new AxeBuilder({ page }).include('#design-card').analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  expect(errors).toEqual([]);
});
