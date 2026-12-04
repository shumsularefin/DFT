import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// BUILDER_LEVEL: most Builder controls are Intermediate or Pro (D-141); run these specs at Pro unless a test sets a level.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('dft:level'))
      localStorage.setItem('dft:level', JSON.stringify({ v: 1, data: 'pro' }));
  });
});

// M15.3: keyboard path and axe for the Material Builder. Crystal mode (/builder/) is the Studio workspace,
// hosted natively in the page (D-105); molecule mode (/builder/molecule/) is the same workspace with the
// Molecule tab, and Crystal | Molecule switches between them in place (D-107).
// Each test also checks there is no sideways scroll.
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function openCrystal(page: Page) {
  await page.goto('/builder/');
  await page.locator('html[data-studio-ready="true"]').waitFor({ timeout: 30_000 });
}
const atomCount = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { VESTA: { getStructure(): { atoms: unknown[] } } }).VESTA.getStructure().atoms
        .length,
  );

test.describe('material builder: crystal mode', () => {
  test('keyboard: supercell, undo and redo shortcuts, structure checks; no overflow; axe clean', async ({
    page,
  }) => {
    test.setTimeout(90_000); // the workspace boots three.js and the editor
    await openCrystal(page);
    // Native, not framed: the workspace is part of the page.
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect.poll(() => atomCount(page)).toBe(8);

    // On narrow workspaces the workbench is a drawer that starts closed; open it from the toolbar with the keyboard.
    if (!(await page.locator('#right-workbench').isVisible())) {
      await page.locator('#btn-toggle-right').focus();
      await page.keyboard.press('Enter');
    }
    await page.locator('#sc-na').fill('2');
    await page.locator('#sc-nb').fill('2');
    await page.locator('#sc-nc').fill('2');
    await page.locator('#btn-apply-supercell').focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => atomCount(page)).toBe(64);

    // Focus stays on the Apply button (outside a text field), where the workspace shortcuts apply.
    await page.keyboard.press('Control+z');
    await expect.poll(() => atomCount(page)).toBe(8);
    await page.keyboard.press('Control+Shift+z');
    await expect.poll(() => atomCount(page)).toBe(64);

    // The site's B001 to B012 checks run on every change and show in the toolbar badge and the Checks tab.
    await expect(page.locator('#site-checks-count')).toHaveText('0');
    await page.locator('#btn-site-checks').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#checks-summary')).toContainText(/all clear|^0 error/);

    expect(await overflow(page)).toBeLessThanOrEqual(0);
    // The whole page, shell and workspace; every step and tab is axe tested in builder-studio.spec.ts.
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });

  test('the handbook templates are in the structure menu', async ({ page }) => {
    await openCrystal(page);
    await page.locator('#sample-select').selectOption('site:perovskite');
    await expect.poll(() => atomCount(page)).toBe(5);
  });

  test('one atom deletes on its own, and Ctrl+Z, Ctrl+Y work while a checkbox has focus', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    if (!(await page.locator('#left-sidebar').isVisible())) await page.locator('#btn-toggle-left').click();
    await page.locator('[data-right-tab="atoms"]').click();
    // P1 (symmetry removed): edits act on the picked atom alone.
    await page.locator('#btn-sym-p1').click();
    await expect(page.locator('#btn-sym-p1')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#atoms-table-body > div').first().click();
    await expect(page.locator('#sel-hud-info')).toContainText('#1');

    // A display checkbox has focus (it used to swallow every workspace shortcut).
    await page.locator('#chk-labels').focus();
    await page.keyboard.press('Delete');
    await expect.poll(() => atomCount(page)).toBe(7);
    await expect(page.locator('#toast')).toContainText('Deleted atom');
    await page.keyboard.press('Control+z');
    await expect.poll(() => atomCount(page)).toBe(8);
    await page.keyboard.press('Control+y');
    await expect.poll(() => atomCount(page)).toBe(7);
    await page.keyboard.press('Control+Shift+z');
    await expect(page.locator('#toast')).toContainText('Nothing to redo');
    await page.keyboard.press('Control+z');
    await expect.poll(() => atomCount(page)).toBe(8);
    await page.keyboard.press('Control+z');
    await expect(page.locator('#toast')).toContainText('Nothing to undo');

    // Typing in a text field keeps the browser's own undo and Backspace.
    await page.locator('#atoms-table-body > div').first().click();
    await page.locator('#edit-el-input').fill('Co');
    await page.keyboard.press('Backspace');
    await expect(page.locator('#edit-el-input')).toHaveValue('C');
    expect(await atomCount(page)).toBe(8);
  });

  test('Linked deletes a whole symmetry site, the region tool selects by dragging, panel buttons show icons', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    // The Display and Workbench buttons carry an icon (they showed a blank gap before).
    await expect(page.locator('#btn-toggle-left svg')).toHaveCount(1);
    await expect(page.locator('#btn-toggle-right svg')).toHaveCount(1);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="atoms"]').click();

    // Linked (the default, as in VESTA): one pick, and Delete takes every atom equivalent to it.
    await page.locator('#btn-sym-linked').click();
    await expect(page.locator('#btn-sym-linked')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#atoms-table-body > div').first().click();
    await expect(page.locator('#selection-badge')).toHaveText('1 selected');
    await expect(page.locator('#sel-hud-info')).toContainText('Linked');
    await page.locator('#btn-delete-selected').click();
    const left = await atomCount(page);
    expect(left).toBeGreaterThan(0);
    expect(left).toBeLessThan(7);
    await expect(page.locator('#toast')).toContainText('whole symmetry site');
    await page.keyboard.press('Control+z');
    await expect.poll(() => atomCount(page)).toBe(8);

    // The region tool: a drag over the whole view selects the atoms inside the box.
    await page.locator('[data-tool="box"]').click();
    const r = (await page.locator('#three-container canvas').first().boundingBox())!;
    await page.mouse.move(r.x + r.width * 0.15, r.y + r.height * 0.15);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 4 });
    await page.mouse.move(r.x + r.width * 0.85, r.y + r.height * 0.85, { steps: 4 });
    await page.mouse.up();
    await expect(page.locator('#selection-badge')).not.toHaveText('0 selected');
    expect(await atomCount(page)).toBe(8);
  });

  test('Crystal | Molecule links join the two modes', async ({ page }) => {
    await openCrystal(page);
    const modes = page.getByRole('navigation', { name: 'Builder mode' });
    await expect(modes.getByRole('link', { name: 'Crystal' })).toHaveAttribute('aria-current', 'page');
    await modes.getByRole('link', { name: 'Molecule' }).click();
    await page.waitForURL('**/builder/molecule/');
    const back = page.getByRole('navigation', { name: 'Builder mode' });
    await expect(back.getByRole('link', { name: 'Molecule' })).toHaveAttribute('aria-current', 'page');
    await expect(back.getByRole('link', { name: 'Crystal' })).toHaveAttribute('href', '/builder/');
  });
});

test.describe('material builder: molecule mode', () => {
  test('the same workspace with the Molecule tab: presets, any element, hydrogens, undo; axe clean', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.goto('/builder/molecule/');
    await page.locator('html[data-studio-ready="true"]').waitFor({ timeout: 30_000 });
    // The crystal workspace, not a separate tool: the same viewer and toolbar, crystal-only controls hidden.
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(page.locator('#viewport-wrap canvas').first()).toBeVisible();
    await expect(page.locator('#sample-select')).toBeHidden();
    await expect(page.locator('[data-right-tab="supercell"]')).toBeHidden();
    if (!(await page.locator('#right-workbench').isVisible())) {
      await page.locator('#btn-toggle-right').focus();
      await page.keyboard.press('Enter');
    }
    await expect(page.locator('#right-tab-molecule')).toBeVisible();
    // It starts from ethanol in a vacuum box.
    await expect(page.locator('#mol-formula')).toHaveText('C2H6O, 9 atoms');
    await expect.poll(() => atomCount(page)).toBe(9);

    // Any element from the periodic table (behind "All elements"), added with the keyboard; then undo.
    await page.locator('#mol-all-elements > summary').click();
    await page.locator('#mol-pt-grid [data-el="Si"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#mol-add')).toHaveText('Add Si');
    await page.locator('#mol-add').focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => atomCount(page)).toBe(10);
    await expect(page.locator('#mol-formula')).toHaveText('C2H6OSi, 10 atoms');
    await page.keyboard.press('Control+z');
    await expect.poll(() => atomCount(page)).toBe(9);

    // One carbon (a common-element chip), then hydrogens: methane.
    await page.locator('#mol-common [data-el="C"]').focus();
    await page.keyboard.press('Enter');
    await page.locator('#mol-single').focus();
    await page.keyboard.press('Enter');
    await page.locator('#mol-hydrogens').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#mol-formula')).toHaveText('CH4, 5 atoms');

    // A graphene flake (coronene) from the presets.
    await page
      .getByRole('group', { name: 'Starting molecules' })
      .getByRole('button', { name: 'Graphene flake' })
      .click();
    await expect(page.locator('#mol-formula')).toHaveText('C24H12, 36 atoms');

    expect(await overflow(page)).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });

  test('editing tools: element search, a flat benzene, a methyl on it, measuring, hydrogens off and on (DS.5)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.goto('/builder/molecule/');
    await page.locator('html[data-studio-ready="true"]').waitFor({ timeout: 30_000 });
    if (!(await page.locator('#right-workbench').isVisible())) {
      await page.locator('#btn-toggle-right').focus();
      await page.keyboard.press('Enter');
    }
    // The search picks the element it narrows to.
    await page.locator('#mol-all-elements > summary').click();
    await page.locator('#mol-el-search').fill('iron');
    await expect(page.locator('#mol-add')).toHaveText('Add Fe');
    await expect(page.locator('#mol-el-card')).toContainText('Iron (Z = 26)');

    // Benzene: six hydrogens, all outside the ring and in its plane.
    await page
      .getByRole('group', { name: 'Starting molecules' })
      .getByRole('button', { name: 'Benzene' })
      .click();
    await expect(page.locator('#mol-formula')).toHaveText('C6H6, 12 atoms');
    const ring = await page.evaluate(() => {
      const V = (
        window as unknown as {
          VESTA: { getStructure(): { lattice: number[][]; atoms: { el: string; frac: number[] }[] } };
        }
      ).VESTA;
      const s = V.getStructure();
      const cart = s.atoms.map((a) =>
        [0, 1, 2].map((j) => a.frac.reduce((t, f, i) => t + f * s.lattice[i]![j]!, 0)),
      );
      const c = s.atoms.map((a, i) => (a.el === 'C' ? cart[i]! : null)).filter((x): x is number[] => !!x);
      const mid = [0, 1, 2].map((j) => c.reduce((t, p) => t + p[j]!, 0) / c.length);
      const r = (p: number[]) => Math.hypot(p[0]! - mid[0]!, p[1]! - mid[1]!, p[2]! - mid[2]!);
      const hs = s.atoms
        .map((a, i) => (a.el === 'H' ? r(cart[i]!) : null))
        .filter((x): x is number => x !== null);
      return { cMax: Math.max(...c.map(r)), hMin: Math.min(...hs) };
    });
    expect(ring.hMin).toBeGreaterThan(ring.cMax + 0.9);

    // A methyl on the selected hydrogen's place: toluene.
    const hIndex = await page.evaluate(() => {
      const V = (
        window as unknown as {
          VESTA: { getStructure(): { atoms: { el: string }[] }; selectAtoms(i: number[]): void };
        }
      ).VESTA;
      const i = V.getStructure().atoms.findIndex((a) => a.el === 'H');
      V.selectAtoms([i]);
      return i;
    });
    expect(hIndex).toBeGreaterThanOrEqual(0);
    await page
      .getByRole('group', { name: 'Rings and groups' })
      .getByRole('button', { name: 'CH3 (methyl)' })
      .click();
    await expect(page.locator('#mol-formula')).toHaveText('C7H8, 15 atoms');

    // Two atoms selected: their distance.
    await page.evaluate(() =>
      (window as unknown as { VESTA: { selectAtoms(i: number[]): void } }).VESTA.selectAtoms([0, 1]),
    );
    await expect(page.locator('#mol-measure')).toContainText('distance');

    // Hydrogens off, then back on, counting the aromatic ring bonds: toluene again.
    await page.locator('#mol-strip-h').click();
    await expect(page.locator('#mol-formula')).toHaveText('C7, 7 atoms');
    await page.locator('#mol-hydrogens').click();
    await expect(page.locator('#mol-formula')).toHaveText('C7H8, 15 atoms');
    await page.locator('#mol-undo').click();
    await expect(page.locator('#mol-formula')).toHaveText('C7, 7 atoms');

    // The Crystal or Molecule explainer opens from the toolbar.
    await page.locator('.mode-help > summary').click();
    await expect(page.locator('.mode-help-pop')).toContainText('graphene flake');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });

  test('Crystal | Molecule switches in place and each mode keeps its own structure', async ({ page }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    const modes = page.getByRole('navigation', { name: 'Builder mode' });
    await modes.getByRole('link', { name: 'Molecule' }).click();
    await page.waitForURL('**/builder/molecule/');
    await expect.poll(() => atomCount(page)).toBe(9);
    await expect(page.locator('#sample-select')).toBeHidden();
    await modes.getByRole('link', { name: 'Crystal' }).click();
    await page.waitForURL('**/builder/');
    await expect(modes.getByRole('link', { name: 'Crystal' })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#sample-select')).toBeVisible();
    await expect.poll(() => atomCount(page)).toBe(8);
    // The back button returns to the molecule.
    await page.goBack();
    await expect.poll(() => atomCount(page)).toBe(9);
    await expect(modes.getByRole('link', { name: 'Molecule' })).toHaveAttribute('aria-current', 'page');
  });
});

test.describe('material builder: Volume tab (D-144)', () => {
  test('opens a CHGCAR: surfaces, slice, planar average, sphere sums; LOCPOT through Open; axe clean', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openCrystal(page);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="volume"]').click();
    await expect(page.locator('#right-tab-volume')).toBeVisible();
    await page.locator('#vol-file').setInputFiles('tests/reference/volumetric/CHGCAR_spin');
    await expect(page.locator('#vol-info')).toContainText('grid 6 × 5 × 16');
    await expect.poll(() => atomCount(page)).toBe(2);
    await expect(page.locator('#vol-field option')).toHaveCount(2);
    await expect(page.locator('#vol-total')).toContainText('Electrons in the cell');
    await expect(page.locator('#vol-total')).toContainText('Net moment in the cell');
    await expect(page.locator('#vol-iso-note')).toContainText('triangles');

    // The spin density shows two lobes (above +level and below -level).
    await page.locator('#vol-field').selectOption('1');
    await expect(page.locator('#vol-iso-note')).toContainText('blue');

    // A slice: the map is drawn.
    await page.locator('#vol-slice-on').check();
    const painted = await page.evaluate(() => {
      const c = document.getElementById('vol-slice-canvas') as HTMLCanvasElement;
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i]! > 0) n++;
      return n;
    });
    expect(painted).toBeGreaterThan(1000);

    // The planar average along c and a profile between the two atoms.
    await page.locator('#vol-avg-go').click();
    await expect(page.locator('#vol-plot svg')).toHaveCount(1);
    await page.evaluate(() =>
      (window as unknown as { VESTA: { selectAtoms(i: number[]): void } }).VESTA.selectAtoms([0, 1]),
    );
    await page.locator('#vol-line-atoms').click();
    await expect(page.locator('#vol-plot svg')).toHaveAttribute('aria-label', /Distance along the line/);
    await page.locator('#vol-int-go').click();
    await expect(page.locator('#vol-int-out')).toContainText('grid points within 1 Å');
    expect((await new AxeBuilder({ page }).include('#right-tab-volume').analyze()).violations).toEqual([]);

    // A LOCPOT through the toolbar's Open goes to the Volume tab too.
    await page.locator('#file-input').setInputFiles('tests/reference/volumetric/LOCPOT_slab');
    await expect(page.locator('#vol-info')).toContainText('local potential');
    await expect(page.locator('#vol-total')).toContainText('eV');
    await expect(page.locator('#vol-int-go')).toBeDisabled();
    expect(await overflow(page)).toBe(0);
  });
});
