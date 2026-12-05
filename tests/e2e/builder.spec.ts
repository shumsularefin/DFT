import { readFileSync } from 'node:fs';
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
  test('cell edits keep the slab whole, the vacuum normal to the surface and the file title (D-180)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    type V = {
      VESTA: {
        loadText(t: string, n: string, d?: string): void;
        getPOSCAR(): string;
        getStructure(): { lattice: number[][]; atoms: { frac: number[] }[] };
      };
    };
    const load = (text: string, name: string) =>
      page.evaluate(([t, n]) => (window as unknown as V).VESTA.loadText(t!, 'POSCAR', n), [text, name]);
    // Height of every atom normal to the ab plane, and the cell height, in Angstrom.
    const geometry = () =>
      page.evaluate(() => {
        const s = (window as unknown as V).VESTA.getStructure();
        const [a, b, c] = s.lattice as [number[], number[], number[]];
        const n = [
          a[1]! * b[2]! - a[2]! * b[1]!,
          a[2]! * b[0]! - a[0]! * b[2]!,
          a[0]! * b[1]! - a[1]! * b[0]!,
        ];
        const nn = Math.hypot(n[0]!, n[1]!, n[2]!);
        const H = Math.abs(n[0]! * c[0]! + n[1]! * c[1]! + n[2]! * c[2]!) / nn;
        return { H, z: s.atoms.map((x) => x.frac[2]! * H) };
      });
    // A two-atom slab across the c face: atoms 2.4 A apart through the face, 17.6 A of vacuum in the middle.
    await load(
      [
        'Straddling slab',
        '1.0',
        '3 0 0',
        '0 3 0',
        '0 0 20',
        'Cu',
        '2',
        'Direct',
        '0 0 0.94',
        '0.5 0.5 0.06',
        '',
      ].join('\n'),
      'POSCAR',
    );
    expect((await page.evaluate(() => (window as unknown as V).VESTA.getPOSCAR())).split('\n')[0]).toBe(
      'Straddling slab',
    );
    await page.locator('[data-right-tab="supercell"]').click();
    await page.locator('#vac-amount').fill('10');
    await page.locator('#btn-add-vacuum').click();
    let g = await geometry();
    expect(g.H).toBeCloseTo(30, 9);
    // the pair stays 2.4 A apart in height (the old Builder put 12.4 A of vacuum between them)
    const dz = Math.abs(g.z[0]! - g.z[1]!);
    expect(Math.min(dz, g.H - dz)).toBeCloseTo(2.4, 9);
    await page.locator('#btn-center-c').click();
    g = await geometry();
    expect((g.z[0]! + g.z[1]!) / 2).toBeCloseTo(15, 9);
    expect(Math.abs(g.z[0]! - g.z[1]!)).toBeCloseTo(2.4, 9);
    // A tilted (monoclinic) cell: the slab's vacuum is 15 A normal to the surface, and the cell stays right-handed.
    await load(
      [
        'Tilted cell',
        '1.0',
        '4 0 0',
        '0 4 0',
        '2.5 0 6',
        'O',
        '2',
        'Direct',
        '0 0 0',
        '0.5 0.5 0.5',
        '',
      ].join('\n'),
      'POSCAR',
    );
    await page.locator('[data-right-tab="catalyst"]').click();
    await page.locator('#cat-facet').selectOption('010');
    await page.locator('#cat-vac').fill('15');
    await page.locator('#btn-build-slab').click();
    g = await geometry();
    const thick = Math.max(...g.z) - Math.min(...g.z);
    expect(g.H - thick).toBeCloseTo(15, 9);
    const L = (await page.evaluate(
      () => (window as unknown as V).VESTA.getStructure().lattice,
    )) as number[][];
    const det =
      L[0]![0]! * (L[1]![1]! * L[2]![2]! - L[1]![2]! * L[2]![1]!) -
      L[0]![1]! * (L[1]![0]! * L[2]![2]! - L[1]![2]! * L[2]![0]!) +
      L[0]![2]! * (L[1]![0]! * L[2]![1]! - L[1]![1]! * L[2]![0]!);
    expect(det).toBeGreaterThan(0);
    expect(await page.evaluate(() => (window as unknown as V).VESTA.getPOSCAR())).not.toContain(
      '-0.000000000',
    );
  });

  test('building tools: bonded atom, duplicate, rotate, snap, right-click menu, axe (D-176)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await page.locator('html[data-build-tools="ready"]').waitFor({ timeout: 30_000 });
    await expect.poll(() => atomCount(page)).toBe(8);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="atoms"]').click();
    await page.locator('#btn-sym-p1').click();
    type S = { getStructure(): { atoms: { el: string; frac: number[] }[] }; selectAtoms(i: number[]): void };
    const select = (idx: number[]) =>
      page.evaluate((i) => (window as unknown as { VESTA: S }).VESTA.selectAtoms(i), idx);
    const fracs = () =>
      page.evaluate(() =>
        (window as unknown as { VESTA: S }).VESTA.getStructure().atoms.map((a) =>
          a.frac.map((x) => Math.round((x - Math.floor(x)) * 1e4) % 1e4).join(','),
        ),
      );

    // An atom bonded to atom 1: the length comes from the covalent radii, the new atom is selected, one undo step.
    await select([0]);
    await page.locator('#bt-bond-el').fill('O');
    await expect(page.locator('#bt-bond-len')).not.toHaveValue('');
    await page.locator('#bt-bond-add').click();
    await expect.poll(() => atomCount(page)).toBe(9);
    await expect(page.locator('#toast')).toContainText('Å from');
    expect(
      await page.evaluate(() => (window as unknown as { VESTA: S }).VESTA.getStructure().atoms.at(-1)!.el),
    ).toBe('O');
    await page.keyboard.press('Control+z');
    await expect.poll(() => atomCount(page)).toBe(8);

    // Two half turns about z bring the selection back; one changes it.
    const start = await fracs();
    await select([0, 1]);
    await page.locator('#bt-rot-angle').fill('180');
    await page.locator('#bt-rotate').click();
    await expect.poll(fracs).not.toEqual(start);
    await page.locator('#bt-rotate').click();
    await expect.poll(fracs).toEqual(start);

    // Duplicate with Ctrl+D from the focused view, then undo.
    await page.getByRole('img', { name: /^Structure view/ }).focus();
    await page.keyboard.press('Control+d');
    await expect.poll(() => atomCount(page)).toBe(10);
    await page.keyboard.press('Control+z');
    await expect.poll(() => atomCount(page)).toBe(8);

    // The menu: Shift+F10 on the view opens it on the selection (undo cleared it), arrows move, Escape closes it.
    await select([0]);
    await page.getByRole('img', { name: /^Structure view/ }).focus();
    await page.keyboard.press('Shift+F10');
    const menu = page.getByRole('menu', { name: 'Atom actions' });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: /Duplicate/ })).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    // A right click on the view opens it too; Select all picks every atom.
    const box = (await page.getByRole('img', { name: /^Structure view/ }).boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
    await expect(menu).toBeVisible();
    await menu.getByRole('menuitem', { name: /Select all/ }).click();
    await expect(menu).toBeHidden();
    expect(
      await page.evaluate(
        () => (window as unknown as { VESTA: { getSelection(): number[] } }).VESTA.getSelection().length,
      ),
    ).toBe(8);

    const axe = await new AxeBuilder({ page }).include('#build-card').analyze();
    expect(axe.violations).toEqual([]);
    expect(await overflow(page)).toBe(0);
  });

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

  test('structure parameters table: sites with multiplicity, linked moves, occupancy, labels, cell (D-145)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="atoms"]').click();
    await page.locator('#btn-sym-linked').click();
    const rows = page.locator('#ed-sites tbody tr[data-rep]');
    await expect(rows.first()).toBeVisible();
    await expect(page.locator('#ed-mode')).toContainText('Linked');
    // Multiplicities add up to the atoms in the cell, with fewer rows than atoms.
    const mults = await rows.locator('td:last-child').allInnerTexts();
    expect(mults.reduce((a, b) => a + Number(b), 0)).toBe(8);
    expect(mults.length).toBeLessThan(8);
    const k = mults.findIndex((m) => Number(m) > 1);
    expect(k).toBeGreaterThanOrEqual(0);
    const row = rows.nth(k);
    const mult = Number(mults[k]);
    // The equivalent positions open under the row.
    await row.locator('[data-eq]').click();
    await expect(page.locator('#ed-sites tr.ed-eq')).toHaveCount(1);
    await expect(page.locator('#ed-sites tr.ed-eq')).toContainText('#');

    const fracs = () =>
      page.evaluate(() =>
        (
          window as unknown as { VESTA: { getStructure(): { atoms: { frac: number[] }[] } } }
        ).VESTA.getStructure().atoms.map((a) => a.frac.map((x) => x.toFixed(5)).join(',')),
      );
    const before = await fracs();
    const x = row.locator('[data-f="x"]');
    const x0 = Number(await x.inputValue());
    await x.fill(String((x0 + 0.02).toFixed(5)));
    await x.press('Enter');
    await expect.poll(async () => (await fracs()).filter((f, i) => f !== before[i]).length).toBe(mult);
    // Ctrl+Z inside a text box is the box's own undo (D-142), so leave the box before undoing the edit
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Control+z');
    await expect.poll(async () => (await fracs()).join(';')).toBe(before.join(';'));

    // P1: one row per atom; an occupancy below 1 shows the POSCAR note and goes into the CIF with the label.
    await page.locator('#btn-sym-p1').click();
    await expect(page.locator('#ed-mode')).toContainText('P1: 8 atoms');
    await expect(rows).toHaveCount(8);
    const occ = rows.first().locator('[data-f="occ"]');
    await occ.fill('0.5');
    await occ.press('Enter');
    await expect(page.locator('#ed-occ-note')).toBeVisible();
    await expect(page.locator('#ed-occ-note')).toContainText('partly occupied');
    const lab = rows.first().locator('[data-f="label"]');
    await lab.fill('Ni_a');
    await lab.press('Enter');
    const cif = await page.evaluate(() =>
      (window as unknown as { VESTA: { getCIF(): string } }).VESTA.getCIF(),
    );
    expect(cif).toContain('_atom_site_occupancy');
    expect(cif).toMatch(/\nNi_a \w+ [\d.]+ [\d.]+ [\d.]+ 0\.5000\n/);
    // A wrong element is refused and changes nothing.
    const el = rows.nth(1).locator('[data-f="el"]');
    await el.fill('Qq');
    await el.press('Enter');
    await expect(el).toHaveAttribute('aria-invalid', 'true');
    expect(await atomCount(page)).toBe(8);

    // The cell: a new a keeps the fractional positions.
    const f1 = await fracs();
    const a = page.locator('#ed-a');
    const a0 = Number(await a.inputValue());
    await a.fill(String((a0 * 1.02).toFixed(5)));
    await page.locator('#ed-cell-apply').click();
    await expect
      .poll(() =>
        page.evaluate(() =>
          Math.hypot(
            ...(
              window as unknown as { VESTA: { getStructure(): { lattice: number[][] } } }
            ).VESTA.getStructure().lattice[0]!,
          ),
        ),
      )
      .toBeCloseTo(a0 * 1.02, 3);
    expect(await fracs()).toEqual(f1);

    // A CIF with a mixed site keeps both atoms, with their labels and occupancy.
    await page.evaluate(() =>
      (window as unknown as { VESTA: { loadText(t: string, n: string): void } }).VESTA.loadText(
        [
          'data_mixed',
          '_cell_length_a 4',
          '_cell_length_b 4',
          '_cell_length_c 4',
          '_cell_angle_alpha 90',
          '_cell_angle_beta 90',
          '_cell_angle_gamma 90',
          'loop_',
          '_atom_site_label',
          '_atom_site_type_symbol',
          '_atom_site_fract_x',
          '_atom_site_fract_y',
          '_atom_site_fract_z',
          '_atom_site_occupancy',
          'FeA Fe 0 0 0 0.5',
          'CoA Co 0 0 0 0.5',
          'O1 O 0.5 0.5 0.5 1',
        ].join('\n') + '\n',
        'mixed.cif',
      ),
    );
    await expect.poll(() => atomCount(page)).toBe(3);
    await expect(page.locator('#ed-occ-note')).toContainText('2 sites are partly occupied (FeA, CoA)');

    const axe = await new AxeBuilder({ page }).include('#ed-card').analyze();
    expect(axe.violations).toEqual([]);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

  test('one space group everywhere: Info panel, Symmetry tab and report all show moyo (D-171)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    // NiO by its atoms alone is rock salt, Fm-3m (International Tables A).
    await expect(page.locator('#info-sg')).toHaveText('Fm-3m (No. 225)', { timeout: 30_000 });
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="symmetry"]').click();
    await expect(page.locator('#sym-sg')).toHaveText('Fm-3m (No. 225)');
    await expect(page.locator('#sym-system')).toHaveText('Cubic');
    await expect(page.locator('#sym-pg')).toHaveText('cF · m-3m');
    await expect(page.locator('#sym-inv')).toContainText('Yes');
    await expect(page.locator('#sym-tol-ladder [data-scan-tol]')).toHaveCount(6, { timeout: 30_000 });
    await page.locator('#btn-open-report').click();
    await expect(page.locator('#rep-tab-overview')).toContainText('Fm-3m (No. 225)');
  });

  test('asymmetric unit: Wyckoff positions from moyo, the unique atoms alone in the view, CIF with symmetry (D-146)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="symmetry"]').click();
    await page.locator('#asu-run').click();
    // NiO by its atoms alone is rock salt: Ni 4a and O 4b in Fm-3m (International Tables A).
    await expect(page.locator('#asu-out')).toContainText('No. 225', { timeout: 30_000 });
    const rows = page.locator('#asu-table tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('4a');
    await expect(rows.nth(1)).toContainText('4b');
    await expect(page.locator('#asu-out')).toContainText('Moments are not used');

    const filter = () =>
      page.evaluate(() =>
        (window as unknown as { VESTA: { getAtomFilter(): number[] | null } }).VESTA.getAtomFilter(),
      );
    await page.locator('#asu-only').check();
    await expect.poll(async () => (await filter())?.length).toBe(2);
    await rows.nth(0).locator('[data-asu]').click();
    await expect(page.locator('#selection-badge')).toHaveText('4 selected');

    const dl = page.waitForEvent('download');
    await page.locator('#asu-cif').click();
    const file = await dl;
    expect(file.suggestedFilename()).toMatch(/_symmetrized\.cif$/);

    const axe = await new AxeBuilder({ page }).include('#asu-card').analyze();
    expect(axe.violations).toEqual([]);

    // An edit makes the result stale and shows every atom again.
    await page.locator('#asu-only').uncheck();
    await page.locator('#asu-only').check();
    await page.evaluate(() => {
      const V = (window as unknown as { VESTA: { selectAtoms(i: number[]): void } }).VESTA;
      V.selectAtoms([0]);
    });
    await page.locator('#btn-sym-p1').click();
    await page.locator('[data-right-tab="atoms"]').click();
    await page.locator('#btn-delete-selected').click();
    await expect.poll(() => atomCount(page)).toBe(7);
    await expect.poll(filter).toBeNull();
    await page.locator('[data-right-tab="symmetry"]').click();
    await expect(page.locator('#asu-out')).toContainText('The structure changed');
  });

  test('standardize: the primitive cell of rock salt NiO, undo, and the conventional cell already standard (D-147)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="symmetry"]').click();
    await page.locator('#asu-run').click();
    await expect(page.locator('#asu-out')).toContainText('No. 225', { timeout: 30_000 });
    await page.locator('#std-conv').click();
    await expect(page.locator('#std-out')).toContainText('already the standard conventional cell');
    expect(await atomCount(page)).toBe(8);
    await page.locator('#std-prim').click();
    await expect.poll(() => atomCount(page)).toBe(2);
    await expect(page.locator('#std-out')).toContainText('standard primitive cell');
    await expect(page.locator('#std-out')).toContainText('moments were cleared');
    await page.keyboard.press('Control+z');
    await expect.poll(() => atomCount(page)).toBe(8);
  });

  test('phases: a second structure shown on top, its strain, and stacked into one cell (D-148)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="supercell"]').click();
    const poscar = [
      'MgO layer',
      '1.0',
      '4.2 0 0',
      '0 4.2 0',
      '0 0 12',
      'Mg O',
      '1 1',
      'Direct',
      '0 0 0.5',
      '0.5 0.5 0.5',
      '',
    ].join('\n');
    await page.locator('#ph-file').setInputFiles({
      name: 'POSCAR_MgO',
      mimeType: 'text/plain',
      buffer: Buffer.from(poscar),
    });
    await expect(page.locator('#ph-info')).toContainText('Strain it takes in-plane: a -0.55%');
    await expect(page.locator('#ph-info')).toContainText('10 atoms');
    await expect(page.locator('#ph-info .heur-badge')).toHaveCount(0);
    await page.locator('#ph-periodic').check();
    await page.locator('#ph-stack').click();
    await expect.poll(() => atomCount(page)).toBe(10);
    await expect(page.locator('#ph-info')).toContainText('Stacked: 10 atoms');
    await page.keyboard.press('Control+z');
    await expect.poll(() => atomCount(page)).toBe(8);
    const axe = await new AxeBuilder({ page }).include('#ph-card').analyze();
    expect(axe.violations).toEqual([]);
  });

  test('boundary: bonded atoms beyond the box, whole-molecule search stops on a framework, cutoff planes (D-149)', async ({
    page,
  }) => {
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    const drawn = () =>
      page.evaluate(() =>
        (window as unknown as { VESTA: { drawnAtomCount(): number } }).VESTA.drawnAtomCount(),
      );
    // rock salt NiO, 8 atoms: the box from -0.05 to 1.05 draws 27 (corners, edges and faces repeat)
    await expect.poll(drawn).toBe(27);
    if (!(await page.locator('#left-sidebar').isVisible())) await page.locator('#btn-toggle-left').click();
    await page.locator('[data-left-tab="objects"]').click();
    await page.locator('#sel-bond-search').selectOption('once');
    await expect.poll(drawn).toBeGreaterThan(27);
    await expect(page.locator('#bnd-search-note')).toContainText('added through bonds');
    await page.locator('#sel-bond-search').selectOption('molecule');
    await expect(page.locator('#bnd-search-note')).toContainText('network without an end');
    await page.locator('#sel-bond-search').selectOption('boundary');
    await expect.poll(drawn).toBe(27);
    // (001) at 2.1 A hides the top layer z = 1 (9 copies)
    await page.locator('#cut-h').fill('0');
    await page.locator('#cut-k').fill('0');
    await page.locator('#cut-l').fill('1');
    await page.locator('#cut-dist').fill('2.1');
    await page.locator('#btn-cut-add').click();
    await expect.poll(drawn).toBe(18);
    await expect(page.locator('#cut-planes')).toContainText('(0 0 1) at 2.10');
    await page.getByRole('button', { name: 'Remove the (0 0 1) cutoff plane' }).click();
    await expect.poll(drawn).toBe(27);
    const axe = await new AxeBuilder({ page }).include('#left-sidebar').analyze();
    expect(axe.violations).toEqual([]);
  });

  test('per-atom style: colour and radius of one atom, hide, undo, reset (D-150)', async ({ page }) => {
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    type V = {
      drawnAtomCount(): number;
      selectAtoms(i: number[]): void;
      getStructure(): { atoms: { style?: { color?: string; r?: number; hidden?: boolean } }[] };
    };
    const drawn = () => page.evaluate(() => (window as unknown as { VESTA: V }).VESTA.drawnAtomCount());
    const style0 = () =>
      page.evaluate(() => (window as unknown as { VESTA: V }).VESTA.getStructure().atoms[0]!.style ?? null);
    await expect.poll(drawn).toBe(27);
    if (!(await page.locator('#left-sidebar').isVisible())) await page.locator('#btn-toggle-left').click();
    await page.locator('[data-left-tab="objects"]').click();
    await page.locator('#btn-sym-p1').click();
    await page.evaluate(() => (window as unknown as { VESTA: V }).VESTA.selectAtoms([0]));
    await expect(page.locator('#ast-info')).toContainText('1 atom will change');
    await page.locator('#ast-color-on').check();
    await page.locator('#ast-color').fill('#ff00ff');
    await page.locator('#ast-r').fill('0.6');
    await page.locator('#ast-apply').click();
    await expect.poll(style0).toEqual({ color: '#ff00ff', r: 0.6 });
    // the corner Ni is drawn 8 times in the box; hiding it removes all 8
    await page.locator('#ast-hide').click();
    await expect.poll(drawn).toBe(19);
    await page.keyboard.press('Control+z');
    await expect.poll(drawn).toBe(27);
    await expect.poll(style0).toEqual({ color: '#ff00ff', r: 0.6 });
    await page.locator('#ast-reset-all').click();
    await expect.poll(style0).toBeNull();
    const axe = await new AxeBuilder({ page }).include('#ast-card').analyze();
    expect(axe.violations).toEqual([]);
  });

  test('lattice planes in colours, the best plane through selected atoms, vectors on atoms (D-151)', async ({
    page,
  }) => {
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    if (!(await page.locator('#left-sidebar').isVisible())) await page.locator('#btn-toggle-left').click();
    await page.locator('[data-left-tab="objects"]').click();
    await page.locator('#plane-color').fill('#22c55e');
    await page.locator('#btn-plane-show').click();
    await page.locator('#plane-l').fill('0');
    await page.locator('#btn-plane-show').click();
    await expect(page.locator('#plane-list > div')).toHaveCount(2);
    // three Ni of rock salt NiO, (0 0 0), (0 1/2 1/2), (1/2 0 1/2), lie on a (1 1 -1) plane
    await page.evaluate(() =>
      (window as unknown as { VESTA: { selectAtoms(i: number[]): void } }).VESTA.selectAtoms([0, 1, 2]),
    );
    await page.locator('#btn-plane-fit').click();
    await expect(page.locator('#plane-info')).toContainText('Best plane through 3 atoms');
    await expect(page.locator('#plane-info')).toContainText('RMS distance of the atoms 0.000');
    await expect(page.locator('#plane-info')).toContainText('Nearest lattice plane (1 1 -1), 0.00°');
    await expect(page.locator('#plane-list > div')).toHaveCount(3);
    await page.locator('#btn-sym-p1').click();
    await page.evaluate(() =>
      (window as unknown as { VESTA: { selectAtoms(i: number[]): void } }).VESTA.selectAtoms([0]),
    );
    await page.locator('#btn-vec-add').click();
    await expect(page.locator('#vec-list')).toContainText('[0 0 1] on 1 atom');
    await page.locator('#btn-plane-hide').click();
    await expect(page.locator('#plane-list > div')).toHaveCount(0);
    const axe = await new AxeBuilder({ page }).include('#vec-card').analyze();
    expect(axe.violations).toEqual([]);
  });

  test('analysis: structure factors, Madelung constant of rock salt NiO, Fourier map and peak search (D-152)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="symmetry"]').click();
    await page.locator('#an-sf-go').click();
    // 4 Ni (28 electrons) and 4 O (8)
    await expect(page.locator('#an-sf-out')).toContainText('F(000) = 144.0 electrons');
    await expect(page.locator('#an-sf-out tbody tr').first()).toContainText('0 0 0');
    // first guess of the charges: Ni +2, O -2; the rock salt Madelung constant is 1.747565 (Kittel)
    await expect(page.locator('#an-q-list [data-q-el="Ni"]')).toHaveValue('2');
    await expect(page.locator('#an-q-list [data-q-el="O"]')).toHaveValue('-2');
    await page.locator('#an-ew-go').click();
    await expect(page.locator('#an-ew-out')).toContainText('Madelung constant 1.7475');
    let axe = await new AxeBuilder({ page }).include('#an-card').include('#an-ew-card').analyze();
    expect(axe.violations).toEqual([]);
    await page.locator('#an-fourier').click();
    await expect(page.locator('#vol-info')).toContainText('Fourier map of the electron density from');
    await page.locator('#vol-peaks-n').fill('4');
    await page.locator('#vol-peaks-go').click();
    // the highest density sits on the Ni atoms
    await expect(page.locator('#vol-peaks-out')).toContainText('1. (');
    await expect(page.locator('#vol-peaks-out')).toContainText('0.00 Å from Ni');
    axe = await new AxeBuilder({ page }).include('#right-tab-volume').analyze();
    expect(axe.violations).toEqual([]);
  });

  test('displacements from a reference structure: summary, table, arrows on and off (D-156)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="symmetry"]').click();
    const poscar = await page.evaluate(() =>
      (window as unknown as { VESTA: { getPOSCAR(): string } }).VESTA.getPOSCAR(),
    );
    // the reference has the first atom 0.02 along a further on, so here it moved back by 0.02 a
    const lines = poscar.split('\n');
    const a = Math.hypot(...lines[2]!.trim().split(/\s+/).map(Number)) * Number(lines[1]);
    const first = lines.findIndex((l, i) => i >= 7 && /^\s*[dD]/.test(l)) + 1;
    const x0 = lines[first]!.trim().split(/\s+/)[0]!;
    lines[first] = lines[first]!.replace(x0, String(Number(x0) + 0.02));
    await page.locator('#cmp-file').setInputFiles({
      name: 'POSCAR_ref',
      mimeType: 'text/plain',
      buffer: Buffer.from(lines.join('\n')),
    });
    await expect(page.locator('#cmp-out')).toContainText(`largest ${(0.02 * a).toFixed(4)} Å`);
    await expect(page.locator('#cmp-out')).toContainText('over 8 atoms');
    await expect(page.locator('#cmp-table tbody tr').first()).toContainText((0.02 * a).toFixed(4));
    await page.locator('#cmp-arrows').uncheck();
    await page.locator('#cmp-scale').fill('10');
    await page.locator('#cmp-arrows').check();
    // Wigner-Seitz (D-164): no defects; then the first Ni removed here is one vacancy
    await page.locator('#cmp-ws-go').click();
    await expect(page.locator('#cmp-ws-out')).toContainText('0 vacancies; 0 interstitials; 0 antisites');
    const fewer = poscar.split('\n');
    const counts = fewer[6]!.trim().split(/\s+/).map(Number);
    counts[0]! -= 1;
    fewer[6] = counts.join(' ');
    fewer.splice(first, 1);
    await page.evaluate(
      (t) =>
        (window as unknown as { VESTA: { loadText(t: string, n: string): void } }).VESTA.loadText(
          t,
          'POSCAR_7',
        ),
      fewer.join('\n'),
    );
    await expect.poll(() => atomCount(page)).toBe(7);
    await page.locator('#cmp-ws-go').click();
    await expect(page.locator('#cmp-ws-out')).toContainText(
      `1 vacancy (${fewer[5]!.trim().split(/\s+/)[0]} site 1, orange spheres)`,
    );
    const axe = await new AxeBuilder({ page }).include('#cmp-card').analyze();
    expect(axe.violations).toEqual([]);
    await page.locator('#cmp-clear').click();
    await expect(page.locator('#cmp-out')).toHaveText('');
  });

  test('trajectory: an XDATCAR opens as frame 1, steps and plays, displacements from frame 1 (D-157)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="symmetry"]').click();
    const frame = (k: number, x: number) => [`Direct configuration=     ${k}`, `  ${x} 0 0`, '  0.5 0.5 0.5'];
    const xdatcar = [
      'NaCl run',
      '           1',
      '     5.0 0 0',
      '     0 5.0 0',
      '     0 0 5.0',
      '   Na   Cl',
      '    1    1',
      ...frame(1, 0),
      ...frame(2, 0.01),
      ...frame(3, 0.02),
      '',
    ].join('\n');
    await page.locator('#traj-file').setInputFiles({
      name: 'XDATCAR',
      mimeType: 'text/plain',
      buffer: Buffer.from(xdatcar),
    });
    await expect(page.locator('#traj-out')).toContainText('3 frames of 2 atoms');
    await expect.poll(() => atomCount(page)).toBe(2);
    await expect(page.locator('#traj-pos')).toHaveText('1 / 3');
    await page.locator('#traj-frame').fill('3');
    await expect(page.locator('#traj-pos')).toHaveText('3 / 3');
    await page.locator('#traj-ref').click();
    // frame 3 has Na 0.02 of a 5 Å cell from frame 1: 0.1 Å
    await expect(page.locator('#cmp-out')).toContainText('largest 0.1000 Å');
    await page.locator('#traj-play').click();
    await expect(page.locator('#traj-play')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#traj-play').click();
    await expect(page.locator('#traj-play')).toHaveAttribute('aria-pressed', 'false');
    const axe = await new AxeBuilder({ page }).include('#traj-card').analyze();
    expect(axe.violations).toEqual([]);
  });

  test('polyhedron distortion: NiO6 octahedra of rock salt are regular (D-161)', async ({ page }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="symmetry"]').click();
    await page.locator('#pd-centre').selectOption('Ni');
    await page.locator('#pd-ligand').selectOption('O');
    await page.locator('#pd-go').click();
    await expect(page.locator('#pd-out tbody tr')).toHaveCount(4);
    // a regular octahedron: 6 ligands, D = 0, lambda = 1, sigma^2 = 0
    await expect(page.locator('#pd-out tbody tr').first()).toContainText('Ni1');
    await expect(page.locator('#pd-out tbody tr').first()).toContainText('0.00000');
    await expect(page.locator('#pd-out tbody tr').first()).toContainText('1.00000');
    await expect(page.locator('#pd-out tbody tr').first().locator('td').nth(1)).toHaveText('6');
    const axe = await new AxeBuilder({ page }).include('#pd-card').analyze();
    expect(axe.violations).toEqual([]);
  });

  test('distributions: g(r), bond lengths and bond angles of rock salt NiO (D-162)', async ({ page }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="symmetry"]').click();
    await page.locator('#ds-a').selectOption('Ni');
    await page.locator('#ds-b').selectOption('O');
    await page.locator('#ds-go').click();
    await expect(page.locator('#ds-out')).toContainText('g(r) of Ni-O up to 8 Å; the highest peak is at');
    await expect(page.locator('#ds-plot svg')).toHaveCount(1);
    // each of 4 Ni has 6 O at a/2: 24 pairs, and 15 angles between them at each Ni
    await page.locator('#ds-kind').selectOption('len');
    await page.locator('#ds-rmax').fill('2.5');
    await page.locator('#ds-go').click();
    await expect(page.locator('#ds-out')).toContainText('24 Ni-O pairs up to 2.5 Å');
    await page.locator('#ds-kind').selectOption('ang');
    await page.locator('#ds-rmax').fill('2.5');
    await page.locator('#ds-go').click();
    await expect(page.locator('#ds-out')).toContainText('60 angles at Ni');
    const axe = await new AxeBuilder({ page }).include('#ds-card').analyze();
    expect(axe.violations).toEqual([]);
  });

  test('local structure: fcc copper by common neighbours, selecting by type (D-163)', async ({ page }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="symmetry"]').click();
    await page.evaluate(() =>
      (window as unknown as { VESTA: { loadText(t: string, n: string): void } }).VESTA.loadText(
        'Cu\n1.0\n3.61 0 0\n0 3.61 0\n0 0 3.61\nCu\n4\nDirect\n0 0 0\n0.5 0.5 0\n0.5 0 0.5\n0 0.5 0.5\n',
        'POSCAR_Cu',
      ),
    );
    await expect.poll(() => atomCount(page)).toBe(4);
    await page.locator('#cna-go').click();
    await expect(page.locator('#cna-out')).toContainText('FCC 4 of 4 atoms');
    await page.locator('[data-cna-select="FCC"]').click();
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { VESTA: { getSelection(): number[] } }).VESTA.getSelection().length,
        ),
      )
      .toBe(4);
    const axe = await new AxeBuilder({ page }).include('#cna-card').analyze();
    expect(axe.violations).toEqual([]);
  });

  test('crystal shape: {100} and {111} of rock salt make a cube with cut corners (D-168)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="symmetry"]').click();
    await page.locator('#shape-go').click();
    await expect(page.locator('#shape-out')).toContainText('14 faces; 24 corners');
    await expect(page.locator('#shape-out tbody tr')).toHaveCount(2);
    await page.locator('#shape-faces').fill('1 0 0');
    await page.locator('#shape-go').click();
    await expect(page.locator('#shape-out')).toContainText('Line 1: write three whole-number indices');
    await page.locator('#shape-faces').fill('1 0 0 1');
    await page.locator('#shape-sym').uncheck();
    await page.locator('#shape-go').click();
    await expect(page.locator('#shape-out')).toContainText('do not close a shape');
    const axe = await new AxeBuilder({ page }).include('#shape-card').analyze();
    expect(axe.violations).toEqual([]);
    await page.locator('#shape-clear').click();
    await expect(page.locator('#shape-out')).toHaveText('');
  });

  test('thermal ellipsoids: a CIF with U_ij draws its atoms as 50% and 99% ellipsoids (D-169)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openCrystal(page);
    if (!(await page.locator('#right-workbench').isVisible()))
      await page.locator('#btn-toggle-right').click();
    await page.locator('[data-right-tab="symmetry"]').click();
    await page.evaluate(
      (t) =>
        (window as unknown as { VESTA: { loadText(t: string, n: string): void } }).VESTA.loadText(
          t,
          'adp.cif',
        ),
      "data_test\n_cell_length_a 4\n_cell_length_b 5\n_cell_length_c 6\n_cell_angle_alpha 90\n_cell_angle_beta 90\n_cell_angle_gamma 90\nloop_\n_symmetry_equiv_pos_as_xyz\n'x, y, z'\nloop_\n_atom_site_label\n_atom_site_type_symbol\n_atom_site_fract_x\n_atom_site_fract_y\n_atom_site_fract_z\n_atom_site_U_iso_or_equiv\nNa1 Na 0.1 0.2 0.3 0.0467\nCl1 Cl 0.6 0.7 0.8 0.02\nloop_\n_atom_site_aniso_label\n_atom_site_aniso_U_11\n_atom_site_aniso_U_22\n_atom_site_aniso_U_33\n_atom_site_aniso_U_12\n_atom_site_aniso_U_13\n_atom_site_aniso_U_23\nNa1 0.01 0.04 0.09 0 0 0\n",
    );
    await expect.poll(() => atomCount(page)).toBe(2);
    await page.locator('#ell-show').check();
    // the largest U is 0.09 Å² along c: 1.5382 x 0.3 Å at 50%, 3.3682 x 0.3 Å at 99% (ORTEP)
    await expect(page.locator('#ell-out')).toContainText(
      '2 of 2 atoms drawn as ellipsoids (1 anisotropic); the largest semi-axis at 50% is 0.461 Å.',
    );
    await page.locator('#ell-prob').selectOption('0.99');
    await expect(page.locator('#ell-out')).toContainText('at 99% is 1.010 Å');
    const axe = await new AxeBuilder({ page }).include('#ell-card').analyze();
    expect(axe.violations).toEqual([]);
    await page.locator('#ell-show').uncheck();
    await expect(page.locator('#ell-out')).toHaveText('');
  });

  test('STL export: the view saves as a binary STL model, 1 angstrom to 10 mm (D-165)', async ({ page }) => {
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#btn-stl').click()]);
    expect(dl.suggestedFilename()).toMatch(/\.stl$/);
    const buf = readFileSync(await dl.path());
    const n = buf.readUInt32LE(80);
    // at least the 8 atoms, each a sphere of many triangles; 84 + 50 bytes per triangle
    expect(n).toBeGreaterThan(8 * 500);
    expect(buf.length).toBe(84 + 50 * n);
    expect(buf.subarray(0, 5).toString('latin1')).not.toBe('solid');
    const nx = buf.readFloatLE(84);
    const ny = buf.readFloatLE(88);
    const nz = buf.readFloatLE(92);
    expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 3);
    await expect(page.locator('#toast')).toContainText('triangles');
  });

  test('view controls: any rotation step, zoom steps, keys on the view, field of view, dot surfaces (D-153)', async ({
    page,
  }) => {
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    type View = {
      ortho: boolean;
      fov: number;
      orthoSize: number;
      dist: number;
      quat: number[];
      dots: number;
    };
    const view = () =>
      page.evaluate(() => (window as unknown as { VESTA: { viewState(): View } }).VESTA.viewState());
    const before = await view();
    // zoom in by 10%: the orthographic half height and the perspective distance shrink by 1 / 1.1
    await page.locator('#btn-zoom-in').click();
    let v = await view();
    expect(v.orthoSize / before.orthoSize).toBeCloseTo(1 / 1.1, 6);
    expect(v.dist / before.dist).toBeCloseTo(1 / 1.1, 6);
    await page.locator('#zoom-step').fill('50');
    await page.locator('#zoom-step').dispatchEvent('change');
    await page.locator('#btn-zoom-out').click();
    expect((await view()).orthoSize / v.orthoSize).toBeCloseTo(1.5, 6);
    // a 5 degree step: two presses about the vertical axis turn the view by 10 degrees in all (q.w = cos 5 degrees)
    await page.locator('[data-left-tab="style"]').click();
    const q0 = (await view()).quat;
    await page.locator('#step-angle').fill('5');
    await page.locator('#three-container canvas').first().focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    const q1 = (await view()).quat;
    // relative rotation q0^-1 q1 has w = q0 . q1 for unit quaternions
    const w = Math.abs(q0.reduce((s, x, i) => s + x * q1[i]!, 0));
    expect(w).toBeCloseTo(Math.cos((5 * Math.PI) / 180), 6);
    // the field of view is used only with the perspective camera
    await expect(page.locator('#persp-fov')).toBeDisabled();
    await page.locator('#chk-ortho').uncheck();
    await page.locator('#persp-fov').fill('60');
    await page.locator('#persp-fov').dispatchEvent('change');
    v = await view();
    expect(v.ortho).toBe(false);
    expect(v.fov).toBe(60);
    // dot surfaces: 120 dots around each of the 27 drawn atoms
    await page.locator('#chk-dots').check();
    await expect.poll(async () => (await view()).dots).toBe(27 * 120);
    await page.locator('#chk-dots').uncheck();
    await expect.poll(async () => (await view()).dots).toBe(0);
    const axe = await new AxeBuilder({ page }).include('#left-sidebar').include('#center-main').analyze();
    expect(axe.violations).toEqual([]);
  });

  test('atom labels: numbered per element as VESTA, one per atom or every copy, by element, kept apart (D-154)', async ({
    page,
  }) => {
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    type Info = { drawn: number; hidden: number; texts: string[] };
    const info = () =>
      page.evaluate(() => (window as unknown as { VESTA: { labelInfo(): Info } }).VESTA.labelInfo());
    await page.locator('[data-left-tab="style"]').click();
    await page.locator('#chk-labels').check();
    await expect(page.locator('#lbl-opts')).toBeVisible();
    // NiO: Ni1 to Ni4 and O1 to O4, never O5 to O8 (the old labels counted through the whole file)
    let i = await info();
    expect(i.drawn + i.hidden).toBe(27);
    expect(new Set(i.texts)).toEqual(new Set(i.texts.filter((t) => /^(Ni[1-4]|O[1-4])$/.test(t))));
    await page.locator('#lbl-copies').selectOption('one');
    await page.locator('#chk-lbl-spread').uncheck();
    i = await info();
    expect(i.hidden).toBe(0);
    expect([...i.texts].sort()).toEqual(['Ni1', 'Ni2', 'Ni3', 'Ni4', 'O1', 'O2', 'O3', 'O4']);
    await page.locator('#lbl-which').selectOption('O');
    await page.locator('#lbl-text').selectOption('number');
    i = await info();
    expect([...i.texts].sort()).toEqual(['O #5', 'O #6', 'O #7', 'O #8']);
    await page.locator('#lbl-size').fill('16');
    await page.locator('#lbl-size').dispatchEvent('change');
    await expect(page.locator('#labels-overlay .atom-label').first()).toHaveCSS('font-size', '16px');
    await expect(page.locator('#lbl-note')).toContainText('4 labels shown');
    // mirror-image copies (D-166): none in NiO (every site has an inversion centre); in Pm, the mirror image of Ga1
    await page.locator('#lbl-which').selectOption('all');
    await page.locator('#lbl-text').selectOption('site');
    await page.locator('#chk-lbl-mirror').check();
    await expect(page.locator('#lbl-note')).toContainText('No atom is a mirror-image copy');
    await page.evaluate(() =>
      (window as unknown as { VESTA: { loadText(t: string, n: string): void } }).VESTA.loadText(
        'Pm test\n1.0\n3 0 0\n0 4 0\n0 0 5\nGa O\n2 2\nDirect\n0.1 0.2 0.3\n0.1 0.8 0.3\n0.4 0 0.6\n0.7 0.5 0.1\n',
        'POSCAR_Pm',
      ),
    );
    await expect.poll(() => atomCount(page)).toBe(4);
    await expect.poll(async () => (await info()).texts.filter((t) => t.endsWith('*'))).toEqual(['Ga2*']);
    await expect(page.locator('#lbl-note')).toContainText('1 atom is a mirror-image copy (marked *)');
    // a property after the label, and labels moved by hand (D-167)
    await page.locator('#lbl-text').selectOption('moment');
    await expect.poll(async () => (await info()).texts).toContain('Ga1 0.00');
    await page.locator('#chk-lbl-mirror').uncheck();
    await page.locator('#lbl-text').selectOption('site');
    await page.locator('#chk-lbl-move').check();
    const label = page.locator('#labels-overlay .atom-label').first();
    const left = async () =>
      Number((await label.evaluate((e) => (e as HTMLElement).style.left)).replace('px', ''));
    const top = async () =>
      Number((await label.evaluate((e) => (e as HTMLElement).style.top)).replace('px', ''));
    const x0 = await left();
    const y0 = await top();
    await label.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Shift+ArrowDown');
    expect(await left()).toBeCloseTo(x0 + 4, 1);
    expect(await top()).toBeCloseTo(y0 + 16, 1);
    const box = (await label.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 30, box.y + box.height / 2 - 10, { steps: 4 });
    await page.mouse.up();
    expect(await left()).toBeCloseTo(x0 + 34, 0);
    expect(await top()).toBeCloseTo(y0 + 6, 0);
    await page.locator('#lbl-move-reset').click();
    await expect.poll(left).toBeCloseTo(x0, 1);
    const axe = await new AxeBuilder({ page }).include('#left-sidebar').analyze();
    expect(axe.violations).toEqual([]);
  });

  test('atom labels sit on their atoms and move with them while the view turns, as VESTA (D-178)', async ({
    page,
  }) => {
    await openCrystal(page);
    await expect.poll(() => atomCount(page)).toBe(8);
    await page.locator('[data-left-tab="style"]').click();
    await page.locator('#chk-labels').check();
    await expect(page.locator('#lbl-place')).toHaveValue('on');
    await expect(page.locator('#chk-lbl-spread')).not.toBeChecked();
    // each drawn label: its centre on screen less its atom's centre, px, keyed by the label
    const offsets = () =>
      page.evaluate(() => {
        const atoms = (
          window as unknown as { VESTA: { labelInfo(): { atoms: Record<string, [number, number]> } } }
        ).VESTA.labelInfo().atoms;
        const box = document.getElementById('labels-overlay')!.getBoundingClientRect();
        const out: Record<string, [number, number]> = {};
        document.querySelectorAll<HTMLElement>('#labels-overlay .atom-label').forEach((el) => {
          const r = el.getBoundingClientRect();
          const a = atoms[el.dataset.key!]!;
          out[el.dataset.key!] = [
            r.left + r.width / 2 - box.left - a[0],
            r.top + r.height / 2 - box.top - a[1],
          ];
        });
        return out;
      });
    const quat = () =>
      page.evaluate(
        () => (window as unknown as { VESTA: { viewState(): { quat: number[] } } }).VESTA.viewState().quat,
      );
    const q0 = await quat();
    const first = await offsets();
    // where the first atom's label is on screen
    const centre = () =>
      page.evaluate(() => {
        const r = document.querySelector<HTMLElement>('#labels-overlay .atom-label[data-key="0:0,0,0"]');
        return r ? [r.getBoundingClientRect().left, r.getBoundingClientRect().top] : null;
      });
    const start = await centre();
    expect(start).not.toBeNull();
    expect(Object.keys(first).length).toBe(27);
    const canvas = (await page.locator('#three-container canvas').first().boundingBox())!;
    const cx = canvas.x + canvas.width / 2;
    const cy = canvas.y + canvas.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let k = 1; k <= 6; k++) {
      await page.mouse.move(cx + 25 * k, cy + 12 * k);
      const now = await offsets();
      expect(Object.keys(now).length).toBeGreaterThan(0);
      for (const [dx, dy] of Object.values(now)) {
        // the label's centre is its atom's centre, frame after frame: no side to hop to, nothing to shake
        expect(Math.abs(dx)).toBeLessThan(1);
        expect(Math.abs(dy)).toBeLessThan(1);
      }
      // no label is left out and brought back as atoms pass each other
      const info = await page.evaluate(
        () => (window as unknown as { VESTA: { labelInfo(): { hidden: number } } }).VESTA.labelInfo().hidden,
      );
      expect(info).toBe(0);
    }
    await page.mouse.up();
    // the view did turn, and the labels went with their atoms
    const q1 = await quat();
    expect(Math.abs(q0.reduce((d, x, i) => d + x * q1[i]!, 0))).toBeLessThan(0.99);
    const end = await centre();
    expect(end).not.toBeNull();
    expect(Math.hypot(end![0]! - start![0]!, end![1]! - start![1]!)).toBeGreaterThan(5);
    // beside the atom is still there, a label box past the ball's edge
    await page.locator('#lbl-place').selectOption('beside');
    const beside = await offsets();
    expect(Object.values(beside).every(([dx]) => dx > 5)).toBe(true);
    const axe = await new AxeBuilder({ page }).include('#left-sidebar').analyze();
    expect(axe.violations).toEqual([]);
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
    // The spin surfaces coloured by the charge density of a second file (D-159).
    await page.locator('#vol-tint-file').setInputFiles('tests/reference/volumetric/CHGCAR_spin');
    await expect(page.locator('#vol-tint-out')).toContainText(
      'Coloured by the charge density of CHGCAR_spin',
    );
    await page.locator('#vol-tint-clear').click();
    await expect(page.locator('#vol-tint-out')).toHaveText('');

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

    // Charge per atom (D-158): the Bader and Voronoi parts add up to the electrons in the cell.
    await page.locator('#vol-field').selectOption('0');
    const cellTotal = /Electrons in the cell:?\s*([-0-9.]+)/.exec(
      (await page.locator('#vol-total').textContent())!,
    )![1]!;
    await page.locator('#vol-part-go').click();
    await expect(page.locator('#vol-part-out')).toContainText(`Sum ${cellTotal} e over 2 atoms (Bader)`);
    await expect(page.locator('#vol-part-out tbody tr')).toHaveCount(2);
    await expect(page.locator('#vol-part-out tbody tr').first()).toContainText('Ti1');
    await page.locator('#vol-part-method').selectOption('voronoi');
    await page.locator('#vol-part-go').click();
    await expect(page.locator('#vol-part-out')).toContainText(`Sum ${cellTotal} e over 2 atoms (Voronoi)`);
    // the per-atom values are offered to the atom labels (D-167)
    await expect(page.locator('#vol-part-out')).toContainText(
      'The atom labels (Style tab, Label text) can show these.',
    );
    await expect(page.locator('#lbl-text option[value="value"]')).toBeEnabled();
    expect((await new AxeBuilder({ page }).include('#vol-part-card').analyze()).violations).toEqual([]);

    // Subtracting the same file leaves nothing: 0 electrons in the difference (D-155). Field 0 is the charge.
    await page.locator('#vol-field').selectOption('0');
    await page.locator('#vol-file2').setInputFiles('tests/reference/volumetric/CHGCAR_spin');
    await expect(page.locator('#vol-op-out')).toContainText(
      'Done: Charge density of CHGCAR_spin minus CHGCAR_spin',
    );
    await expect(page.locator('#vol-total')).toContainText('over the cell: 0.0000 electrons');
    // the difference saved as a VASP file and as a cube file (D-160)
    let dl = page.waitForEvent('download');
    await page.locator('#vol-save-go').click();
    let file = await dl;
    expect(file.suggestedFilename()).toBe('CHGCAR_spin_combined.vasp');
    expect(readFileSync((await file.path())!, 'utf8')).toContain('\n 6 5 16\n');
    await page.locator('#vol-save-fmt').selectOption('cube');
    dl = page.waitForEvent('download');
    await page.locator('#vol-save-go').click();
    file = await dl;
    expect(file.suggestedFilename()).toBe('CHGCAR_spin_combined.cube');
    await expect(page.locator('#vol-save-out')).toContainText('Saved CHGCAR_spin_combined.cube');
    // adding a file instead of subtracting it
    await page.locator('#vol-op').selectOption('1');
    await page.locator('#vol-file2').setInputFiles('tests/reference/volumetric/CHGCAR_spin');
    await expect(page.locator('#vol-op-out')).toContainText('plus CHGCAR_spin');

    // A LOCPOT through the toolbar's Open goes to the Volume tab too.
    await page.locator('#file-input').setInputFiles('tests/reference/volumetric/LOCPOT_slab');
    await expect(page.locator('#vol-info')).toContainText('local potential');
    await expect(page.locator('#vol-total')).toContainText('eV');
    await expect(page.locator('#vol-int-go')).toBeDisabled();
    expect(await overflow(page)).toBe(0);
  });
});
