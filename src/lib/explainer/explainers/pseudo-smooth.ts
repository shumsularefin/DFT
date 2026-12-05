// E27: pseudopotentials (M17.7, D-177). Near the nucleus the true (all-electron) valence wave wiggles, because it has to
// stay orthogonal to the core states; outside a core radius r_c it is smooth. A pseudo wave keeps the outside and
// replaces the inside by a smooth curve without nodes. Wiggles need short waves, so the all-electron curve needs many
// more plane waves: the spectrum panel shows where 99 percent of each curve's weight lies, and the plane-wave count
// grows as the cube of that wavenumber. The shapes are invented (the PAW picture lab's), the counting is computed.
// @source S-008, S-009 (a smooth function plus a core correction inside a sphere; the shapes here are illustrative),
// S-031 (hbar^2 / 2m for the cutoff energy)
import { HBAR2_OVER_2M_EV_A2 } from '../../physics/constants';
import { allElectronLike, nodeCount, pseudo } from '../../physics/paw';
import { curve, fmt, labels, lines, quadLayer } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const RMAX = 10; // Angstrom
const NR = 1600;
const QMAX = 30; // 1/Angstrom
const NQ = 600;
const XS = 0.9; // drawn x per Angstrom
const ZS = 3.2; // drawn height per unit of the function

/** |F(q)|^2 of the sine transform F(q) = integral f(r) sin(q r) dr, on a q grid. */
export function spectrum(f: (r: number) => number): { q: number[]; p: number[] } {
  const h = RMAX / NR;
  const fr = Array.from({ length: NR + 1 }, (_, i) => f(i * h));
  const q: number[] = [];
  const p: number[] = [];
  for (let k = 0; k <= NQ; k++) {
    const qq = (QMAX * k) / NQ;
    let s = 0;
    for (let i = 1; i < NR; i++) s += fr[i]! * Math.sin(qq * i * h);
    s += 0.5 * fr[NR]! * Math.sin(qq * RMAX);
    q.push(qq);
    p.push((s * h) ** 2);
  }
  return { q, p };
}

/** Smallest q (1/Angstrom) below which the fraction `frac` of the spectral weight lies. */
export function qNeeded(f: (r: number) => number, frac = 0.99): number {
  const { q, p } = spectrum(f);
  const total = p.reduce((a, b) => a + b, 0);
  let s = 0;
  for (let k = 0; k < p.length; k++) {
    s += p[k]!;
    if (s >= frac * total) return q[k]!;
  }
  return QMAX;
}

/** Cutoff energy for a wavenumber, eV. */
export const encutFor = (q: number) => HBAR2_OVER_2M_EV_A2 * q * q;

export const curves = (rc: number) => ({ ae: (r: number) => allElectronLike(r, rc), ps: pseudo });

const cache = new Map<string, { s: { q: number[]; p: number[] }; q99: number }>();

/** Spectrum and 99 percent wavenumber of one curve, computed once per core radius (the plot redraws every frame). */
function cached(kind: 'ae' | 'ps', rc: number) {
  const key = kind === 'ps' ? 'ps' : `ae${rc.toFixed(2)}`;
  let hit = cache.get(key);
  if (!hit) {
    const f = curves(rc)[kind];
    hit = { s: spectrum(f), q99: qNeeded(f) };
    cache.set(key, hit);
  }
  return hit;
}

function build(p: Params) {
  const rc = Number(p.rc);
  const blend = Number(p.blend);
  const { ae, ps } = curves(rc);
  const pts = (f: (r: number) => number, y: number): Vec3[] =>
    Array.from({ length: 401 }, (_, i) => {
      const r = (6 * i) / 400;
      return [r * XS - 2.7, y, f(r) * ZS] as Vec3;
    });
  const mixed = (r: number) => (1 - blend) * ae(r) + blend * ps(r);
  const layers: Layer[] = [
    quadLayer([-2.7, -0.6, -1.6], [rc * XS, 0, 0], [0, 0, 4.4], {
      group: 'core',
      name: 'Inside the core radius',
      color: 'muted',
      opacity: 0.18,
    }),
    lines(
      [
        [
          [rc * XS - 2.7, -0.6, -1.6],
          [rc * XS - 2.7, -0.6, 2.8],
        ],
      ],
      'ink',
      'rc',
      { name: 'The core radius r_c' },
    ),
    curve(pts(ae, 0.4), 'neg', 'ae', { name: 'All-electron wave', tube: 0.035 }),
    curve(pts(mixed, 0), 'accent', 'ps', {
      name: blend > 0.5 ? 'Pseudo wave' : 'Wave being smoothed',
      tube: 0.05,
    }),
    labels(
      [
        { text: 'r_c', at: [rc * XS - 2.7, -0.6, 3.1] },
        { text: 'nucleus', at: [-2.7, -0.6, -2] },
      ],
      'labels',
    ),
  ];
  return {
    layers,
    describe:
      `The all-electron wave (thin) has ${nodeCount(ae, rc)} nodes inside r_c = ${fmt(rc, 1)} Angstrom; outside it equals ` +
      `the smooth curve. The thick curve is ${fmt(100 * blend, 0)} percent of the way to the pseudo wave, which has no nodes.`,
    readouts: [
      { label: 'r_c', value: `${fmt(rc, 1)} A` },
      { label: 'nodes inside', value: String(nodeCount(ae, rc)) },
    ],
    camera: { eye: [0.5, -9, 3] as Vec3, up: [0, 0, 1] as Vec3 },
    bounds: { center: [0, 0, 0.6] as Vec3, radius: 4.2 },
    axes: ['r', '', 'psi'] as [string, string, string],
  };
}

export const explainer: ExplainerDef = {
  id: 'pseudo-smooth',
  title: 'Why pseudopotentials',
  summary:
    'A pseudo wave keeps the true wave outside the core and smooths it inside, so far fewer plane waves are needed.',
  badge: 'illustrative',
  banner:
    'Invented radial shapes that show the idea, not data for any atom. The plane-wave counting is computed from them.',
  sources: ['S-008', 'S-009', 'S-031'],
  params: [
    {
      kind: 'slider',
      id: 'blend',
      label: 'Smooth the inside',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0,
      digits: 2,
      physics: true,
    },
    {
      kind: 'slider',
      id: 'rc',
      label: 'Core radius r_c',
      min: 1,
      max: 2.5,
      step: 0.05,
      value: 1.5,
      unit: 'Angstrom',
      digits: 2,
      physics: true,
    },
  ],
  equation: String.raw`\htmlData{term=ae}{\psi_{\text{AE}}(r)} = \htmlData{term=ps}{\tilde\psi(r)} \;\text{ for } r \ge \htmlData{term=rc}{r_c}, \qquad \htmlData{term=count}{N_{\text{PW}} \propto q_{\max}^3}`,
  terms: [
    {
      id: 'ae',
      label: 'psi_AE',
      meaning: 'The true valence wave: it wiggles near the nucleus.',
      groups: ['ae', 'spec-ae'],
    },
    {
      id: 'ps',
      label: 'pseudo psi',
      meaning: 'The smooth stand-in: the same outside r_c, no nodes inside.',
      groups: ['ps', 'spec-ps'],
    },
    {
      id: 'rc',
      label: 'r_c',
      meaning: 'The core radius: inside it the wave is replaced.',
      groups: ['rc', 'core'],
    },
    {
      id: 'count',
      label: 'N_PW',
      meaning: 'Plane waves needed: they fill a sphere of radius q_max, so the count grows as its cube.',
      groups: ['q-ae', 'q-ps'],
    },
  ],
  views: [{ id: 'main', title: 'All-electron and pseudo wave', build }],
  plots: [
    {
      id: 'spectrum',
      title: 'Plane-wave content',
      build(p) {
        const rc = Number(p.rc);
        const { s: sa, q99: qa } = cached('ae', rc);
        const { s: sp, q99: qp } = cached('ps', rc);
        const top = Math.max(...sa.p, ...sp.p);
        const norm = (s: { q: number[]; p: number[] }): [number, number][] =>
          s.q.map((q, k) => [q, Math.sqrt(s.p[k]! / top)]);
        return {
          xLabel: 'q (1/A)',
          yLabel: '|F(q)|, scaled',
          xRange: [0, QMAX],
          yRange: [0, 1.05],
          series: [
            { id: 'spec-ae', label: 'all-electron', points: norm(sa), color: 'neg' },
            { id: 'spec-ps', label: 'pseudo', points: norm(sp), color: 'accent', fill: true },
          ],
          markers: [
            { id: 'q-ps', x: qp, label: `99%: ${fmt(qp, 2)}`, color: 'accent' },
            { id: 'q-ae', x: qa, label: `99%: ${fmt(qa, 1)}`, color: 'neg' },
          ],
          describe:
            `How much of each curve sits in waves of wavenumber q. 99 percent of the pseudo wave lies below ${fmt(qp, 1)} per ` +
            `Angstrom (a cutoff of ${fmt(encutFor(qp), 0)} eV); the all-electron wave needs ${fmt(qa, 1)} per Angstrom ` +
            `(${fmt(encutFor(qa), 0)} eV), about ${fmt((qa / qp) ** 3, 0)} times as many plane waves.`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'ae',
      narration:
        'The true valence wave wiggles near the nucleus: inside the core radius it crosses zero several times.',
      to: { blend: 0, rc: 1.5 },
      ms: 0,
      hold: 2200,
      terms: ['ae', 'rc'],
    },
    {
      id: 'smooth',
      narration:
        'Keep the outside and smooth the inside. Beyond r_c the two curves are the same; inside, the pseudo wave has no nodes.',
      to: { blend: 1 },
      ms: 3000,
      terms: ['ps', 'rc'],
    },
    {
      id: 'cost',
      narration:
        'Put the wiggles back to see the cost. 99 percent of the pseudo wave lies below 2.25 per Angstrom, the wiggly one needs 14.0: a cutoff of 19 eV against 747 eV, and more than 200 times as many plane waves.',
      to: { blend: 0 },
      ms: 0,
      ease: 'cut',
      hold: 3000,
      terms: ['count', 'ae'],
    },
    {
      id: 'paw',
      narration:
        'So the plane waves carry only the smooth wave. PAW adds the core part back on a fine radial grid inside each sphere, which is why ENCUT only has to describe the smooth curve.',
      to: { blend: 1 },
      ms: 2400,
      terms: ['ps', 'count'],
    },
  ],
};
