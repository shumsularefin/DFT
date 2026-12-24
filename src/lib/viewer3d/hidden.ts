// Which labels stand behind a solid (M18, D-182). A label is drawn on top of the picture, so one whose place is covered
// would seem to name what covers it: in the first view it moves beside the solid with a line to
// its place, and while the reader turns the scene it hides as long as it is covered.
import { textWidth } from '../figure/mathtext';
import type { View } from '../figure/space';
import { trianglesOf } from './posterMesh';
import type { Layer, Vec3 } from './types';

/** The size of a label that names none, in figure pixels. */
const SIZE = 15;

export interface Blockers {
  /** Opaque triangles, nine numbers each. */
  tri: Float32Array;
  /** Opaque balls: centre and radius. */
  balls: number[][];
  /** How far in front of a label a surface must be to count, in scene units (a label may lie on a surface). */
  slack: number;
}

const solid = (l: Layer): boolean =>
  (l.kind === 'mesh' && !l.wireframe && (l.opacity ?? 1) >= 0.8) ||
  (l.kind === 'atoms' && (l.opacity ?? 1) >= 0.8);

/** What can cover a label, gathered once per picture. */
export function blockersOf(layers: readonly Layer[]): Blockers {
  const tri: number[] = [];
  const balls: number[][] = [];
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  const grow = (x: number, y: number, z: number) =>
    [x, y, z].forEach((v, k) => {
      lo[k] = Math.min(lo[k]!, v);
      hi[k] = Math.max(hi[k]!, v);
    });
  for (const l of layers) {
    if (!solid(l)) continue;
    if (l.kind === 'atoms')
      l.positions.forEach((p, i) => {
        const r = Array.isArray(l.radius) ? l.radius[i]! : l.radius;
        balls.push([...p, r]);
        grow(...p);
      });
    if (l.kind === 'mesh')
      for (const v of trianglesOf(l)) {
        const p: Vec3 = [l.positions[3 * v]!, l.positions[3 * v + 1]!, l.positions[3 * v + 2]!];
        tri.push(...p);
        grow(...p);
      }
  }
  const span = Math.max(0, ...hi.map((h, k) => h - lo[k]!));
  return { tri: Float32Array.from(tri), balls, slack: 0.04 * span };
}

/** True when a solid lies between the point and the reader. `toEye` is a unit vector towards the reader. */
export function isHidden(b: Blockers, p: Vec3, toEye: Vec3): boolean {
  const [ex, ey, ez] = toEye;
  for (const [x, y, z, r] of b.balls as [number, number, number, number][]) {
    const d = [x - p[0], y - p[1], z - p[2]] as const;
    const t = d[0] * ex + d[1] * ey + d[2] * ez;
    const off2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - t * t;
    // a label at the middle of a ball names that ball
    if (t > Math.max(r, b.slack) && off2 < r * r) return true;
  }
  const T = b.tri;
  for (let i = 0; i < T.length; i += 9) {
    // Moller-Trumbore, the crossing of a line with a triangle
    const ax = T[i]!;
    const ay = T[i + 1]!;
    const az = T[i + 2]!;
    const ux = T[i + 3]! - ax;
    const uy = T[i + 4]! - ay;
    const uz = T[i + 5]! - az;
    const vx = T[i + 6]! - ax;
    const vy = T[i + 7]! - ay;
    const vz = T[i + 8]! - az;
    const hx = ey * vz - ez * vy;
    const hy = ez * vx - ex * vz;
    const hz = ex * vy - ey * vx;
    const det = ux * hx + uy * hy + uz * hz;
    if (Math.abs(det) < 1e-12) continue;
    const sx = p[0] - ax;
    const sy = p[1] - ay;
    const sz = p[2] - az;
    const u = (sx * hx + sy * hy + sz * hz) / det;
    if (u < 0 || u > 1) continue;
    const qx = sy * uz - sz * uy;
    const qy = sz * ux - sx * uz;
    const qz = sx * uy - sy * ux;
    const v = (ex * qx + ey * qy + ez * qz) / det;
    if (v < 0 || u + v > 1) continue;
    if ((vx * qx + vy * qy + vz * qz) / det > b.slack) return true;
  }
  return false;
}

/**
 * Labels moved clear of the solids that cover them: each goes to the nearest place beside the solid where all of it can
 * be read, tied to its old place by a thin line that runs on behind the solid. One with no free place nearby stays where it
 * is and is not drawn while it is covered.
 */
export function leadLabels(layers: readonly Layer[], groups: readonly string[] | null, view: View): Layer[] {
  const shown = layers.filter((l) => !groups || groups.includes(l.group));
  const b = blockersOf(shown);
  const { R, U, E, s } = view;
  const back: Vec3 = [-E[0], -E[1], -E[2]];
  const flat = (p: Vec3) =>
    [p[0] * R[0] + p[1] * R[1] + p[2] * R[2], p[0] * U[0] + p[1] * U[1] + p[2] * U[2]] as const;
  const box = (text: string, size: number, p: Vec3) => {
    const [x, y] = flat(p);
    return { x, y, w: (textWidth(text, size) + 6) / s, h: (size * 1.2) / s };
  };
  const all = shown.flatMap((l) => (l.kind === 'labels' && !l.inScene ? l.items : []));
  const covered = new Set(all.filter((it) => !it.front && isHidden(b, it.at, E)));
  const taken = all.filter((it) => !covered.has(it)).map((it) => box(it.text, it.size ?? SIZE, it.at));
  const leads = new Map<Layer, [Vec3, Vec3][]>();
  const free = (text: string, size: number, p: Vec3): boolean => {
    const q = box(text, size, p);
    if (taken.some((o) => Math.abs(o.x - q.x) < (o.w + q.w) / 2 && Math.abs(o.y - q.y) < (o.h + q.h) / 2))
      return false;
    return [-0.5, -0.17, 0.17, 0.5].every((f) =>
      [-0.35, 0.35].every((g) => {
        const c = p.map((v, k) => v + R[k]! * q.w * f + U[k]! * q.h * g) as Vec3;
        return !isHidden({ ...b, slack: 0 }, c, E) && !isHidden({ ...b, slack: 0 }, c, back);
      }),
    );
  };
  const out = layers.map((l): Layer => {
    const segments: [Vec3, Vec3][] = [];
    if (l.kind === 'labels') leads.set(l, segments);
    if (l.kind !== 'labels' || !l.items.some((it) => covered.has(it))) return l;
    const items = l.items.map((it) => {
      if (!covered.has(it)) return it;
      const size = it.size ?? SIZE;
      for (let d = 14; d <= 150; d += 8)
        for (let a = 0; a < 16; a++) {
          // straight up first, then outwards on both sides
          const t = Math.PI / 2 + ((a % 2 ? 1 : -1) * Math.ceil(a / 2) * Math.PI) / 8;
          const [x, y] = [(d * Math.cos(t)) / s, (d * Math.sin(t)) / s];
          const at = it.at.map((v, k) => v + R[k]! * x + U[k]! * y) as Vec3;
          if (!free(it.text, size, at)) continue;
          const q = box(it.text, size, at);
          taken.push(q);
          // the line stops at the edge of the words
          const cut = Math.min(
            Math.abs(x) > 1e-9 ? q.w / 2 / Math.abs(x) : 1,
            Math.abs(y) > 1e-9 ? q.h / 2 / Math.abs(y) : 1,
          );
          if (cut < 0.85) segments.push([at.map((v, k) => v + (it.at[k]! - v) * cut) as Vec3, it.at]);
          return { ...it, at, anchor: 'middle' as const };
        }
      return it;
    });
    return { ...l, items };
  });
  return [
    ...out,
    ...[...leads].map(([l, segments]): Layer => ({
      kind: 'lines',
      group: l.group,
      color: 'muted',
      px: 1.2,
      segments,
    })),
  ];
}

/** The layers without the labels that a solid still covers in this view (for the still, which nobody can turn). */
export function withoutHiddenLabels(layers: readonly Layer[], view: Pick<View, 'E'>): Layer[] {
  const b = blockersOf(layers);
  return layers.map((l) =>
    l.kind === 'labels' && !l.inScene
      ? { ...l, items: l.items.filter((it) => it.front || !isHidden(b, it.at, view.E)) }
      : l,
  );
}
