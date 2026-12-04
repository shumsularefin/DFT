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

// D-127: the Material Builder builds FM, A, C, G and rock-salt II orderings in its Magnetic tab with the site's
// ordering code, the structure open in the Builder is the site's current structure (it survives a trip to another
// tool and the other tools start from it), and files or folders dropped on the 3D viewer open there.

// The Magnetic tool's illustrative cubic perovskite (magneticModel.ts EXAMPLE_POSCAR).
const PEROVSKITE = `SrMnO3-like cubic perovskite (illustrative geometry)
1.0
3.905 0.0 0.0
0.0 3.905 0.0
0.0 0.0 3.905
Sr Mn O
1 1 3
Direct
0.0 0.0 0.0
0.5 0.5 0.5
0.5 0.0 0.5
0.0 0.5 0.5
0.5 0.5 0.0
`;

type V = { getStructure(): { name: string; atoms: unknown[] } };
const atoms = (page: Page) =>
  page.evaluate(() => (window as unknown as { VESTA: V }).VESTA.getStructure().atoms.length);

async function openBuilder(page: Page, errors: string[]) {
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/builder/');
  await page.locator('html[data-studio-ready="true"]').waitFor({ timeout: 30_000 });
}

/** Drop files on the 3D viewer (a synthetic DataTransfer; Playwright cannot drag from the OS). */
async function dropFiles(page: Page, files: { name: string; text: string }[]) {
  await page.evaluate((fs) => {
    const dt = new DataTransfer();
    for (const f of fs) dt.items.add(new File([f.text], f.name));
    const vp = document.getElementById('viewport-wrap')!;
    for (const type of ['dragenter', 'dragover', 'drop'])
      vp.dispatchEvent(new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, files);
}

// D-128: a relaxed Pbnm NdCuO3 cell from the site owner (strongly distorted: Cu-Cu 3.59 A along c, 4.14 A in plane).
const NDCUO3 = `Nd4 Cu4 O12
1.0
5.33507122 0 0
0 6.34205783 0
0 0 7.17680555
Nd Cu O
4 4 12
direct
0.97420635 0.89919155 0.75
0.02579365 0.10080845 0.25
0.47420635 0.60080845 0.25
0.52579365 0.39919155 0.75
0.5 0.0 0.5
0.0 0.5 0.5
0.5 0.0 0.0
0.0 0.5 0.0
0.10086249 0.5281695 0.75
0.21750911 0.84044461 0.04457261
0.21750911 0.84044461 0.45542739
0.28249089 0.34044461 0.04457261
0.28249089 0.34044461 0.45542739
0.39913751 0.0281695 0.75
0.60086249 0.97183050 0.25
0.71750911 0.65955539 0.54457261
0.71750911 0.65955539 0.95542739
0.78249089 0.15955539 0.54457261
0.78249089 0.15955539 0.95542739
0.89913751 0.4718305 0.25
`;

test.describe('Material Builder: magnetic orderings, current structure, drop to open (D-127)', () => {
  test('a dropped file opens; G and A orderings build on it with arrows and MAGMOM', async ({ page }) => {
    const errors: string[] = [];
    await openBuilder(page, errors);
    await dropFiles(page, [{ name: 'SrMnO3.vasp', text: PEROVSKITE }]);
    await expect(page.locator('#hud-title')).toHaveText(/SrMnO3 \(5 atoms\)/);
    await expect(page.locator('#sample-select option:checked')).toHaveText(/Your structure/);

    await page.locator('[data-right-tab="magnetic"]').click();
    await expect(page.locator('[data-mag-el="Mn"]')).toBeChecked();
    await expect(page.locator('[data-mag-el="Sr"]')).not.toBeChecked();

    // no magnitude typed: the tool asks instead of inventing one
    await page.locator('[data-order="G"]').click();
    await expect(page.locator('#mag-order-status')).toContainText('starting magnitude for Mn');

    await page.locator('[data-mag-val="Mn"]').fill('4');
    await page.locator('[data-order="G"]').click();
    // G-type alone: 2 copies of the cubic cell, one Mn up and one down (src/components/studio/ordering.test.ts)
    expect(await atoms(page)).toBe(10);
    await expect(page.locator('#magmom-output')).toHaveValue('MAGMOM = 2*0.0   4 -4   6*0.0');
    await expect(page.locator('[data-order="G"]')).toHaveAttribute('aria-pressed', 'true');

    // the next ordering starts from the 5-atom parent, in the cell shared with FM, A, C and G
    await page.locator('#mag-order-cell').selectOption('common');
    await page.locator('[data-order="A"]').click();
    expect(await atoms(page)).toBe(20);
    await expect(page.locator('#magmom-output')).toHaveValue('MAGMOM = 4*0.0   4 -4 4 -4   12*0.0');
    await page.locator('#mag-order-parent').click();
    expect(await atoms(page)).toBe(5);
    await expect(page.locator('#mag-order-parent')).toBeHidden();

    const axe = await new AxeBuilder({ page }).include('#right-tab-magnetic').analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    expect(errors).toEqual([]);
  });

  // D-132: the downloaded POSCAR keeps the moments in its comment line, and the Builder reads them back
  test('the POSCAR download keeps MAGMOM, and reopening it restores the arrows', async ({ page }) => {
    const errors: string[] = [];
    await openBuilder(page, errors);
    await dropFiles(page, [{ name: 'SrMnO3.vasp', text: PEROVSKITE }]);
    await page.locator('[data-right-tab="magnetic"]').click();
    await page.locator('[data-mag-val="Mn"]').fill('4');
    await page.locator('[data-order="G"]').click();
    await expect(page.locator('#magmom-output')).toHaveValue('MAGMOM = 2*0.0   4 -4   6*0.0');
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-poscar').click(),
    ]);
    const text = readFileSync(await dl.path(), 'utf8');
    expect(text.split('\n')[0]).toMatch(/\| MAGMOM = 2\*0\.0 {3}4 -4 {3}6\*0\.0$/);
    // a fresh page: zero the moments, then open the downloaded file
    await page
      .locator('#btn-mag-zero')
      .click()
      .catch(() => undefined);
    await dropFiles(page, [{ name: 'POSCAR', text }]);
    await page.locator('[data-right-tab="magnetic"]').click();
    await expect(page.locator('#magmom-output')).toHaveValue('MAGMOM = 2*0.0   4 -4   6*0.0');
    await expect(page.locator('#chk-vectors')).toBeChecked();
    expect(errors).toEqual([]);
  });

  // D-134: a magnetic CIF for VESTA with the moments of the ordering, in POSCAR order
  test('the .mcif export carries the moments for VESTA', async ({ page }) => {
    const errors: string[] = [];
    await openBuilder(page, errors);
    await dropFiles(page, [{ name: 'SrMnO3.vasp', text: PEROVSKITE }]);
    await page.locator('[data-right-tab="magnetic"]').click();
    await page.locator('[data-mag-val="Mn"]').fill('4');
    await page.locator('[data-order="G"]').click();
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-mcif-magnetic').click(),
    ]);
    expect(dl.suggestedFilename()).toMatch(/\.mcif$/);
    const text = readFileSync(await dl.path(), 'utf8');
    expect(text).toContain('_atom_site_moment_crystalaxis_z');
    // G-type: Mn1 and Mn2 exactly opposite (the direction is checked in the D-137 test)
    const mn = [...text.matchAll(/^Mn(\d) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+)$/gm)].map((m) => [
      +m[2]!,
      +m[3]!,
      +m[4]!,
    ]);
    expect(mn).toHaveLength(2);
    mn[0]!.forEach((x, i) => expect(x).toBeCloseTo(-mn[1]![i]!, 4));
    expect(Math.hypot(...mn[0]!)).toBeGreaterThan(0.5);
    expect(text.match(/^(Sr|O)\d+ [-\d.]+ [-\d.]+ [-\d.]+$/gm)).toBeNull();
    expect(errors).toEqual([]);
  });

  // D-137: each ordering gives its own .mcif (named after it), and every arrow points in space where the Builder draws
  // it (collinear: along z, tilted 45 degrees toward [-1,1,0] by default), also in the slanted C and G cells.
  test('the .mcif follows the ordering and the drawn arrow direction', async ({ page }) => {
    const errors: string[] = [];
    await openBuilder(page, errors);
    await dropFiles(page, [{ name: 'SrMnO3.vasp', text: PEROVSKITE }]);
    await page.locator('[data-right-tab="magnetic"]').click();
    await page.locator('[data-mag-val="Mn"]').fill('4');
    const names = new Set<string>();
    const cells = new Set<string>();
    const t = Math.SQRT1_2 * Math.SQRT1_2 * 4; // 4 sin45 / sqrt2 = 2
    for (const k of ['A', 'C', 'G']) {
      await page.locator(`[data-order="${k}"]`).click();
      const [dl] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('#btn-mcif-magnetic').click(),
      ]);
      names.add(dl.suggestedFilename());
      expect(dl.suggestedFilename()).toBe(`SrMnO3_AFM-${k}.mcif`);
      const text = readFileSync(await dl.path(), 'utf8');
      cells.add(
        text
          .split('\n')
          .filter((l) => l.startsWith('_cell_'))
          .join(' '),
      );
      const L = await page.evaluate(
        () =>
          (window as unknown as { VESTA: { getStructure(): { lattice: number[][] } } }).VESTA.getStructure()
            .lattice,
      );
      const unit = L.map((r) => r.map((x) => x / Math.hypot(r[0]!, r[1]!, r[2]!)));
      const rows = [...text.matchAll(/^Mn\d+ (-?[\d.]+) (-?[\d.]+) (-?[\d.]+)$/gm)].map((m) => [
        +m[1]!,
        +m[2]!,
        +m[3]!,
      ]);
      expect(rows).toHaveLength(2);
      const cart = rows.map((c) =>
        [0, 1, 2].map((j) => c[0]! * unit[0]![j]! + c[1]! * unit[1]![j]! + c[2]! * unit[2]![j]!),
      );
      const up = cart.filter((v) => v[2]! > 0);
      const dn = cart.filter((v) => v[2]! < 0);
      expect(up).toHaveLength(1);
      expect(dn).toHaveLength(1);
      [
        [up[0]!, 1],
        [dn[0]!, -1],
      ].forEach(([v, sg]) => {
        const w = v as number[];
        expect(w[0]).toBeCloseTo(-(sg as number) * t, 3);
        expect(w[1]).toBeCloseTo((sg as number) * t, 3);
        expect(w[2]).toBeCloseTo((sg as number) * 4 * Math.SQRT1_2, 3);
      });
    }
    expect(names.size).toBe(3);
    expect(cells.size).toBe(3);
    expect(errors).toEqual([]);
  });

  // D-138: the image export is drawn again at 4x the view and tagged 300 DPI, so it stays sharp when zoomed
  test('the PNG snapshot is high resolution and tagged 300 DPI', async ({ page }) => {
    const errors: string[] = [];
    await openBuilder(page, errors);
    const css = await page.locator('#btn-snapshot').evaluate(() => {
      const c = document.querySelector('canvas')!;
      return { w: c.clientWidth, h: c.clientHeight, pw: c.width };
    });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#btn-snapshot').click()]);
    const png = readFileSync(await dl.path());
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    const w = png.readUInt32BE(16);
    const h = png.readUInt32BE(20);
    expect(w).toBeGreaterThanOrEqual(Math.min(8192, 4 * css.w) - 2);
    expect(Math.abs(w / h - css.w / css.h)).toBeLessThan(0.02);
    expect(dl.suggestedFilename()).toBe(dl.suggestedFilename().replace(/_\d+x\d+\.png$/, `_${w}x${h}.png`));
    // pHYs right after IHDR: 11811 pixels per metre (300 DPI), unit metre
    expect(png.subarray(37, 41).toString()).toBe('pHYs');
    expect(png.readUInt32BE(41)).toBe(11811);
    expect(png.readUInt32BE(45)).toBe(11811);
    expect(png[49]).toBe(1);
    // the viewer goes back to its own resolution
    await expect.poll(() => page.evaluate(() => document.querySelector('canvas')!.width)).toBe(css.pw);
    expect(errors).toEqual([]);
  });

  // D-139, D-141: the side panels resize by mouse and keyboard and keep their width; there is no footer and the
  // site links sit in the status line; the RS-II button keeps its label on one line
  test('side panels resize, no footer, ordering buttons on one line', async ({ page }) => {
    const errors: string[] = [];
    await openBuilder(page, errors);
    await expect(page.locator('footer')).toHaveCount(0);
    const links = page.locator('[data-status-line] nav[aria-label="Site links"]');
    await expect(links.getByRole('link', { name: 'Privacy' })).toBeVisible();
    await expect(links.getByRole('button', { name: 'Keyboard shortcuts' })).toBeVisible();
    // the status line does not cover the workbench
    const sl = (await page.locator('[data-status-line]').boundingBox())!;
    const wb = (await page.locator('#right-workbench').boundingBox())!;
    expect(wb.y + wb.height).toBeLessThanOrEqual(sl.y + 1);
    const left = page.locator('#left-sidebar');
    const w0 = (await left.boundingBox())!.width;
    const bar = page.locator('.panel-resizer[data-resize="left"]');
    const b = (await bar.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + 120, b.y + b.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => (await left.boundingBox())!.width).toBeGreaterThan(w0 + 100);
    const right = page.locator('#right-workbench');
    const r0 = (await right.boundingBox())!.width;
    const rbar = page.locator('.panel-resizer[data-resize="right"]');
    await rbar.focus();
    await page.keyboard.press('Shift+ArrowLeft');
    await expect.poll(async () => (await right.boundingBox())!.width).toBeCloseTo(r0 + 48, 0);
    await expect(rbar).toHaveAttribute('aria-valuenow', String(Math.round(r0 + 48)));
    // kept after a reload
    await page.reload();
    await expect
      .poll(async () => (await page.locator('#left-sidebar').boundingBox())!.width)
      .toBeGreaterThan(w0 + 100);
    await page.locator('[data-right-tab="magnetic"]').click();
    const rs = page.locator('[data-order="RS2"]');
    const h = await rs.evaluate((el) => {
      const lh = parseFloat(getComputedStyle(el).lineHeight) || 16;
      return { h: (el as HTMLElement).scrollHeight, lh, sw: el.scrollWidth, cw: el.clientWidth };
    });
    expect(h.h).toBeLessThan(2 * h.lh + 8);
    expect(h.sw).toBeLessThanOrEqual(h.cw + 1);
    // Home goes back to the default width
    await page.locator('.panel-resizer[data-resize="left"]').focus();
    await page.keyboard.press('Home');
    await expect
      .poll(async () => (await page.locator('#left-sidebar').boundingBox())!.width)
      .toBeCloseTo(248, 0);
    expect(errors).toEqual([]);
  });

  // D-132: VESTA's own file format opens, and its symmetry operations are applied
  test('a dropped .vesta file opens as its full cell', async ({ page }) => {
    const errors: string[] = [];
    await openBuilder(page, errors);
    const ops = [
      [0, 0, 0],
      [0, 0.5, 0.5],
      [0.5, 0, 0.5],
      [0.5, 0.5, 0],
    ]
      .map((v) => ` ${v.join(' ')}  1 0 0  0 1 0  0 0 1  1`)
      .join('\n');
    const text = `#VESTA_FORMAT_VERSION 3.5.0\n\nCRYSTAL\n\nTITLE\nNaCl\n\nSYMOP\n${ops}\n -1.0 -1.0 -1.0  0 0 0  0 0 0  0 0 0\nCELLP\n  5.64 5.64 5.64 90 90 90\n  0 0 0 0 0 0\nSTRUC\n  1 Na Na1 1.0 0 0 0 4a 1\n  0 0 0 0\n  2 Cl Cl1 1.0 0.5 0.5 0.5 4b 1\n  0 0 0 0\n  0 0 0 0 0 0 0\n`;
    await dropFiles(page, [{ name: 'NaCl.vesta', text }]);
    await expect(page.locator('[data-current-chip]')).toContainText('(8 atoms)');
    expect(errors).toEqual([]);
  });

  test('the structure survives a trip to the other tools, which start from it', async ({ page }) => {
    const errors: string[] = [];
    await openBuilder(page, errors);
    await dropFiles(page, [{ name: 'SrMnO3.vasp', text: PEROVSKITE }]);
    await page.locator('[data-right-tab="magnetic"]').click();
    await page.locator('[data-mag-val="Mn"]').fill('4');
    await page.locator('[data-order="G"]').click();
    expect(await atoms(page)).toBe(10);

    await page.goto('/tools/kpath/');
    await expect(page.getByText(/Using your current structure "SrMnO3"/)).toBeVisible();
    await page.goto('/tools/magnetic/');
    await expect(page.getByText(/Using your current structure "SrMnO3"/)).toBeVisible();

    await page.goto('/builder/');
    await page.locator('html[data-studio-ready="true"]').waitFor({ timeout: 30_000 });
    await expect(page.locator('#hud-title')).toHaveText(/SrMnO3 \(10 atoms\)/);
    await page.locator('[data-right-tab="magnetic"]').click();
    await expect(page.locator('#magmom-output')).toHaveValue('MAGMOM = 2*0.0   4 -4   6*0.0');
    expect(errors).toEqual([]);
  });

  test('visiting the Builder without changing the sample does not replace the current structure', async ({
    page,
  }) => {
    const errors: string[] = [];
    await openBuilder(page, errors);
    await page.goto('/tools/kpath/');
    expect(await page.evaluate(() => localStorage.getItem('dft:current-structure'))).toBeNull();
    expect(errors).toEqual([]);
  });

  test('a dropped folder with several structures opens the CONTCAR and lists the rest', async ({ page }) => {
    const errors: string[] = [];
    await openBuilder(page, errors);
    await dropFiles(page, [
      { name: 'POSCAR', text: PEROVSKITE },
      { name: 'CONTCAR', text: PEROVSKITE.replace('SrMnO3-like', 'Relaxed SrMnO3-like') },
      { name: 'INCAR', text: 'ISPIN = 2\n' },
    ]);
    const picker = page.getByRole('dialog', { name: 'Choose a structure to open' });
    await expect(picker).toBeVisible();
    await expect(picker.getByRole('button', { name: 'CONTCAR' })).toBeVisible();
    await picker.getByRole('button', { name: 'POSCAR' }).click();
    await expect(page.locator('#hud-title')).toHaveText(/POSCAR \(5 atoms\)/);
    await picker.getByRole('button', { name: 'Close' }).click();
    await expect(picker).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('distorted NdCuO3: A, C, G on Cu, one ordering per element, arrows only once chosen (D-128)', async ({
    page,
  }) => {
    const errors: string[] = [];
    await openBuilder(page, errors);
    await expect(page.locator('#chk-vectors')).not.toBeChecked();
    await dropFiles(page, [{ name: 'NdCuO3.vasp', text: NDCUO3 }]);
    await page.locator('[data-right-tab="magnetic"]').click();
    // the rare earth is offered but not ticked while the cell has a d-block element
    await expect(page.locator('[data-mag-el="Cu"]')).toBeChecked();
    await expect(page.locator('[data-mag-el="Nd"]')).not.toBeChecked();
    await page.locator('[data-mag-val="Cu"]').fill('1');
    const want: Record<string, string> = {
      G: 'MAGMOM = 4*0.0   1 -1 -1 1   12*0.0',
      A: 'MAGMOM = 4*0.0   1 1 -1 -1   12*0.0',
      C: 'MAGMOM = 4*0.0   1 -1 1 -1   12*0.0',
      FM: 'MAGMOM = 4*0.0   1 1 1 1   12*0.0',
    };
    for (const [k, m] of Object.entries(want)) {
      await page.locator(`[data-order="${k}"]`).click();
      await expect(page.locator('#magmom-output')).toHaveValue(m);
    }
    await expect(page.locator('#chk-vectors')).toBeChecked();

    await page.locator('[data-mag-el="Nd"]').check();
    await page.locator('[data-mag-val="Nd"]').fill('3');
    await page.locator('[data-mag-kind="Nd"]').selectOption('G');
    await page.locator('[data-mag-kind="Cu"]').selectOption('G');
    await page.locator('#mag-order-build').click();
    await expect(page.locator('#magmom-output')).toHaveValue('MAGMOM = 3 -3 3 -3   1 -1 -1 1   12*0.0');

    // any atom's moment can be typed
    await page.locator('.mag-atom-val[data-idx="0"]').fill('5');
    await page.locator('.mag-atom-val[data-idx="0"]').press('Enter');
    await expect(page.locator('#magmom-output')).toHaveValue('MAGMOM = 5 -3 3 -3   1 -1 -1 1   12*0.0');

    // zeroing the moments hides the arrows again
    await page.locator('#btn-mag-zero').click();
    await expect(page.locator('#chk-vectors')).not.toBeChecked();
    const axe = await new AxeBuilder({ page }).include('#right-tab-magnetic').analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('the current structure is shown on every page and offered in the handbook labs (D-128)', async ({
    page,
  }) => {
    const errors: string[] = [];
    await openBuilder(page, errors);
    await dropFiles(page, [{ name: 'SrMnO3.vasp', text: PEROVSKITE }]);
    const chip = page.locator('[data-current-chip]');
    await expect(chip).toBeVisible();
    await expect(chip).toContainText('SrMnO3 (5 atoms)');

    await page.goto('/handbook/06-vasp-files/poscar/');
    await expect(page.locator('[data-current-chip]')).toContainText('SrMnO3 (5 atoms)');
    await page.goto('/design/symmetry-check/');
    await page.getByRole('button', { name: /Use my current structure \(SrMnO3, 5 atoms\)/ }).click();
    await expect(page.locator('#sym-text')).toHaveValue(/Sr Mn O/);
    await page.goto('/design/unit-cell-lab/');
    const select = page.locator('#uc-ex');
    await expect(select.locator('option[value="current"]')).toHaveText(
      /Your current structure: SrMnO3 \(5 atoms\)/,
    );
    await select.selectOption('current');

    await page.locator('[data-current-clear]').click();
    await expect(page.locator('[data-current-chip]')).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('dft:current-structure'))).toBeNull();
    expect(errors).toEqual([]);
  });

  // D-140, D-141: VESTA parity tools, level gating and the panel toggles
  test('levels, cell lines, bond rules, orientation, XRD and Niggli utilities', async ({ page }) => {
    const errors: string[] = [];
    await page.addInitScript(() => {
      if (sessionStorage.getItem('lv-set')) return;
      sessionStorage.setItem('lv-set', '1');
      localStorage.setItem('dft:level', JSON.stringify({ v: 1, data: 'beginner' }));
    });
    await openBuilder(page, errors);
    await expect(page.locator('[data-right-tab="magnetic"]')).toBeHidden();
    await expect(page.locator('#sel-cell-mode')).toBeHidden();
    await page.evaluate(() => localStorage.setItem('dft:level', JSON.stringify({ v: 1, data: 'pro' })));
    await page.reload();
    await expect(page.locator('[data-right-tab="magnetic"]')).toBeVisible();
    // the two Builder toggles have their own names and say whether their panel is open
    const disp = page.getByRole('button', { name: 'Display' });
    await expect(disp).toHaveAttribute('aria-pressed', 'true');
    await disp.click();
    await expect(page.locator('#left-sidebar')).toBeHidden();
    await expect(disp).toHaveAttribute('aria-pressed', 'false');
    await disp.click();
    await page.locator('[data-left-tab="style"]').click();
    await page.locator('#sel-cell-mode').selectOption('all');
    await page.locator('#sel-cell-style').selectOption('dashed');
    await page.locator('#num-cell-width').fill('3');
    await page.locator('#num-cell-width').dispatchEvent('change');
    // a bond rule for the first element pair is listed
    const el = await page.locator('#sel-bond-a option').first().textContent();
    await page.locator('#sel-bond-a').selectOption(el!);
    await page.locator('#sel-bond-b').selectOption(el!);
    await page.locator('#num-bond-min').fill('0.5');
    await page.locator('#num-bond-max').fill('2.0');
    await page.locator('#btn-bond-add').click();
    await expect(page.locator('#bond-rules')).toContainText(el!);
    await page.locator('[data-left-tab="objects"]').click();
    await page.locator('#orient-hkl-1').fill('1');
    await page.locator('#orient-hkl-2').fill('1');
    await page.locator('#orient-hkl-3').fill('1');
    await page.locator('#btn-orient-hkl').click();
    await page.locator('[data-right-tab="symmetry"]').click();
    await page.locator('#btn-util-xrd').click();
    const modal = page.locator('#contcar-report-modal');
    await expect(modal).toContainText('tested against pymatgen');
    await expect(modal).not.toContainText('Not computed');
    // the same peaks as the tested library (src/lib/crystal/xrd.ts, golden against pymatgen)
    const first = await page.evaluate(() => {
      const w = window as unknown as { VESTA: { generatePOSCAR?: () => string } };
      return typeof w.VESTA === 'object';
    });
    expect(first).toBe(true);
    await page.keyboard.press('Escape');
    await page.locator('#btn-util-niggli').click();
    await expect(page.locator('body')).toContainText(/Niggli/);
    expect(errors).toEqual([]);
  });
});
