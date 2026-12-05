// E5: principal stresses and Mohr's circle (M17.7, D-177). A cube under a fixed stress turns about the y axis. On its
// turned x face the traction splits into a normal part sigma_n = n.sigma.n and a shear part tau = t.sigma.n. As the cube
// turns the point (sigma_n, tau) runs round a circle, Mohr's circle, at twice the angle. Where it crosses the axis the
// shear vanishes: the face normal is then an eigenvector of sigma and sigma_n its eigenvalue, a principal stress.
// @source S-158 (Nye: the transformation law sigma' = R sigma R^T of a second-rank tensor and its principal axes),
// S-068 (Numerical Recipes: Jacobi rotations in the library eigen solver)
import { matVec, rotationY, symmetricEigen3 } from '../../physics/tensor3';
import { arrows, cellEdges, fmt, labels, lines } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

/** The example stress state, GPa: in the xz plane, nothing along y. */
export const SIGMA = [
  [2, 0, -1],
  [0, 0, 0],
  [-1, 0, -1],
];

const CUBE = 3;
const AK = 1.1;
const rad = (d: number) => (d * Math.PI) / 180;
const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;

/** The turned face normal n = R e_x and the in-plane tangent t = R e_z. */
export function frame(thetaDeg: number): { n: Vec3; t: Vec3 } {
  const R = rotationY(rad(thetaDeg));
  return { n: [R[0][0], R[1][0], R[2][0]], t: [R[0][2], R[1][2], R[2][2]] };
}

/** Normal and shear stress on the turned x face. */
export function onFace(thetaDeg: number): { normal: number; shear: number } {
  const { n, t } = frame(thetaDeg);
  const T = matVec(SIGMA, n);
  return { normal: dot(n, T), shear: dot(t, T) };
}

/** Centre and radius of Mohr's circle for the xz plane. */
export const circle = () => {
  const c = (SIGMA[0]![0]! + SIGMA[2]![2]!) / 2;
  const h = (SIGMA[0]![0]! - SIGMA[2]![2]!) / 2;
  return { centre: c, radius: Math.hypot(h, SIGMA[0]![2]!) };
};

/** The turn angle (degrees, 0 to 90) at which the shear on the x face vanishes. */
export const principalAngle = () =>
  (0.5 * Math.atan2(-SIGMA[0]![2]!, (SIGMA[0]![0]! - SIGMA[2]![2]!) / 2) * 180) / Math.PI;

function build(p: Params) {
  const th = Number(p.theta);
  const R = rotationY(rad(th));
  const cols = [0, 1, 2].map((j) => [R[0][j], R[1][j], R[2][j]].map((v) => v! * CUBE) as Vec3);
  const origin = [0, 1, 2].map((k) => -(cols[0]![k]! + cols[1]![k]! + cols[2]![k]!) / 2) as Vec3;
  const { n, t } = frame(th);
  const f = onFace(th);
  const c = n.map((v) => (v * CUBE) / 2) as Vec3;
  const layers: Layer[] = [
    lines(cellEdges(cols, origin), 'ink', 'cube', { name: 'The turned cube' }),
    arrows([c], [n.map((v) => v * f.normal * AK) as Vec3], f.normal >= 0 ? 'pos' : 'neg', 'normal', {
      name: `Normal stress on the turned face: ${fmt(f.normal)} GPa`,
      thickness: 0.07,
    }),
  ];
  if (Math.abs(f.shear) > 0.02)
    layers.push(
      arrows([c], [t.map((v) => v * f.shear * AK) as Vec3], 'accent', 'shear', {
        name: `Shear stress on the turned face: ${fmt(f.shear)} GPa`,
        thickness: 0.07,
      }),
    );
  if (p.axes === true || p.axes === 'true') {
    const e = symmetricEigen3(SIGMA);
    layers.push(
      lines(
        e.axes.map((a) => [a.map((v) => -v * 3.2) as Vec3, a.map((v) => v * 3.2) as Vec3]),
        'muted',
        'principal',
        { name: 'Principal axes: the eigenvectors of sigma' },
      ),
    );
  }
  layers.push(labels([{ text: `turned ${fmt(th, 1)} degrees`, at: [0, 0, CUBE + 0.6] }], 'labels'));
  return {
    layers,
    describe:
      `A cube under a fixed stress, turned ${fmt(th, 1)} degrees about the y axis. On its turned x face the normal stress ` +
      `is ${fmt(f.normal)} GPa and the shear ${fmt(f.shear)} GPa.` +
      (Math.abs(f.shear) < 0.02 ? ' The shear has vanished: this face is a principal plane.' : ''),
    readouts: [
      { label: 'angle', value: `${fmt(th, 1)} degree` },
      { label: 'sigma_n', value: `${fmt(f.normal)} GPa` },
      { label: 'tau', value: `${fmt(f.shear)} GPa` },
    ],
    camera: { eye: [3, -12, 4] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0] as Vec3, radius: 5 },
    axes: ['x', 'y', 'z'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'mohr',
  title: "Principal stresses and Mohr's circle",
  summary:
    'Turning a stressed cube moves the normal and shear stress on a face round a circle; where the shear vanishes the face is principal.',
  badge: 'sample',
  banner: 'An example stress state in GPa, chosen to show the geometry; not the stress in a real material.',
  sources: ['S-158', 'S-068'],
  params: [
    {
      kind: 'slider',
      id: 'theta',
      label: 'Turn about y',
      min: 0,
      max: 90,
      step: 0.05,
      value: 0,
      unit: 'degree',
      digits: 1,
      physics: true,
    },
    { kind: 'toggle', id: 'axes', label: 'Show principal axes', value: false, physics: true },
  ],
  equation: String.raw`\htmlData{term=normal}{\sigma_n = \mathbf{n}\cdot\sigma\,\mathbf{n}}, \quad \htmlData{term=shear}{\tau = \mathbf{t}\cdot\sigma\,\mathbf{n}}, \qquad \htmlData{term=eigen}{\sigma\,\mathbf{n} = \sigma_p\,\mathbf{n}}`,
  terms: [
    {
      id: 'normal',
      label: 'sigma_n',
      meaning: 'The push or pull straight along the face normal.',
      groups: ['normal', 'point'],
    },
    { id: 'shear', label: 'tau', meaning: 'The drag along the face.', groups: ['shear', 'circle'] },
    {
      id: 'eigen',
      label: 'principal stress',
      meaning:
        'When the traction points along the normal, the normal is an eigenvector of sigma and the shear is zero.',
      groups: ['principal', 'roots'],
    },
  ],
  views: [{ id: 'main', title: 'The turning cube', build }],
  plots: [
    {
      id: 'mohr',
      title: "Mohr's circle",
      build(p) {
        const th = Number(p.theta);
        const f = onFace(th);
        const { centre, radius } = circle();
        const ring: [number, number][] = [];
        for (let k = 0; k <= 120; k++) {
          const a = (2 * Math.PI * k) / 120;
          ring.push([centre + radius * Math.cos(a), radius * Math.sin(a)]);
        }
        return {
          xLabel: 'sigma_n (GPa)',
          yLabel: 'tau (GPa)',
          xRange: [-2, 3],
          yRange: [-2.2, 2.2],
          series: [{ id: 'circle', label: "Mohr's circle", points: ring, color: 'muted' }],
          markers: [
            { id: 'roots', x: centre - radius, label: `${fmt(centre - radius)} GPa`, color: 'neg' },
            { id: 'roots', x: centre + radius, label: `${fmt(centre + radius)} GPa`, color: 'pos' },
            { id: 'point', x: f.normal, y: f.shear, label: `${fmt(th, 1)} degrees`, color: 'accent' },
          ],
          describe:
            `Mohr's circle: centre ${fmt(centre)} GPa, radius ${fmt(radius)} GPa. The face at ${fmt(th, 1)} degrees sits at ` +
            `(${fmt(f.normal)}, ${fmt(f.shear)}) GPa. The circle crosses the axis at the principal stresses ` +
            `${fmt(centre + radius)} and ${fmt(centre - radius)} GPa.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'start',
      narration:
        'The x face carries a pull of 2.00 GPa along its normal and a shear of -1.00 GPa along it. That is one point on the plot.',
      to: { theta: 0, axes: false },
      ms: 0,
      hold: 2000,
      terms: ['normal', 'shear'],
    },
    {
      id: 'turn',
      narration:
        'Turn the cube. The normal and shear arrows change together, and the point runs round a circle, twice as fast as the cube turns.',
      to: { theta: 60 },
      ms: 3600,
      ease: 'linear',
      terms: ['normal', 'shear'],
    },
    {
      id: 'principal',
      narration:
        'At 16.8 degrees the shear arrow vanishes and the point sits on the axis at 2.30 GPa. The force on this face points straight along its normal.',
      to: { theta: 16.85 },
      ms: 2800,
      terms: ['eigen', 'normal'],
    },
    {
      id: 'axes',
      narration:
        'Those face normals are the eigenvectors of sigma, and the principal stresses 2.30 and -1.30 GPa are its eigenvalues: where the circle meets the axis.',
      to: { axes: true },
      ms: 0,
      ease: 'cut',
      hold: 2600,
      terms: ['eigen'],
    },
  ],
};
