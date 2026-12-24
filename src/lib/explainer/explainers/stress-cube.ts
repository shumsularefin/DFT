// E4: the stress cube (M17.7, D-177). A small cube of crystal is strained; the stress that holds it there follows from
// Hooke's law, sigma = C e. The force per area on the face whose outward normal is e_j is the traction T(e_j), the j-th
// column of sigma: its diagonal entry pushes or pulls along the normal, the off-diagonal ones drag along the face. The
// arrows appear one face (one column) at a time while the 3 x 3 table fills.
// @source S-158 (Nye: the stress tensor, traction T_i = sigma_ij n_j, Voigt notation and sigma = C e), S-042 (elastic
// chapter), S-034 (the example tensor is the cubic golden test tensor made with pymatgen; not a real material)
import { strainLattice, stressFromStrain, voigtIndex } from '../../physics/elasticdir';
import { grown, smooth } from '../../figure/board';
import { drawMatrix, text } from '../../figure/plot2d';
import { solidCell } from '../../figure/shapes3d';
import { arrows, fmt, labels } from '../../viewer3d/kit';
import type { Color, Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const CUBE = 4; // drawn edge, Angstrom
const EXAG = 10; // strains drawn ten times larger
const AK = 1.55; // drawn arrow length per GPa
const FACES: [Color, Color, Color] = ['rust', 'amber', 'orange'];
const SUBS = ['1', '2', '3'];
const AXES = ['x', 'y', 'z'];

/** The cubic golden test tensor (GPa, Voigt order); the test checks it against tests/reference/elastic_reference.json. */
export const C_CUBIC = [
  [168.4, 121.4, 121.4, 0, 0, 0],
  [121.4, 168.4, 121.4, 0, 0, 0],
  [121.4, 121.4, 168.4, 0, 0, 0],
  [0, 0, 0, 75.4, 0, 0],
  [0, 0, 0, 0, 75.4, 0],
  [0, 0, 0, 0, 0, 75.4],
];

export const STRAINS: Record<string, { i: number; words: string }> = {
  stretch: { i: 0, words: 'a stretch along x' },
  shear: { i: 5, words: 'a shear in the xy plane' },
};

/** Voigt strain vector for a strain kind and an amount in percent. */
export function strainOf(kind: string, percent: number): number[] {
  const e = [0, 0, 0, 0, 0, 0];
  e[(STRAINS[kind] ?? STRAINS.stretch!).i] = percent / 100;
  return e;
}

/** The full 3 x 3 stress tensor (GPa) for the example cubic stiffness. */
export function stress(kind: string, percent: number): number[][] {
  const s = stressFromStrain(C_CUBIC, strainOf(kind, percent));
  return [0, 1, 2].map((i) => [0, 1, 2].map((j) => s[voigtIndex(i, j)]!));
}

/** Traction on the face with outward normal e_j: column j of sigma. */
export const traction = (sig: number[][], j: number): Vec3 => [sig[0]![j]!, sig[1]![j]!, sig[2]![j]!];

function build(p: Params) {
  const kind = String(p.strain);
  const pct = Number(p.amount);
  const cols = Math.round(Number(p.cols));
  const L = strainLattice(
    [
      [CUBE, 0, 0],
      [0, CUBE, 0],
      [0, 0, CUBE],
    ],
    strainOf(kind, pct * EXAG),
  );
  const origin: Vec3 = [0, 1, 2].map((k) => -(L[0]![k]! + L[1]![k]! + L[2]![k]!) / 2) as Vec3;
  const sig = stress(kind, pct);
  const layers: Layer[] = solidCell(L, origin, FACES, 'cube', {
    name: 'The strained cube (drawn ten times)',
  });
  const e3: Vec3[] = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  const shown = smooth(p, 'cols');
  for (let j = 0; j < 3; j++) {
    const g = grown(shown, j);
    if (g <= 0) continue;
    const face = `face-${AXES[j]}`;
    const c: Vec3 = [0, 1, 2].map(
      (k) => origin[k]! + L[(j + 1) % 3]![k]! / 2 + L[(j + 2) % 3]![k]! / 2 + L[j]![k]! + e3[j]![k]! * 0.03,
    ) as Vec3;
    const t = traction(sig, j);
    const T = t.map((v) => v * AK * g) as Vec3;
    if (Math.hypot(...T) > 0.05)
      layers.push(
        arrows([c], [T], 'teal', face, {
          name: `Traction on face ${j + 1}: (${t.map((v) => fmt(v)).join(', ')}) GPa`,
          px: 4.4,
        }),
        labels(
          [
            {
              text: `$*T*^{(e_${j + 1})}$`,
              at: c.map(
                (v, k) =>
                  v +
                  T[k]! * 1.12 +
                  e3[j]![k]! * 0.45 +
                  (k === 2 ? (Math.abs(t[j]!) > 0.05 ? 0.35 : -0.5) : 0),
              ) as Vec3,
              color: 'teal',
              size: 18,
            },
          ],
          face,
        ),
      );
    // the three components on the face, named by their place in the table
    for (let i = 0; i < 3; i++) {
      const v = e3[i]!.map((x) => x * 0.95 * g) as Vec3;
      layers.push(
        arrows([c], [v], 'ink', face, { px: 1.3 }),
        labels(
          [
            {
              text: `$sigma_${SUBS[i]}${SUBS[j]}$`,
              at: c.map((x, k) => x + v[k]! * 1.42) as Vec3,
              size: 13,
            },
          ],
          `row-${AXES[i]}`,
        ),
      );
    }
  }
  return {
    layers,
    describe:
      `A cube under ${(STRAINS[kind] ?? STRAINS.stretch!).words} of ${fmt(pct)} percent, drawn ten times larger. ` +
      (cols
        ? `Arrows show the force per area on ${cols} face${cols > 1 ? 's' : ''}: ` +
          AXES.slice(0, cols)
            .map(
              (a, j) =>
                `on the ${a} face (${traction(sig, j)
                  .map((v) => fmt(v))
                  .join(', ')}) GPa`,
            )
            .join('; ') +
          '.'
        : 'No face arrows are drawn yet.'),
    readouts: [
      { label: 'strain', value: `${fmt(pct)} %` },
      { label: 'sigma_xx', value: `${fmt(sig[0]![0]!)} GPa` },
      { label: 'sigma_xy', value: `${fmt(sig[0]![1]!)} GPa` },
    ],
    camera: { eye: [11, 8, 6.5] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 6 },
    axes: ['x', 'y', 'z'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'stress-cube',
  title: 'The stress cube',
  summary:
    'Each column of the stress tensor is the force per area on one face of a cube: a push or pull along it and a drag across it.',
  badge: 'sample',
  banner:
    'Example stiffness of a cubic crystal (a test tensor, not a real material). Strains are drawn ten times larger; the thin arrows show directions, not sizes.',
  sources: ['S-158', 'S-042', 'S-034'],
  params: [
    { kind: 'step', id: 'cols', label: 'Faces shown', min: 0, max: 3, value: 0, physics: true },
    {
      kind: 'slider',
      id: 'amount',
      label: 'Strain',
      min: 0,
      max: 1,
      step: 0.05,
      value: 0,
      unit: '%',
      digits: 2,
      physics: true,
    },
    {
      kind: 'select',
      id: 'strain',
      label: 'Kind of strain',
      options: [
        { value: 'stretch', label: 'Stretch along x' },
        { value: 'shear', label: 'Shear in xy' },
      ],
      value: 'stretch',
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=traction}{\mathbf{T}^{(\mathbf{e}_j)}} = \htmlData{term=sigma}{\sigma_{ij}}\,\mathbf{e}_i, \qquad \htmlData{term=hooke}{\sigma = C\,\varepsilon}`,
  terms: [
    {
      id: 'traction',
      color: 'teal',
      label: '$*T*^{(e_j)}$',
      meaning: 'The force per area on the face whose outward normal is e_j.',
      groups: ['face-x', 'face-y', 'face-z'],
    },
    {
      id: 'sigma',
      color: 'crimson',
      label: 'sigma_ij',
      meaning: 'The stress tensor: column j is the traction on face j.',
      groups: ['row-x', 'row-y', 'row-z'],
    },
    {
      id: 'hooke',
      color: 'orange',
      label: '$sigma = C eps$',
      meaning: "Hooke's law: the stress needed to hold a small strain.",
      groups: ['cube'],
    },
  ],
  views: [{ id: 'main', title: 'Forces on the faces', build }],
  art: [
    {
      id: 'sigma',
      title: 'Stress tensor sigma (GPa)',
      build(p, size) {
        const sig = stress(String(p.strain), Number(p.amount));
        const cols = Math.round(Number(p.cols));
        const raw = smooth(p, 'cols');
        const y = size.H * 0.52;
        const cell: [number, number] = [66, 36];
        const x = size.W * 0.56;
        return {
          prims: [
            text('$sigma$ =', x - 150, y + 7, 22, { anchor: 'middle' }),
            ...drawMatrix({
              x,
              y,
              cell,
              size: 17,
              cells: sig.map((r) => r.map((v) => fmt(v))),
              tint: (r, c) =>
                raw > c && Math.abs(sig[r]![c]!) > 1e-9
                  ? { fill: FACES[c]!, op: 0.5 * grown(raw, c) }
                  : undefined,
              ink: (r, c) => ({
                g: `row-${AXES[r]}`,
                op: grown(raw, c),
                ...(Math.abs(sig[r]![c]!) < 1e-9 ? { fill: 'muted' as const } : {}),
              }),
            }),
            ...[0, 1, 2].map((c) =>
              text(`$e_${c + 1}$ face`, x + (c - 1) * cell[0], y - 1.5 * cell[1] - 12, 13, {
                anchor: 'middle',
                fill: FACES[c]!,
                g: `face-${AXES[c]}`,
              }),
            ),
          ],
          describe: `The stress table: column j is the traction on the face with normal e_j; ${cols} of 3 columns filled.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'cube',
      narration:
        'A small cube of crystal, unstrained. Nothing pushes or pulls on its faces, and the stress table is empty.',
      to: { cols: 0, amount: 0, strain: 'stretch' },
      ms: 0,
      hold: 1800,
      terms: ['hooke'],
    },
    {
      id: 'stretch',
      narration:
        'Stretch it by 1 percent along x. To hold it there the x face must be pulled with 1.68 GPa: the first column of sigma, straight along the normal.',
      to: { amount: 1, cols: 1 },
      ms: 3000,
      hold: 2600,
      terms: ['traction', 'sigma'],
    },
    {
      id: 'faces',
      narration:
        'The y and z faces need a pull too, 1.21 GPa each, or the cube would narrow sideways. One column per face fills the table.',
      to: { cols: 3 },
      ms: 2600,
      hold: 3400,
      terms: ['traction', 'sigma'],
    },
    {
      id: 'shear',
      narration:
        'Shear the cube in the xy plane instead. Now the arrows lie along the faces, 0.75 GPa each, and only the off-diagonal entries of sigma are filled.',
      to: { strain: 'shear' },
      ms: 0,
      ease: 'cut',
      hold: 5200,
      terms: ['sigma', 'traction'],
    },
  ],
};
