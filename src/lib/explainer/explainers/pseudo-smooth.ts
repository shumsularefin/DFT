// E27: pseudopotentials (M17.7, D-177). Near the nucleus the true (all-electron) valence wave wiggles, because it has to
// stay orthogonal to the core states; outside a core radius r_c it is smooth. A pseudo wave keeps the outside and
// replaces the inside by a smooth curve without nodes. Wiggles need short waves, so the all-electron curve needs many
// more plane waves: the spectrum panel shows where 99 percent of each curve's weight lies, and the plane-wave count
// grows as the cube of that wavenumber. The shapes are invented (the PAW picture lab's), the counting is computed.
// @source S-008, S-009 (a smooth function plus a core correction inside a sphere; the shapes here are illustrative),
// S-031 (hbar^2 / 2m for the cutoff energy)
import { HBAR2_OVER_2M_EV_A2 } from '../../physics/constants';
import { allElectronLike, nodeCount, pseudo } from '../../physics/paw';
import { rect, text } from '../../figure/plot2d';
import type { Prim } from '../../figure/prim';
import { curtain, frame4, quad } from '../../figure/shapes3d';
import { atoms, curve, fmt, labels } from '../../viewer3d/kit';
import type { Layer, Params, Vec3 } from '../../viewer3d/types';
import type { ExplainerDef } from '../types';

const RMAX = 10; // Angstrom
const NR = 1600;
const QMAX = 30; // 1/Angstrom
const NQ = 600;
const XS = 0.9; // drawn x per Angstrom
const ZS = 3.2; // drawn height per unit of the function

/**
 * The sine transform F(q) = integral f(r) sin(q r) dr on a q grid. Successive sines come from the recurrence
 * sin((i+1) t) = 2 cos t sin(i t) - sin((i-1) t), which spares a million sine calls.
 */
function transform(f: (r: number) => number): Float64Array {
  const h = RMAX / NR;
  const fr = Float64Array.from({ length: NR + 1 }, (_, i) => f(i * h));
  return Float64Array.from({ length: NQ + 1 }, (_, k) => {
    const t = ((QMAX * k) / NQ) * h;
    const c = 2 * Math.cos(t);
    let before = 0;
    let now = Math.sin(t);
    let s = 0;
    for (let i = 1; i < NR; i++) {
      s += fr[i]! * now;
      const next = c * now - before;
      before = now;
      now = next;
    }
    return (s + 0.5 * fr[NR]! * now) * h;
  });
}

const qAt = (k: number) => (QMAX * k) / NQ;

/** |F(q)|^2 of the sine transform, on the q grid. */
export function spectrum(f: (r: number) => number): { q: number[]; p: number[] } {
  const F = transform(f);
  return { q: Array.from(F, (_, k) => qAt(k)), p: Array.from(F, (v) => v * v) };
}

function qWithin(p: ArrayLike<number>, frac: number): number {
  let total = 0;
  for (let k = 0; k < p.length; k++) total += p[k]!;
  let s = 0;
  for (let k = 0; k < p.length; k++) {
    s += p[k]!;
    if (s >= frac * total) return qAt(k);
  }
  return QMAX;
}

/** Smallest q (1/Angstrom) below which the fraction `frac` of the spectral weight lies. */
export const qNeeded = (f: (r: number) => number, frac = 0.99): number => qWithin(spectrum(f).p, frac);

/** Cutoff energy for a wavenumber, eV. */
export const encutFor = (q: number) => HBAR2_OVER_2M_EV_A2 * q * q;

export const curves = (rc: number) => ({ ae: (r: number) => allElectronLike(r, rc), ps: pseudo });

const cache = new Map<string, Float64Array>();
function kept(kind: 'ae' | 'ps', rc: number): Float64Array {
  const key = kind === 'ps' ? 'ps' : `ae${rc.toFixed(2)}`;
  let hit = cache.get(key);
  if (!hit) cache.set(key, (hit = transform(curves(rc)[kind])));
  return hit;
}

/** Spectrum and 99 percent wavenumber of the wave on show. The transform is linear, so a mix of waves is a mix of transforms. */
export function mixedSpectrum(rc: number, blend: number): { F: Float64Array; q99: number } {
  const a = kept('ae', rc);
  const s = kept('ps', rc);
  const F = a.map((v, k) => (1 - blend) * v + blend * s[k]!);
  return {
    F,
    q99: qWithin(
      F.map((v) => v * v),
      0.99,
    ),
  };
}

const nodes = new Map<number, number>();
/** Nodes of the all-electron wave inside the core, counted once per radius. */
function nodesIn(rc: number): number {
  let n = nodes.get(rc);
  if (n === undefined) nodes.set(rc, (n = nodeCount(curves(rc).ae, rc)));
  return n;
}

function build(p: Params) {
  const rc = Number(p.rc);
  const blend = Number(p.blend);
  const { ae, ps } = curves(rc);
  const at = (r: number, y: number, z: number): Vec3 => [r * XS - 2.7, y, z];
  const pts = (f: (r: number) => number, y: number, r1 = 6): Vec3[] =>
    Array.from({ length: 181 }, (_, i) => {
      // twice as many points inside the core, where the wave turns quickly
      const r = i <= 120 ? (rc * i) / 120 : rc + ((r1 - rc) * (i - 120)) / 60;
      return at(r, y, f(r) * ZS);
    });
  const mixed = (r: number) => (1 - blend) * ae(r) + blend * ps(r);
  const foot = (q: Vec3): Vec3 => [q[0], q[1], 0];
  const wave = pts(mixed, 0);
  const tone = blend > 0.98 ? 'green' : 'orange';
  const [lo, hi] = [-1.75, 2.9];
  const W = 0.9; // half-depth of the core slab
  const c = [at(0, -W, lo), at(rc, -W, lo), at(rc, W, lo), at(0, W, lo)] as const;
  const layers: Layer[] = [
    // the core region: a floor, a back wall and the edge at r_c
    quad(c[0], c[1], c[2], c[3], 'amber', 'core', { opacity: 0.4, name: 'Inside the core radius' }),
    quad(at(0, W, lo), at(rc, W, lo), at(rc, W, hi), at(0, W, hi), 'amber', 'core', { opacity: 0.28 }),
    quad(at(rc, -W, lo), at(rc, W, lo), at(rc, W, hi), at(rc, -W, hi), 'crimson', 'rc', {
      opacity: 0.16,
      name: 'The core radius r_c',
    }),
    frame4(at(rc, -W, lo), at(rc, W, lo), at(rc, W, hi), at(rc, -W, hi), 'crimson', 'rc', 2),
    curve([at(0, 0, 0), at(6.2, 0, 0)], 'ink', 'axis', { px: 1.3 }),
    ...(blend > 0.02 ? [curve(pts(ae, 0.35), 'orange', 'ae', { name: 'All-electron wave', px: 2 })] : []),
    curtain(wave, foot, tone, tone === 'green' ? 'ps' : 'ae', { opacity: 1, max: 181 }),
    // lifted a little towards the reader, so the outline lies on the filled shape and not in it
    curve(
      wave.map(([x, y, z]): Vec3 => [x - 0.08, y - 0.28, z + 0.1]),
      'ink',
      tone === 'green' ? 'ps' : 'ae',
      {
        name: blend > 0.5 ? 'Pseudo wave' : 'All-electron wave',
        px: 2.2,
      },
    ),
    atoms([at(0, 0, 0)], 0.24, 'rust', 'nucleus', { name: 'Nucleus' }),
    labels([{ text: '$r_c$', at: at(rc, -W, hi + 0.3), color: 'crimson', size: 19 }], 'rc'),
    labels([{ text: 'nucleus', at: at(-0.35, 0, 0), color: 'rust', anchor: 'end' }], 'nucleus'),
    labels([{ text: 'core: replaced', at: at(rc / 2, -W, lo - 0.3), color: 'amber' }], 'core'),
    labels([{ text: 'outside: kept', at: at(3.8, -W, lo - 0.3) }], 'axis'),
    labels(
      [
        blend > 0.98
          ? { text: 'pseudo wave', at: at(3.6, 0, 1.5), color: 'green', size: 16 }
          : {
              text: blend > 0.02 ? 'smoothing' : 'true wave',
              at: at(3.6, 0, 1.5),
              color: 'orange',
              size: 16,
            },
      ],
      blend > 0.98 ? 'ps' : 'ae',
    ),
  ];
  return {
    layers,
    describe:
      `A wave runs out from the nucleus. The all-electron wave has ${nodesIn(rc)} nodes inside r_c = ${fmt(rc, 1)} Angstrom; ` +
      `outside it equals the smooth wave. The filled wave is ${fmt(100 * blend, 0)} percent of the way to the pseudo wave, which has no nodes.`,
    readouts: [
      { label: '$r_c$', value: `${fmt(rc, 1)} Å` },
      { label: 'nodes inside', value: String(nodesIn(rc)) },
    ],
    camera: { eye: [-2.6, -9, 3.2] as Vec3, up: [0, 0, 1] as Vec3 },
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
      color: 'orange',
      label: 'psi_AE',
      meaning: 'The true valence wave: it wiggles near the nucleus.',
      groups: ['ae', 'spec-ae', 'ball-ae'],
    },
    {
      id: 'ps',
      color: 'green',
      label: 'pseudo psi',
      meaning: 'The smooth stand-in: the same outside r_c, no nodes inside.',
      groups: ['ps', 'spec-ps', 'ball-ps'],
    },
    {
      id: 'rc',
      color: 'crimson',
      label: 'r_c',
      meaning: 'The core radius: inside it the wave is replaced.',
      groups: ['rc', 'core'],
    },
    {
      id: 'count',
      color: 'crimson',
      label: 'N_PW',
      meaning: 'Plane waves needed: they fill a sphere of radius q_max, so the count grows as its cube.',
      groups: ['q-now', 'ball-ae', 'ball-ps'],
    },
  ],
  views: [{ id: 'main', title: 'All-electron and pseudo wave', build }],
  art: [
    {
      id: 'count',
      title: 'Plane waves needed',
      build(p, { W, H }) {
        const rc = Number(p.rc);
        const { q99 } = mixedSpectrum(rc, Number(p.blend));
        const small = mixedSpectrum(rc, 1).q99;
        const s = (H * 0.34) / 14; // the ball of q = 14 fills the panel
        const ratio = (q99 / small) ** 3;
        const y = H * 0.38;
        const out: Prim[] = [
          {
            k: 'circle',
            x: W * 0.32,
            y,
            r: q99 * s,
            fill: 'orange',
            stroke: 'ink',
            w: 1.3,
            ball: true,
            g: 'ball-ae',
          },
          {
            k: 'circle',
            x: W * 0.8,
            y,
            r: small * s,
            fill: 'green',
            stroke: 'ink',
            w: 1.3,
            ball: true,
            g: 'ball-ps',
          },
          rect(W * 0.62, H - 47, 1, 38, { fill: 'muted' }),
          text('this wave', W * 0.32, H - 32, 13, { anchor: 'middle', fill: 'orange', g: 'ball-ae' }),
          text(ratio < 1.05 ? '1×' : `${fmt(ratio, ratio < 9.95 ? 1 : 0)}×`, W * 0.32, H - 11, 18, {
            anchor: 'middle',
            weight: 600,
            g: 'ball-ae',
          }),
          text('pseudo wave', W * 0.8, H - 32, 13, { anchor: 'middle', fill: 'green', g: 'ball-ps' }),
          text('1×', W * 0.8, H - 11, 18, { anchor: 'middle', weight: 600, g: 'ball-ps' }),
        ];
        return {
          prims: out,
          describe:
            `Two balls of radius q_max. The volume, and so the number of plane waves, of the wave on show is ` +
            `${fmt(ratio, ratio < 9.95 ? 1 : 0)} times that of the pseudo wave.`,
        };
      },
    },
  ],
  plots: [
    {
      id: 'spectrum',
      title: 'Plane-wave content',
      build(p) {
        const rc = Number(p.rc);
        const blend = Number(p.blend);
        const { F, q99 } = mixedSpectrum(rc, blend);
        const ps = mixedSpectrum(rc, 1);
        let top = 0;
        for (const v of kept('ae', rc)) top = Math.max(top, Math.abs(v));
        for (const v of ps.F) top = Math.max(top, Math.abs(v));
        const norm = (G: Float64Array): [number, number][] => {
          const out: [number, number][] = [];
          for (let k = 0; k <= NQ; k += 4) out.push([qAt(k), Math.abs(G[k]!) / top]);
          return out;
        };
        const smoothNow = blend > 0.98;
        return {
          xLabel: '$q$ (1/Å)',
          yLabel: '$|F(q)|$',
          xRange: [0, 20],
          yRange: [0, 1.05],
          series: [
            { id: 'spec-ps', label: '', points: norm(ps.F), color: 'green' },
            {
              id: smoothNow ? 'spec-ps' : 'spec-ae',
              label: '',
              points: norm(F),
              color: smoothNow ? 'green' : 'orange',
              fill: true,
            },
          ],
          markers: [
            { id: 'q-now', x: q99, label: `99 % below ${fmt(q99, q99 < 9.95 ? 2 : 1)}`, color: 'crimson' },
          ],
          describe:
            `How much of the wave on show sits in plane waves of wavenumber q. 99 percent of it lies below ${fmt(q99, 1)} per ` +
            `Angstrom, a cutoff of ${fmt(encutFor(q99), 0)} eV. The pseudo wave needs ${fmt(ps.q99, 2)} per Angstrom ` +
            `(${fmt(encutFor(ps.q99), 0)} eV).`,
        };
      },
    },
  ],
  beats: [
    {
      id: 'ae',
      narration:
        'The true valence wave wiggles near the nucleus: inside the core radius it crosses zero several times. Wiggles are made of short waves, so its spectrum reaches far to the right.',
      to: { blend: 0, rc: 1.5 },
      ms: 0,
      hold: 5000,
      terms: ['ae', 'rc'],
    },
    {
      id: 'smooth',
      narration:
        'Keep the outside and smooth the inside. Beyond r_c nothing changes; inside, the wiggles melt into a pseudo wave with no nodes, and the short waves leave the spectrum.',
      to: { blend: 1 },
      ms: 6000,
      hold: 3600,
      terms: ['ps', 'rc'],
    },
    {
      id: 'cost',
      narration:
        'Put the wiggles back to see the cost. 99 percent of the pseudo wave lies below 2.25 per Å, the wiggly one needs 14.0: a cutoff of 19 eV against 747 eV, and more than 200 times as many plane waves.',
      to: { blend: 0 },
      ms: 4000,
      hold: 4600,
      terms: ['count', 'ae'],
    },
    {
      id: 'paw',
      narration:
        'So the plane waves carry only the smooth wave. PAW adds the core part back on a fine radial grid inside each sphere, which is why ENCUT only has to describe the smooth curve.',
      to: { blend: 1 },
      ms: 4000,
      hold: 4600,
      terms: ['ps', 'count'],
    },
  ],
};
