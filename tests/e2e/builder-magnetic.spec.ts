import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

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
});
