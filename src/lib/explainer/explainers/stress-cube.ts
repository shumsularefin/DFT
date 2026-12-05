// E4: the stress cube (M17.7, D-177). A small cube of crystal is strained; the stress that holds it there follows from
// Hooke's law, sigma = C e. The force per area on the face whose outward normal is e_j is the traction T(e_j), the j-th
// column of sigma: its diagonal entry pushes or pulls along the normal, the off-diagonal ones drag along the face. The
// arrows appear one face (one column) at a time while the 3 x 3 table fills.
// @source S-158 (Nye: the stress tensor, traction T_i = sigma_ij n_j, Voigt notation and sigma = C e), S-042 (elastic
// chapter), S-034 (the example tensor is the cubic golden test tensor made with pymatgen; not a real material)
import { strainLattice, stressFromStrain, voigtIndex } from '../../physics/elasticdir';
import { arrows, cellEdges, fmt, labels, lines } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const CUBE = 4; // drawn edge, Angstrom
const EXAG = 10; // strains drawn ten times larger
const AK = 1.1; // drawn arrow length per GPa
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
  const layers: Layer[] = [
    lines(cellEdges(L, origin), 'ink', 'cube', { name: 'The strained cube (drawn ten times)' }),
  ];
  for (let j = 0; j < cols; j++) {
    const c: Vec3 = [0, 1, 2].map(
      (k) => origin[k]! + L[(j + 1) % 3]![k]! / 2 + L[(j + 2) % 3]![k]! / 2 + L[j]![k]!,
    ) as Vec3;
    const t = traction(sig, j);
    const normal: Vec3 = [0, 0, 0];
    normal[j] = t[j]! * AK;
    const shear: Vec3 = t.map((v, k) => (k === j ? 0 : v * AK)) as Vec3;
    if (Math.abs(t[j]!) > 1e-9)
      layers.push(
        arrows([c], [normal], t[j]! > 0 ? 'pos' : 'neg', `face-${AXES[j]}`, {
          name: `Normal stress on the ${AXES[j]} face: ${fmt(t[j]!)} GPa`,
          thickness: 0.07,
        }),
      );
    if (Math.hypot(...shear) > 1e-9)
      layers.push(
        arrows([c], [shear], 'accent', `face-${AXES[j]}`, {
          name: `Shear stress along the ${AXES[j]} face`,
          thickness: 0.07,
        }),
      );
    if (Math.hypot(...t) < 1e-9)
      layers.push(
        lines([[c, [c[0], c[1], c[2] + 0.01]]], 'muted', `face-${AXES[j]}`, {
          name: `No force on the ${AXES[j]} face`,
        }),
      );
  }
  layers.push(
    labels(
      AXES.slice(0, cols).map((a, j) => ({
        text: `${a} face`,
        at: [0, 1, 2].map((k) => (k === j ? CUBE * 0.5 + 2.6 : k === 2 && j !== 2 ? 0.6 : 0)) as Vec3,
      })),
      'labels',
    ),
  );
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
    camera: { eye: [11, -9, 7] as Vec3, up: [0, 0, 1] as Vec3 },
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
    'Example stiffness of a cubic crystal (a test tensor, not a real material). Strains are drawn ten times larger.',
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
  equation: String.raw`\htmlData{term=traction}{\mathbf{T}(\mathbf{e}_j)} = \htmlData{term=sigma}{\sigma_{ij}}\,\mathbf{e}_i, \qquad \htmlData{term=hooke}{\sigma = C\,\varepsilon}`,
  terms: [
    {
      id: 'traction',
      label: 'T(e_j)',
      meaning: 'The force per area on the face whose outward normal is e_j.',
      groups: ['face-x', 'face-y'],
    },
    {
      id: 'sigma',
      label: 'sigma_ij',
      meaning: 'The stress tensor: column j is the traction on face j.',
      groups: ['row-x', 'row-y', 'row-z'],
    },
    {
      id: 'hooke',
      label: 'sigma = C e',
      meaning: "Hooke's law: the stress needed to hold a small strain.",
      groups: ['cube'],
    },
  ],
  views: [{ id: 'main', title: 'Forces on the faces', build }],
  tables: [
    {
      id: 'sigma',
      title: 'Stress tensor sigma (GPa)',
      build(p) {
        const sig = stress(String(p.strain), Number(p.amount));
        const cols = Math.round(Number(p.cols));
        return {
          columns: ['', 'x face', 'y face', 'z face'],
          rows: AXES.map((a, i) => ({
            cells: [a, ...[0, 1, 2].map((j) => (j < cols ? fmt(sig[i]![j]!) : ''))],
            group: `row-${a}`,
          })),
          caption: `Column j is the traction on the face with normal e_j; ${cols} of 3 columns filled.`,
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
      ms: 2400,
      terms: ['traction', 'sigma'],
    },
    {
      id: 'faces',
      narration:
        'The y and z faces need a pull too, 1.21 GPa each, or the cube would narrow sideways. One column per face fills the table.',
      to: { cols: 3 },
      ms: 0,
      ease: 'cut',
      hold: 2400,
      terms: ['traction', 'sigma'],
    },
    {
      id: 'shear',
      narration:
        'Shear the cube in the xy plane instead. Now the arrows lie along the faces, 0.75 GPa each, and only the off-diagonal entries of sigma are filled.',
      to: { strain: 'shear' },
      ms: 0,
      ease: 'cut',
      hold: 2600,
      terms: ['sigma', 'traction'],
    },
  ],
};
