import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { strFromU8, unzipSync } from 'fflate';

// BUILDER_LEVEL: most Builder controls are Intermediate or Pro (D-141); run these specs at Pro unless a test sets a level.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('dft:level'))
      localStorage.setItem('dft:level', JSON.stringify({ v: 1, data: 'pro' }));
  });
});

const URL = '/tools/magnetic/';
const kp = JSON.parse(readFileSync('tests/reference/kpaths.json', 'utf8')).structures as Record<
  string,
  { input: { lattice_rows: number[][]; frac_coords: number[][]; atomic_numbers: number[] } }
>;
const mag = JSON.parse(readFileSync('tests/reference/magnetic_reference.json', 'utf8')) as {
  orderings: Record<
    string,
    {
      magnetic_element: string;
      axis: string;
      cases: Record<
        string,
        { minimal_det: number; minimal_cell: { n_atoms: number; n_up: number; n_down: number } }
      >;
    }
  >;
  common_supercell: Record<string, { det: number }>;
  enumeration: Record<string, { n_classes: number; n_magnetic: number }>;
};
const Z: Record<number, string> = {
  8: 'O',
  22: 'Ti',
  38: 'Sr',
  29: 'Cu',
  57: 'La',
  39: 'Y',
  20: 'Ca',
  12: 'Mg',
  25: 'Mn',
  11: 'Na',
};

/** A POSCAR for a golden fixture, written here with no code from src/. */
function poscar(name: string): string {
  const d = kp[name]!.input;
  const sym = d.atomic_numbers.map((z) => Z[z] ?? `X${z}`);
  const order = [...new Set(sym)];
  const idx = order.flatMap((s) => sym.flatMap((x, i) => (x === s ? [i] : [])));
  return [
    name,
    '1.0',
    ...d.lattice_rows.map((r) => r.map((x) => x.toFixed(10)).join(' ')),
    order.join(' '),
    order.map((s) => sym.filter((x) => x === s).length).join(' '),
    'Direct',
    ...idx.map((i) => d.frac_coords[i]!.map((x) => x.toFixed(10)).join(' ')),
    '',
  ].join('\n');
}

async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations).toEqual([]);
}

async function load(page: Page, name: string, element: string, moment = '4') {
  await page.goto(URL);
  await page.waitForFunction(() => document.querySelectorAll('astro-island[ssr]').length === 0);
  await page.getByLabel('Paste a POSCAR or CIF, or choose a file').fill(poscar(name));
  await expect(page.getByLabel(`Starting moment for ${element} (μB)`)).toBeVisible();
  await page.getByLabel(`Starting moment for ${element} (μB)`).fill(moment);
}

const STO = 'cubic_perovskite_SrTiO3';
const PNMA = 'pnma_perovskite_like';

test.describe('magnetic tool', () => {
  test('G-type in the smallest cell: golden atom count, one up and one down magnetic site', async ({
    page,
  }) => {
    const g = mag.orderings[STO]!;
    await load(page, STO, g.magnetic_element);
    await page.getByLabel('Smallest cell per ordering').check();
    await page.getByLabel('Show the files of').selectOption({ label: 'G-type antiferromagnetic' });
    const t = page.getByRole('region', { name: 'What was computed' });
    const c = g.cases.G!.minimal_cell;
    await expect(t).toContainText(`Cell: ${c.n_atoms} atoms`);
    await expect(t).toContainText(`(${c.n_up} up, ${c.n_down} down)`);
    await expect(page.getByTestId('magmom')).toBeVisible();
  });

  test('one common cell by default: every POSCAR has the same lattice and atom order, MAGMOM matches the golden counts', async ({
    page,
  }) => {
    const g = mag.orderings[STO]!;
    await load(page, STO, g.magnetic_element);
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download all' }).click(),
    ]);
    const path = await dl.path();
    const z = unzipSync(new Uint8Array(readFileSync(path!)));
    const det = mag.common_supercell[STO]!.det;
    const natoms = kp[STO]!.input.atomic_numbers.length * det;
    const kinds = ['FM', 'A', 'C', 'G'];
    const lat = kinds.map((k) => strFromU8(z[`${k}/POSCAR`]!).split('\n').slice(2, 8).join('\n'));
    for (const l of lat) expect(l).toBe(lat[0]);
    for (const k of kinds) {
      const inc = strFromU8(z[`${k}/INCAR`]!);
      const line = inc.split('\n').find((l) => l.startsWith('MAGMOM'))!;
      const vals = line
        .split('=')[1]!
        .split(/[!#]/)[0]!
        .trim()
        .split(/\s+/)
        .flatMap((t) => {
          const m = /^(\d+)\*(.+)$/.exec(t);
          return m ? Array(Number(m[1])).fill(Number(m[2])) : [Number(t)];
        });
      expect(vals.length).toBe(natoms);
      const up = vals.filter((v) => v > 0).length;
      const down = vals.filter((v) => v < 0).length;
      if (k === 'FM') expect(down).toBe(0);
      else expect(up).toBe(down);
      const nMag = kp[STO]!.input.atomic_numbers.filter((z) => Z[z] === g.magnetic_element).length;
      expect(up + down).toBe(nMag * det);
    }
    expect(Object.keys(z)).toContain('README.md');
    expect(strFromU8(z['README.md']!)).toContain('same cell and the same atom order');
    expect(strFromU8(z['make_potcar.sh']!)).not.toMatch(/ENMAX|VRHFIN/);
  });

  test('smallest cell per ordering says the k-meshes need separate convergence', async ({ page }) => {
    await load(page, STO, mag.orderings[STO]!.magnetic_element);
    await page.getByLabel('Smallest cell per ordering').check();
    await expect(page.getByText('k-meshes then need separate convergence')).toBeVisible();
  });

  test('Pnma fixture: A-type picks the long axis', async ({ page }) => {
    const g = mag.orderings[PNMA]!;
    await load(page, PNMA, g.magnetic_element);
    await expect(page.getByText(`longest lattice vector (${g.axis[0]})`)).toBeVisible();
    await page.getByLabel('Show the files of').selectOption({ label: 'A-type antiferromagnetic' });
    await expect(page.getByRole('region', { name: 'What was computed' })).toContainText('atoms');
  });

  // D-131: the owner's relaxed Pbnm NdCuO3. Cu alone is suggested, its moment is filled in, and A, C, G all give a
  // MAGMOM; ticking Nd orders each element on its own sublattice instead of failing.
  test('NdCuO3: Cu orderings work at once, and Nd plus Cu builds per element', async ({ page }) => {
    await page.goto(URL);
    await page.locator('textarea').first().fill(`Nd4 Cu4 O12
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
`);
    const out = page.locator('section[aria-labelledby="mg-out"]');
    await expect(page.getByRole('checkbox', { name: 'Nd', exact: true })).not.toBeChecked();
    const pick = page.getByLabel('Show the files of');
    await pick.selectOption({ label: 'G-type antiferromagnetic' });
    await expect(out).toContainText('4*0.0 0.6 2*-0.6 0.6 12*0.0');
    await pick.selectOption({ label: 'A-type antiferromagnetic' });
    await expect(out).toContainText('4*0.0 2*0.6 2*-0.6 12*0.0');
    await pick.selectOption({ label: 'C-type antiferromagnetic' });
    await expect(out).toContainText('4*0.0 0.6 -0.6 0.6 -0.6 12*0.0');
    await page.getByRole('checkbox', { name: 'Nd', exact: true }).check();
    await pick.selectOption({ label: 'G-type antiferromagnetic' });
    await expect(out).toContainText('Each element is ordered on its own sublattice');
    await expect(out).toContainText('MAGMOM');
  });

  // D-130: single orderings, their 3D view and per-site spins moved to the Material Builder
  // (tests/e2e/builder-magnetic.spec.ts); this tool keeps the set, enumeration and analysis.
  test('the tabs work with the keyboard, the set can drop an ordering, and the Builder is linked', async ({
    page,
  }) => {
    await load(page, STO, mag.orderings[STO]!.magnetic_element);
    await page.getByRole('tab', { name: 'Standard set' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Enumerate' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Analyse' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Standard set' })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('checkbox', { name: 'C-type' }).uncheck();
    await expect(page.getByLabel('Show the files of').locator('option')).toHaveText([
      'Ferromagnetic',
      'A-type antiferromagnetic',
      'G-type antiferromagnetic',
    ]);
    await expect(page.getByRole('link', { name: 'Material Builder' }).first()).toHaveAttribute(
      'href',
      '/builder/',
    );
    await expect(page.getByRole('button', { name: 'Open in the Material Builder (3D spins)' })).toBeVisible();
  });

  test('enumerate: a 1x1x2 cell lists the golden number of classes', async ({ page }) => {
    const g = mag.enumeration.cubic_perovskite_SrTiO3_112!;
    await load(page, STO, mag.orderings[STO]!.magnetic_element);
    await page.getByRole('tab', { name: 'Enumerate' }).click();
    await page.getByLabel('Repeat along c').selectOption('2');
    await page.getByRole('button', { name: 'Enumerate' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'distinct arrangement' })).toContainText(
      `${g.n_classes} distinct arrangements of ${g.n_magnetic} magnetic sites`,
    );
    await expect(page.getByRole('checkbox', { name: /Configuration 01/ })).toBeVisible();
  });

  test('analyse: typed energies rank per magnetic ion, the J fit carries its convention, and an OUTCAR is checked', async ({
    page,
  }) => {
    await load(page, STO, mag.orderings[STO]!.magnetic_element);
    await page.getByLabel('Show the files of').selectOption({ label: 'Ferromagnetic' });
    const magmom = (await page.getByTestId('magmom').textContent())!.trim();
    await page.getByRole('tab', { name: 'Analyse' }).click();
    const nMag = mag.common_supercell[STO]!.det;
    // Energies from J1 = 3 meV, H = +J sum over bonds once, unit spins: per ion c1 = (parallel - antiparallel) / 2.
    // The default is the minus sign (Q-042), so the test switches to plus first.
    await expect(page.getByTestId('mg-convention')).toContainText('J > 0 is ferromagnetic');
    await page.getByLabel('Sign').selectOption('plus');
    const c1: Record<string, number> = { FM: 3, A: 1, C: -1, G: -3 };
    for (const [k, c] of Object.entries(c1))
      await page.getByLabel(`Total energy of ${k}, eV per cell`).fill(String((-10 + c * 0.003) * nMag));
    const rank = page.getByTestId('mg-ranking');
    await expect(rank.locator('tbody tr').first()).toContainText('G');
    await expect(rank).toContainText('-18.00');
    await expect(page.getByRole('img', { name: /Bar chart of energy relative to FM/ })).toBeVisible();
    await expect(page.getByTestId('mg-convention')).toContainText('each bond');
    const fit = page.getByTestId('mg-fit');
    await expect(fit).toContainText('J1');
    await expect(fit).toContainText('3.00');
    await expect(fit).toContainText('Convention: H = E0 +');
    await expect(page.getByTestId('mg-curie')).toContainText('FM is not the lowest');
    await page.getByLabel('Sign').selectOption('minus');
    await expect(fit).toContainText('-3.00');
    // The same physics with FM lowest (J1 = -3 meV in the plus sign): a Heuristic mean-field T_C appears.
    for (const [k, c] of Object.entries(c1))
      await page.getByLabel(`Total energy of ${k}, eV per cell`).fill(String((-10 - c * 0.003) * nMag));
    await expect(page.getByTestId('mg-curie')).toContainText(/heuristic/i);
    await expect(page.getByTestId('mg-curie')).toContainText('70 K');
    await page.getByLabel('Sign').selectOption('plus');
    await page.getByLabel('Pairs').selectOption('twice');
    await expect(fit).toContainText('1.50');

    // An OUTCAR written here from the FM MAGMOM, with every moment at 90 percent of its start.
    const values = magmom.split(/\s+/).flatMap((t) => {
      const [n, v] = t.includes('*') ? t.split('*') : ['1', t];
      return Array.from({ length: Number(n) }, () => Number(v));
    });
    const table = [
      ' vasp.6.4.2 18Apr23 (build) complex',
      ' magnetization (x)',
      ' ',
      '# of ion       s       p       d       tot',
      '------------------------------------------',
      ...values.map(
        (v, i) => `    ${i + 1}    0.000   0.000   ${(0.9 * v).toFixed(3)}   ${(0.9 * v).toFixed(3)}`,
      ),
      '------------------------------------------',
      '',
    ].join('\n');
    await page.getByLabel('OSZICAR or OUTCAR for FM').setInputFiles({
      name: 'OUTCAR',
      mimeType: 'text/plain',
      buffer: Buffer.from(table),
    });
    await expect(page.getByRole('heading', { name: /FM: pattern kept/ })).toBeVisible();
    await expect(page.getByTestId('mg-sites-FM').locator('tbody tr')).toHaveCount(nMag);
    await axe(page);
    const w = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(w).toBe(true);
  });

  test('works at 360 px, axe clean', async ({ page }) => {
    await load(page, STO, mag.orderings[STO]!.magnetic_element);
    await axe(page);
    const w = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(w).toBe(true);
  });
});
