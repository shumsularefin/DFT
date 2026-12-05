// E32: the elastic tensor (M17.7, D-177). A cube is strained along each of the six Voigt directions in turn (three
// stretches, three shears). The stress each strain needs, sigma = C e, is one column of the 6 x 6 stiffness matrix C,
// which fills column by column. A cubic crystal ends with only three different numbers, C11, C12 and C44. From the
// inverse, the compliance S, comes Young's modulus in every direction: the surface r(n) = E(n) n, stiffest along the
// cube diagonal for this tensor.
// @source S-158 (Nye: Voigt notation, sigma_i = C_ij e_j, the compliance and directional Young's modulus), S-042
// (elastic chapter), S-034 (the example tensor is the cubic golden test tensor made with pymatgen; not a real material)
import { invert6 } from '../../mechanics/elastic';
import { directionalYoung, strainLattice, youngSurface } from '../../physics/elasticdir';
import { cellEdges, fmt, labels, lines } from '../../viewer3d/kit';
import type { Layer, MeshLayer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';
import { C_CUBIC } from './stress-cube';

const CUBE = 3;
const EXAG = 12; // strain of 1 percent drawn 12 times larger
const YS = 0.012; // drawn length per GPa of the Young surface
const SURF: Vec3 = [5.2, 0, 0];
const NAMES = [
  'e1: stretch x',
  'e2: stretch y',
  'e3: stretch z',
  'e4: shear yz',
  'e5: shear xz',
  'e6: shear xy',
];

export const S_CUBIC = invert6(C_CUBIC)!;

/** Young's modulus (GPa) along a direction. */
export const young = (n: readonly number[]) => directionalYoung(S_CUBIC, n);

let mesh: MeshLayer | undefined;
function surface(): MeshLayer {
  if (mesh) return mesh;
  const s = youngSurface(S_CUBIC, 28, 56, YS);
  const positions = s.positions.map((v, i) => v + SURF[i % 3]!);
  mesh = {
    kind: 'mesh',
    group: 'young',
    name: "Young's modulus in every direction",
    positions,
    indices: s.indices,
    values: s.values,
    colormap: 'sequential',
    color: 'accent',
    opacity: 0.85,
  };
  return mesh;
}

function build(p: Params) {
  const col = Math.round(Number(p.col));
  const show = p.surface === true || p.surface === 'true';
  const e = [0, 0, 0, 0, 0, 0];
  if (col > 0) e[col - 1] = 0.01 * EXAG;
  const L = strainLattice(
    [
      [CUBE, 0, 0],
      [0, CUBE, 0],
      [0, 0, CUBE],
    ],
    e,
  );
  const origin = [0, 1, 2].map(
    (k) => -(L[0]![k]! + L[1]![k]! + L[2]![k]!) / 2 - (show ? 2.4 : 0) * (k === 0 ? 1 : 0),
  ) as Vec3;
  const layers: Layer[] = [
    lines(
      cellEdges(
        [
          [CUBE, 0, 0],
          [0, CUBE, 0],
          [0, 0, CUBE],
        ],
        [-CUBE / 2 - (show ? 2.4 : 0), -CUBE / 2, -CUBE / 2],
      ),
      'muted',
      'rest',
      { name: 'The cube at rest' },
    ),
    lines(cellEdges(L, origin), 'ink', 'cube', {
      name: col ? `The cube under strain ${NAMES[col - 1]}` : 'The cube',
    }),
  ];
  if (show) {
    layers.push(surface());
    const d111 = young([1, 1, 1]);
    const d100 = young([1, 0, 0]);
    layers.push(
      labels(
        [
          { text: `[100]: ${fmt(d100, 0)} GPa`, at: [SURF[0] + d100 * YS + 0.4, 0, 0] },
          {
            text: `[111]: ${fmt(d111, 0)} GPa`,
            at: [
              SURF[0] + (d111 * YS) / Math.sqrt(3),
              (d111 * YS) / Math.sqrt(3),
              (d111 * YS) / Math.sqrt(3) + 0.4,
            ],
          },
        ],
        'labels',
      ),
    );
  }
  return {
    layers,
    describe:
      (col
        ? `The cube under ${NAMES[col - 1]} (1 percent, drawn 12 times larger). The stress it needs is column ${col} of C: ` +
          `(${C_CUBIC.map((r) => fmt(r[col - 1]!, 1)).join(', ')}) GPa per unit strain. ${col} of 6 columns are filled.`
        : 'An unstrained cube; the stiffness matrix is still empty.') +
      (show
        ? ` Beside it, Young's modulus in every direction: ${fmt(young([1, 0, 0]), 0)} GPa along a cube edge, ${fmt(young([1, 1, 1]), 0)} GPa along the cube diagonal.`
        : ''),
    readouts: [
      { label: 'columns filled', value: `${col} of 6` },
      { label: 'E [100]', value: `${fmt(young([1, 0, 0]), 1)} GPa` },
      { label: 'E [111]', value: `${fmt(young([1, 1, 1]), 1)} GPa` },
    ],
    camera: { eye: [5, -14, 8] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [show ? 1.5 : 0, 0, 0] as Vec3, radius: show ? 7.5 : 4.5 },
    axes: ['x', 'y', 'z'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'elastic-tensor',
  title: 'The elastic tensor',
  summary:
    "Six strains, six columns: the stiffness matrix C collects the stress each strain needs, and Young's modulus follows in every direction.",
  badge: 'sample',
  banner:
    'Example stiffness of a cubic crystal (a test tensor, not a real material). Strains are drawn 12 times larger.',
  sources: ['S-158', 'S-042', 'S-034'],
  params: [
    { kind: 'step', id: 'col', label: 'Strain (column of C)', min: 0, max: 6, value: 0, physics: true },
    {
      kind: 'toggle',
      id: 'surface',
      label: "Show Young's modulus by direction",
      value: false,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=sigma}{\sigma_i} = \htmlData{term=c}{C_{ij}}\,\htmlData{term=e}{\varepsilon_j}, \qquad \htmlData{term=young}{\frac{1}{E(\mathbf{n})} = n_i n_j n_k n_l\, s_{ijkl}}`,
  terms: [
    {
      id: 'e',
      label: 'epsilon_j',
      meaning: 'One of the six strains: three stretches and three shears (Voigt order).',
      groups: ['cube'],
    },
    {
      id: 'c',
      label: 'C_ij',
      meaning: 'The stiffness matrix: column j is the stress the strain e_j needs.',
      groups: ['row-1', 'row-4'],
    },
    {
      id: 'sigma',
      label: 'sigma_i',
      meaning: 'The six stress components that hold the strain.',
      groups: ['cube', 'rest'],
    },
    {
      id: 'young',
      label: 'E(n)',
      meaning: "Young's modulus along n, from the compliance s = C inverse.",
      groups: ['young'],
    },
  ],
  views: [{ id: 'main', title: 'Strains and stiffness', build }],
  tables: [
    {
      id: 'C',
      title: 'Stiffness matrix C (GPa)',
      build(p) {
        const col = Math.round(Number(p.col));
        return {
          columns: ['', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6'],
          rows: C_CUBIC.map((r, i) => ({
            cells: [`sigma ${i + 1}`, ...r.map((v, j) => (j < col ? fmt(v, 1) : ''))],
            group: `row-${i + 1}`,
          })),
          caption: `${col} of the 6 columns filled; column j is the stress per unit of strain e_j.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'e1',
      narration:
        'Stretch the cube along x. Holding it needs 168.4 GPa per unit strain along x and 121.4 GPa sideways: the first column of C.',
      to: { col: 1, surface: false },
      ms: 0,
      hold: 2400,
      terms: ['e', 'c', 'sigma'],
    },
    {
      id: 'stretches',
      narration:
        'Stretches along y and z fill columns 2 and 3: the same numbers moved round, because the crystal is cubic.',
      to: { col: 3 },
      ms: 2400,
      terms: ['c'],
    },
    {
      id: 'shears',
      narration:
        'The three shears each need only a shear stress, 75.4 GPa per unit strain, on the diagonal. A cubic crystal has three numbers: C11, C12 and C44.',
      to: { col: 6 },
      ms: 2400,
      terms: ['c', 'e'],
    },
    {
      id: 'young',
      narration:
        "Invert C and read off Young's modulus in every direction: 67 GPa along a cube edge, but 191 GPa along the cube diagonal. The surface shows how stiffness depends on direction.",
      to: { surface: true },
      ms: 0,
      ease: 'cut',
      hold: 3000,
      terms: ['young'],
    },
  ],
};
