// E32: the elastic tensor (M17.7, D-177). A cube is strained along each of the six Voigt directions in turn (three
// stretches, three shears). The stress each strain needs, sigma = C e, is one column of the 6 x 6 stiffness matrix C,
// which fills column by column. A cubic crystal ends with only three different numbers, C11, C12 and C44. From the
// inverse, the compliance S, comes Young's modulus in every direction: the surface r(n) = E(n) n, stiffest along the
// cube diagonal for this tensor.
// @source S-158 (Nye: Voigt notation, sigma_i = C_ij e_j, the compliance and directional Young's modulus), S-042
// (elastic chapter), S-034 (the example tensor is the cubic golden test tensor made with pymatgen; not a real material)
import { invert6 } from '../../mechanics/elastic';
import { directionalYoung, strainLattice, voigtIndex, youngSurface } from '../../physics/elasticdir';
import { smooth } from '../../figure/board';
import { drawMatrix, line, text } from '../../figure/plot2d';
import { solidCell } from '../../figure/shapes3d';
import { arrows, cellEdges, fmt, labels, lines } from '../../viewer3d/kit';
import type { Color, Layer, MeshLayer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';
import { C_CUBIC, traction } from './stress-cube';

const CUBE = 3;
const EXAG = 20; // strain of 1 percent drawn 20 times larger
const AK = 0.0165; // drawn arrow length per GPa of stress per unit strain
const YS = 0.016; // drawn length per GPa of the Young surface
const FACES: [Color, Color, Color] = ['rust', 'amber', 'orange'];
/** The six strains in Voigt order. */
const NAMES = [
  'e1: stretch x',
  'e2: stretch y',
  'e3: stretch z',
  'e4: shear yz',
  'e5: shear xz',
  'e6: shear xy',
];
const WORDS = NAMES.map((s) => s.slice(4));

export const S_CUBIC = invert6(C_CUBIC)!;

/** Young's modulus (GPa) along a direction. */
export const young = (n: readonly number[]) => directionalYoung(S_CUBIC, n);

/**
 * The strain on the way from one column to the next: the last strain is let go, then the new one is put on. Returns the
 * Voigt index in play and how far it is on, 0 to 1.
 */
export function strainNow(raw: number): { j: number; on: number } {
  const i = Math.floor(raw + 1e-9);
  const f = raw - i;
  if (f < 1e-6) return { j: i - 1, on: i > 0 ? 1 : 0 };
  if (f < 0.35) return { j: i - 1, on: i > 0 ? 1 - f / 0.35 : 0 };
  return { j: i, on: (f - 0.35) / 0.65 };
}

let mesh: MeshLayer | undefined;
function surface(): MeshLayer {
  if (mesh) return mesh;
  const s = youngSurface(S_CUBIC, 18, 36, YS);
  mesh = {
    kind: 'mesh',
    group: 'young',
    name: "Young's modulus in every direction",
    positions: s.positions,
    indices: s.indices,
    values: s.values,
    colormap: 'sequential',
    color: 'purple',
    solid: true,
  };
  return mesh;
}

const UNIT: Vec3[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const REST = UNIT.map((v) => v.map((x) => x * CUBE)) as Vec3[];

/** The strained cube with the traction each visible face needs. */
function cubeLayers(raw: number): Layer[] {
  const { j, on } = strainNow(raw);
  const e = [0, 0, 0, 0, 0, 0];
  if (j >= 0) e[j] = 0.01 * EXAG * on;
  const L = strainLattice(
    [
      [CUBE, 0, 0],
      [0, CUBE, 0],
      [0, 0, CUBE],
    ],
    e,
  ).map((r) => [r[0], r[1], r[2]] as Vec3);
  const origin = [0, 1, 2].map((k) => -(L[0]![k]! + L[1]![k]! + L[2]![k]!) / 2) as Vec3;
  const layers: Layer[] = [
    ...solidCell(L, origin, FACES, 'cube', {
      name: j >= 0 ? `The cube under strain ${NAMES[j]} (drawn ${EXAG} times)` : 'The cube',
    }),
    lines(cellEdges(REST, [-CUBE / 2, -CUBE / 2, -CUBE / 2]), 'ink', 'rest', {
      name: 'The cube at rest',
      dashed: true,
      px: 1,
    }),
  ];
  if (j < 0 || on < 0.02) return layers;
  // stress per unit strain, column j of C, as a 3 x 3 tensor
  const sig = [0, 1, 2].map((a) => [0, 1, 2].map((b) => C_CUBIC[voigtIndex(a, b)]![j]!));
  const from: Vec3[] = [];
  const to: Vec3[] = [];
  for (let f = 0; f < 3; f++) {
    const t = traction(sig, f).map((v) => v * AK * on) as Vec3;
    if (Math.hypot(...t) < 0.02) continue;
    from.push(
      [0, 1, 2].map(
        (k) =>
          origin[k]! +
          L[f]![k]! +
          (L[(f + 1) % 3]![k]! + L[(f + 2) % 3]![k]!) / 2 +
          UNIT[f]![k]! * 0.05 -
          // a drag along the face is drawn across its middle, lifted towards the reader so the face never covers it
          (j >= 3 ? t[k]! / 2 - [0.52, 0.36, 0.31][k]! : 0),
      ) as Vec3,
    );
    to.push(t);
  }
  layers.push(
    arrows(from, to, 'teal', 'stress', {
      name: `The stress this strain needs: column ${j + 1} of C`,
      px: 5.5,
    }),
    labels([{ text: `$eps_${j + 1}$: ${WORDS[j]}`, at: [0, 0, -CUBE / 2 - 1.75], size: 17 }], 'cube'),
  );
  return layers;
}

function build(p: Params) {
  const col = Math.round(Number(p.col));
  const show = p.surface === true || p.surface === 'true';
  const layers: Layer[] = [];
  if (show) {
    const [d100, d111] = [young([1, 0, 0]), young([1, 1, 1])];
    const k = (d111 * YS) / Math.sqrt(3);
    layers.push(
      surface(),
      arrows([[0, -d100 * YS, 0]], [[0, -1.9, 0]], 'crimson', 'young', { name: 'Along a cube edge', px: 5 }),
      arrows([[k, k, k]], [[0.85, 0.85, 0.85]], 'crimson', 'young', { name: 'Along the diagonal', px: 5 }),
      labels(
        [
          { text: `edge: ${fmt(d100, 0)} GPa`, at: [0, -d100 * YS - 3.1, -0.75], color: 'crimson', size: 17 },
          {
            text: `diagonal: ${fmt(d111, 0)} GPa`,
            at: [k + 0.9, k + 0.9, k + 1.35],
            color: 'crimson',
            size: 17,
          },
        ],
        'young',
      ),
    );
  } else layers.push(...cubeLayers(smooth(p, 'col')));
  return {
    layers,
    describe: show
      ? `Young's modulus drawn in every direction as a solid surface, farther out where the crystal is stiffer: ` +
        `${fmt(young([1, 0, 0]), 0)} GPa along a cube edge, ${fmt(young([1, 1, 1]), 0)} GPa along the cube diagonal.`
      : col
        ? `A solid cube under ${NAMES[col - 1]} (1 percent, drawn ${EXAG} times larger). The stress it needs is column ${col} of C: ` +
          `(${C_CUBIC.map((r) => fmt(r[col - 1]!, 1)).join(', ')}) GPa per unit strain, drawn as arrows on the faces. ${col} of 6 columns are filled.`
        : 'An unstrained cube; the stiffness matrix is still empty.',
    readouts: [
      { label: 'columns filled', value: `${col} of 6` },
      { label: 'E [100]', value: `${fmt(young([1, 0, 0]), 1)} GPa` },
      { label: 'E [111]', value: `${fmt(young([1, 1, 1]), 1)} GPa` },
    ],
    // two directions, so that each picture is framed on its own
    camera: { eye: (show ? [10, -7.5, 5] : [11, 7.5, 6.5]) as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 5 },
    axes: ['x', 'y', 'z'] as [string, string, string],
  };
}

/** Which of the three numbers of a cubic crystal an entry is. */
const kind = (r: number, c: number): Color | undefined =>
  r === c ? (r < 3 ? 'rust' : 'teal') : r < 3 && c < 3 ? 'amber' : undefined;

/** The 6 x 6 stiffness matrix; the column of the strain being applied is lit and fills as the strain goes on. */
function matrix(p: Params, { W, H }: { W: number; H: number }) {
  const raw = smooth(p, 'col');
  const col = Math.round(Number(p.col));
  const show = p.surface === true || p.surface === 'true';
  const { j: active, on } = strainNow(raw);
  const live = !show && active >= 0 && on > 0.02;
  const full = raw > 5.99;
  const s = Math.min(W / 440, H / 210);
  const cell: [number, number] = [52 * s, 23.5 * s];
  const x = W / 2 + 18 * s;
  const y = H / 2 + 6 * s;
  // a column stays filled once its strain has been put on
  const shown = (c: number) => (c < Math.floor(raw + 1e-9) ? 1 : c === active ? on : 0);
  const left = x - 3 * cell[0];
  const top = y - 3 * cell[1];
  const six = [0, 1, 2, 3, 4, 5];
  return {
    prims: [
      ...drawMatrix({
        x,
        y,
        cell,
        size: 14 * s,
        cells: C_CUBIC.map((r) => r.map((v, c) => (shown(c) > 0.02 ? fmt(v, 1) : ''))),
        tint: (r, c) => {
          const k = kind(r, c);
          if (live && c === active) return { fill: k ?? 'crimson', op: (k ? 0.6 : 0.12) * on };
          // once the matrix is full, equal numbers share a tone
          return k && full ? { fill: k, op: 0.28 } : undefined;
        },
        ink: (r, c) => ({ g: `row-${r + 1}`, op: shown(c), fill: kind(r, c) ? 'ink' : 'muted' }),
      }),
      ...six.map((c) =>
        text(`$eps_${c + 1}$`, left + (c + 0.5) * cell[0], top - 9 * s, 15 * s, {
          anchor: 'middle',
          fill: live && c === active ? 'crimson' : 'ink',
          ...(live && c === active ? { weight: 600 as const } : {}),
          g: 'cube',
        }),
      ),
      ...six.map((r) =>
        text(`$sigma_${r + 1}$`, left - 24 * s, top + (r + 0.68) * cell[1], 15 * s, {
          anchor: 'middle',
          fill: 'teal',
          g: 'stress',
        }),
      ),
      ...(live
        ? [active, active + 1].map((c) =>
            line(left + c * cell[0], top, left + c * cell[0], top + 6 * cell[1], 'crimson', 2.2, { op: on }),
          )
        : []),
      text(
        full
          ? `three numbers: $C_11$ = ${C_CUBIC[0]![0]}, $C_12$ = ${C_CUBIC[0]![1]}, $C_44$ = ${C_CUBIC[3]![3]}`
          : 'GPa per unit strain',
        W / 2,
        H - 9 * s,
        13 * s,
        { anchor: 'middle' },
      ),
    ],
    describe: `The 6 by 6 stiffness matrix in GPa: ${col} of the 6 columns filled; column j is the stress per unit of strain e_j.`,
  };
}

export const explainer: ExplainerDef = {
  id: 'elastic-tensor',
  title: 'The elastic tensor',
  summary:
    "Six strains, six columns: the stiffness matrix C collects the stress each strain needs, and Young's modulus follows in every direction.",
  badge: 'sample',
  banner:
    'Example stiffness of a cubic crystal (a test tensor, not a real material). Strains are drawn 20 times larger.',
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
      color: 'rust',
      label: '$eps_j$',
      meaning: 'One of the six strains: three stretches and three shears (Voigt order).',
      groups: ['cube', 'rest'],
    },
    {
      id: 'c',
      color: 'amber',
      label: '$C_ij$',
      meaning: 'The stiffness matrix: column j is the stress the strain e_j needs.',
      groups: ['row-1', 'row-2', 'row-3', 'row-4', 'row-5', 'row-6'],
    },
    {
      id: 'sigma',
      color: 'teal',
      label: '$sigma_i$',
      meaning: 'The six stress components that hold the strain.',
      groups: ['stress'],
    },
    {
      id: 'young',
      color: 'crimson',
      label: '$E(*n*)$',
      meaning: "Young's modulus along n, from the compliance s = C inverse.",
      groups: ['young'],
    },
  ],
  views: [{ id: 'main', title: 'Six strains of a cube', build }],
  art: [{ id: 'C', title: 'Stiffness matrix C (GPa)', build: matrix }],
  beats: [
    {
      id: 'rest',
      narration:
        'A cube of crystal at rest, and an empty table with six columns: one for each way to strain it.',
      to: { col: 0, surface: false },
      ms: 0,
      hold: 2200,
      terms: ['e'],
    },
    {
      id: 'e1',
      narration:
        'Stretch the cube along x. Holding it needs 168.4 GPa per unit strain along x and 121.4 GPa sideways: the first column of C.',
      to: { col: 1 },
      ms: 2400,
      hold: 3600,
      terms: ['e', 'c', 'sigma'],
    },
    {
      id: 'stretches',
      narration:
        'Stretches along y and z fill columns 2 and 3: the same numbers moved round, because the crystal is cubic.',
      to: { col: 3 },
      ms: 5200,
      ease: 'linear',
      hold: 2400,
      terms: ['c'],
    },
    {
      id: 'shears',
      narration:
        'The three shears each need only a shear stress, 75.4 GPa per unit strain, on the diagonal. A cubic crystal has three numbers: C11, C12 and C44.',
      to: { col: 6 },
      ms: 7800,
      ease: 'linear',
      hold: 3400,
      terms: ['c', 'e'],
    },
    {
      id: 'young',
      narration:
        "Invert C and read off Young's modulus in every direction: 67 GPa along a cube edge, but 191 GPa along the cube diagonal. The farther out the surface, the stiffer the crystal that way.",
      to: { surface: true },
      ms: 0,
      ease: 'cut',
      hold: 6000,
      terms: ['young'],
    },
  ],
};
