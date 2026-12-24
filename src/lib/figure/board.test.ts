// The board of an explainer (M18, D-182): one clock, several panels. First on a small story whose picture is known, then
// the same promises over every registered explainer at several moments of every beat.
import { describe, expect, it } from 'vitest';
import { PlayerClock } from '../explainer/clock';
import { EXPLAINERS } from '../explainer/eager';
import { beatSettled } from '../explainer/timeline';
import type { Beat, ExplainerDef } from '../explainer/types';
import type { Params, Vec3 } from '../viewer3d/types';
import { Board, grown, HALF, MAIN, seconds, smooth, WIDE, type BoardFrame } from './board';
import { mathPlain, textWidth } from './mathtext';
import type { Panel, Prim, TextPrim } from './prim';

/* A small story */

const beat = (id: string, to: Params, o: Partial<Beat> = {}): Beat => ({
  id,
  to,
  ms: 1000,
  hold: 1000,
  narration: `The beat called ${id} of the test story.`,
  ...o,
});
const FRONT = { eye: [0, -1, 0] as Vec3, zoom: 1 };
const RIGHT = { eye: [1, 0, 0] as Vec3, zoom: 1 };
const story = (o: Partial<ExplainerDef> = {}): ExplainerDef => ({
  id: 'story',
  title: 'Story',
  summary: 'A story for the tests.',
  badge: 'illustrative',
  sources: ['S-068'],
  params: [
    { id: 'x', label: 'x', kind: 'slider', min: 0, max: 4, step: 0.1, value: 0, physics: true },
    { id: 'n', label: 'n', kind: 'step', min: 0, max: 4, value: 0, physics: true },
  ],
  equation: String.raw`\htmlData{term=x}{x}`,
  terms: [{ id: 'x', label: 'x', meaning: 'the place of the dot', groups: ['dot'] }],
  views: [
    {
      id: 'main',
      title: 'Space',
      sway: 0,
      build: (p) => ({
        describe: `A dot at x = ${Number(p.x).toFixed(2)} beside a fixed one.`,
        layers: [
          {
            kind: 'atoms',
            positions: [
              [Number(p.x), 0, 0],
              [0, 3, 1],
            ],
            radius: 0.4,
            color: 'teal',
            group: 'dot',
          },
        ],
      }),
    },
  ],
  beats: [
    beat('one', { x: 2 }, { camera: FRONT }),
    beat('two', { x: 4, n: 4 }, { camera: RIGHT }),
    beat('three', { x: 1 }, { camera: FRONT, ease: 'cut' }),
  ],
  ...o,
});
const table = (id: string) => ({
  id,
  title: id,
  build: () => ({ columns: ['a'], rows: [{ cells: ['1'] }], caption: `Table ${id}.` }),
});
const centres = (p: Panel) => p.prims.flatMap((q) => (q.k === 'circle' ? [[q.x, q.y]] : []));
const apart = (a: BoardFrame, b: BoardFrame) => {
  const [p, q] = [centres(a.panels[0]!), centres(b.panels[0]!)];
  // drawn far to near, so the order may differ between two views: compare as sets
  return Math.max(...p.map(([x, y]) => Math.min(...q.map(([u, v]) => Math.hypot(x! - u!, y! - v!)))));
};

describe('a board', () => {
  it('gives the main panel to the view, or to the drawing that leads', () => {
    const art = {
      id: 'drawing',
      title: 'Drawing',
      build: (_: Params, size: { W: number; H: number }) => ({
        prims: [{ k: 'text', x: size.W, y: 1, s: 'corner', size: 12 } as Prim],
        describe: 'A drawing with its size written in the corner.',
      }),
    };
    const a = new Board(story({ art: [art] }));
    expect(a.side.map((s) => s.id)).toEqual(['drawing']);
    const b = new Board(story({ art: [art], lead: 'drawing' }));
    expect(b.side.map((s) => s.id)).toEqual(['view']);
    const main = b.render(0).panels[0]!;
    expect(main.prims[0]).toMatchObject({ s: 'corner', x: MAIN.W });
  });

  it('gives an odd number of side panels one wide one, so rows stay full', () => {
    const sizes = (n: number) =>
      new Board(story({ tables: Array.from({ length: n }, (_, i) => table(`t${i}`)) })).side.map(
        (s) => s.size,
      );
    expect(sizes(1)).toEqual([WIDE]);
    expect(sizes(2)).toEqual([HALF, HALF]);
    expect(sizes(3)).toEqual([WIDE, HALF, HALF]);
  });

  it('joins what every panel says', () => {
    const f = new Board(story({ tables: [table('one')] })).render(0);
    expect(f.describe).toBe('A dot at x = 0.00 beside a fixed one. Table one.');
  });

  it('depends on the time alone, not on what was shown before', () => {
    const b = new Board(story());
    const before = JSON.stringify(b.render(700));
    for (const t of [0, 5900, 2600]) b.render(t);
    expect(JSON.stringify(b.render(700))).toBe(before);
    expect(JSON.stringify(new Board(story()).render(700))).toBe(before);
  });

  it('stays at the ends for a time outside the story', () => {
    const b = new Board(story());
    expect(b.render(-50)).toEqual(b.render(0));
    expect(b.render(1e9)).toEqual(b.render(b.c.total));
  });

  it('moves the camera between beats without a jump', () => {
    const b = new Board(
      story({
        beats: [
          beat('one', { x: 2 }, { camera: FRONT }),
          beat('two', { x: 1 }, { camera: RIGHT }),
          beat('three', { x: 3 }, { camera: FRONT }),
        ],
      }),
    );
    for (let t = 0; t < b.c.total; t += 16)
      expect(apart(b.render(t), b.render(t + 16)), `${t} ms`).toBeLessThan(25);
    for (const t of b.c.starts.slice(1))
      expect(apart(b.render(t - 0.01), b.render(t + 0.01))).toBeLessThan(0.1);
  });

  it('has the camera of the beat in place when the beat rests', () => {
    const b = new Board(story());
    // seen from the right, both dots differ in y (3 units across), not in x
    const [p, q] = centres(b.render(b.c.starts[2]! - 1).panels[0]!);
    const seen = Math.abs(p![0]! - q![0]!) / Math.abs(p![1]! - q![1]!);
    expect(seen).toBeCloseTo(3, 5);
  });

  it('shows the finished picture when the reader steps to a beat, also one that cuts', () => {
    const b = new Board(story());
    b.c.starts.forEach((_, i) => {
      const end = (b.c.starts[i + 1] ?? b.c.total + 1) - 1;
      expect(apart(b.render(beatSettled(b.c, i)), b.render(end)), `beat ${i}`).toBeLessThan(1);
    });
  });

  it('cuts to finished pictures under reduced motion, camera included', () => {
    const b = new Board(story(), true);
    const full = new Board(story());
    b.c.starts.forEach((t, i) => {
      const f = b.render(t);
      expect(f.sample.progress).toBe(1);
      expect(f.sample.params).toEqual(b.c.ends[i]);
      const end = (full.c.starts[i + 1] ?? full.c.total + 1) - 1;
      expect(apart(f, full.render(end)), `beat ${i}`).toBeLessThan(1);
    });
  });

  it('turns to the reader about the middle of the scene', () => {
    const b = new Board(story());
    expect(b.render(500, { yaw: 0, pitch: 0 })).toEqual(b.render(500));
    expect(apart(b.render(500, { yaw: 0.5, pitch: 0 }), b.render(500))).toBeGreaterThan(5);
  });
});

describe('running values', () => {
  const seen: Params[] = [];
  const def = story();
  const spy = story({
    views: [{ ...def.views[0]!, build: (p) => (seen.push(p), def.views[0]!.build(p)) }],
  });
  const at = (t: number) => {
    seen.length = 0;
    new Board(spy).render(t);
    return seen[seen.length - 1]!;
  };
  it('gives a whole step and its exact value side by side', () => {
    // half way through beat two, which counts n from 0 to 4: exactly 2; a quarter of the time is an eighth of the way
    expect([at(2500).n, smooth(at(2500), 'n')]).toEqual([2, 2]);
    expect([at(2250).n, smooth(at(2250), 'n')]).toEqual([0, 0.5]);
    expect([at(3500).n, smooth(at(3500), 'n')]).toEqual([4, 4]);
    expect(smooth(at(2500), 'x')).toBe(at(2500).x);
    expect(smooth({ n: 3 }, 'n')).toBe(3); // without a board
  });
  it('counts story time in seconds', () => {
    expect(seconds(at(3500))).toBe(3.5);
    expect(seconds({})).toBe(0);
  });
  it('grows item i while the count passes from i to i + 1', () => {
    expect([grown(1.5, 0), grown(1.5, 2), grown(3, 2), grown(0, 0)]).toEqual([1, 0, 1, 0]);
    expect(grown(1.5, 1)).toBe(0.75); // it slows down as it arrives
    expect(grown(1.2, 1)).toBeLessThan(grown(1.3, 1));
  });
});

describe('the loop of the player', () => {
  it('comes back to the first picture after the last one has been held', () => {
    const b = new Board(story());
    const clock = new PlayerClock(b.c);
    clock.loop = true;
    clock.play(0);
    let before = 0;
    for (let now = 0; clock.wrapped === 0; now += 16) {
      before = clock.t;
      clock.tick(now);
      expect(now).toBeLessThan(b.c.total + 100);
    }
    // the jump starts from a picture at rest, lands exactly on the still, and the story goes on
    expect(b.render(before).sample).toMatchObject({ beat: 2, phase: 'hold' });
    expect(clock.t).toBe(0);
    expect(clock.playing).toBe(true);
    expect(b.render(clock.t)).toEqual(new Board(story()).render(0));
  });
  it('stops at the end when it does not loop', () => {
    const b = new Board(story());
    const clock = new PlayerClock(b.c);
    clock.play(0);
    for (let now = 0; now < b.c.total + 1000; now += 100) clock.tick(now);
    expect([clock.t, clock.playing]).toEqual([b.c.total, false]);
  });
});

/* Every explainer */

/** Triangles a still may use (Explainer.astro). */
const STILL_TRIANGLES = 900;
/** Shapes in one panel at one moment: more than this is slow to paint and too fine to see. */
const MAX_SHAPES = 3000;
/** Label widths are estimated, so a few pixels over the edge are not an error. */
const SLACK = 4;

const nameOf = (p: Prim) => (p.k === 'text' ? `"${p.s}"` : `${p.k}${p.g ? ` of ${p.g}` : ''}`);
const boxOfText = (p: TextPrim) => {
  const w = textWidth(p.s, p.size);
  const x0 = p.x - (p.anchor === 'middle' ? w / 2 : p.anchor === 'end' ? w : 0);
  return { x0, x1: x0 + w, y0: p.y - 0.75 * p.size, y1: p.y + 0.25 * p.size };
};
const finite = (p: Prim) =>
  (p.k === 'path' ? p.p : p.k === 'circle' ? [p.x, p.y, p.r] : [p.x, p.y, p.size]).every(Number.isFinite) &&
  Number.isFinite(p.w ?? 1) &&
  Number.isFinite(p.op ?? 1);
/** Drawn, and at least partly in the panel. */
const visible = (p: Prim, { W, H }: Panel) => {
  if ((p.op ?? 1) < 0.05) return false;
  if (p.k !== 'path') return p.x > 0 && p.x < W && p.y > 0 && p.y < H;
  for (let i = 0; i < p.p.length; i += 2)
    if (p.p[i]! >= 0 && p.p[i]! <= W && p.p[i + 1]! >= 0 && p.p[i + 1]! <= H) return true;
  return false;
};
const RAW = /[_^$]|\bNaN\b|undefined|Infinity|\b(sigma|psi|rho|alpha|beta|hbar)\b/;

type Rule = 'finite' | 'inside' | 'size' | 'lit' | 'describe' | 'raw' | 'count';
interface Survey {
  board: Board;
  found: Record<Rule, string[]>;
}

/** One pass over the story of an explainer: the start, the middle, the settled picture and the end of every beat. */
function survey(def: ExplainerDef): Survey {
  const board = new Board(def);
  const found: Survey['found'] = {
    finite: [],
    inside: [],
    size: [],
    lit: [],
    describe: [],
    raw: [],
    count: [],
  };
  const names = ['main', ...board.side.map((s) => s.id)];
  const sizes = [MAIN, ...board.side.map((s) => s.size)];
  board.c.spans.forEach((span, i) => {
    const t0 = board.c.starts[i]!;
    const moments = [...new Set([0, 0.4 * span.ms, span.ms, span.ms + span.hold - 1])];
    moments.forEach((dt, m) => {
      const f = board.render(t0 + dt);
      const say = (rule: Rule, s: string) =>
        found[rule].push(`beat ${i + 1} "${def.beats[i]!.id}", ${((t0 + dt) / 1000).toFixed(2)} s: ${s}`);
      const drawn = new Set<string>();
      if (f.panels.length !== names.length) say('size', `${f.panels.length} panels, not ${names.length}`);
      f.panels.forEach((panel, k) => {
        const where = names[k]!;
        if (panel.W !== sizes[k]!.W || panel.H !== sizes[k]!.H)
          say('size', `${where} is ${panel.W} x ${panel.H}`);
        if (panel.prims.length > MAX_SHAPES) say('count', `${where} has ${panel.prims.length} shapes`);
        for (const p of panel.prims) {
          if (!finite(p)) say('finite', `${where}: ${nameOf(p)}`);
          if (p.g && visible(p, panel)) drawn.add(p.g);
          if (p.k !== 'text' || (p.op ?? 1) < 0.05) continue;
          const b = boxOfText(p);
          const over = Math.max(-b.x0, -b.y0, b.x1 - panel.W, b.y1 - panel.H);
          if (over > SLACK) say('inside', `${where}: ${nameOf(p)} is ${over.toFixed(0)} px outside`);
          if (RAW.test(mathPlain(p.s))) say('raw', `${where}: ${nameOf(p)} reads "${mathPlain(p.s)}"`);
        }
      });
      if (f.describe.trim().length < 20 || /NaN|undefined|Infinity/.test(f.describe))
        say('describe', `"${f.describe.slice(0, 80)}"`);
      // a term may light shapes that grow during the beat: they are there when it rests
      if (m === moments.length - 1)
        for (const id of f.sample.terms) {
          const groups = def.terms.find((x) => x.id === id)?.groups ?? [];
          if (!groups.some((g) => drawn.has(g)))
            say('lit', `term "${id}" lights nothing (${groups.join(', ')})`);
        }
    });
  });
  return { board, found };
}
const brief = (list: string[]) =>
  list.length > 8 ? [...list.slice(0, 8), `and ${list.length - 8} more`] : list;

/** Values as the panels get them: a time runs round its period, so its end is its beginning. */
const wrapped = (def: ExplainerDef, p: Params): Params =>
  Object.fromEntries(
    def.params.map((d) => {
      const v = p[d.id]!;
      if (typeof v !== 'number') return [d.id, v];
      const x = d.kind === 'time' && d.period > 0 ? v - d.period * Math.floor(v / d.period + 1e-9) : v;
      return [d.id, Math.round(x * 1e9) / 1e9 + 0];
    }),
  );

/** The box around the shapes of every group of a panel. */
const boxes = (p: Panel) => {
  const out = new Map<string, number[]>();
  for (const q of p.prims) {
    const pts = q.k === 'path' ? q.p : [q.x, q.y];
    const b = out.get(q.g ?? '') ?? [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pts.length; i += 2) {
      b[0] = Math.min(b[0]!, pts[i]!);
      b[1] = Math.min(b[1]!, pts[i + 1]!);
      b[2] = Math.max(b[2]!, pts[i]!);
      b[3] = Math.max(b[3]!, pts[i + 1]!);
    }
    out.set(q.g ?? '', b);
  }
  return out;
};

describe.each([...EXPLAINERS.keys()])('%s on the board', { timeout: 20_000 }, (id) => {
  const def = EXPLAINERS.get(id)!;
  let once: Survey | undefined;
  const get = () => (once ??= survey(def));
  const none = (rule: Rule) => expect(brief(get().found[rule])).toEqual([]);

  it('starts live with the picture the server printed', () => {
    const { board } = get();
    const live = board.render(0);
    const still = new Board(def).render(0, undefined, { maxTriangles: STILL_TRIANGLES });
    const groups = def.beats[0]!.groups;
    const triangles = def.views[0]
      ? def.views[0]
          .build(live.sample.params)
          .layers.reduce(
            (n, l) =>
              l.kind === 'mesh' && (!groups || groups.includes(l.group))
                ? n + (l.indices ?? l.positions).length / 3
                : n,
            0,
          )
      : 0;
    if (triangles <= STILL_TRIANGLES) expect(still).toEqual(live);
    else {
      // a big surface is printed with fewer triangles: the same shapes in the same places, to within a few pixels
      expect(still.describe).toBe(live.describe);
      expect(still.readouts).toEqual(live.readouts);
      const texts = (f: BoardFrame) => f.panels.map((p) => p.prims.filter((q) => q.k === 'text'));
      expect(texts(still)).toEqual(texts(live));
      live.panels.forEach((p, i) => {
        const b = boxes(still.panels[i]!);
        for (const [g, want] of boxes(p)) {
          const off = Math.max(...want.map((x, k) => Math.abs(x - (b.get(g)?.[k] ?? Infinity))));
          expect(off, `${g || 'shapes without a group'}: the still is ${off.toFixed(0)} px off`).toBeLessThan(
            6,
          );
        }
      });
    }
  });
  it('has only finite coordinates', () => none('finite'));
  it('keeps all text inside its panel', () => none('inside'));
  it('keeps the size of every panel through the story', () => none('size'));
  it('lights a drawn shape with every term of a beat', () => none('lit'));
  it('describes every moment', () => none('describe'));
  it('shows no program text or broken number in a label', () => none('raw'));
  it(`draws at most ${MAX_SHAPES} shapes in a panel`, () => none('count'));
  it('ends on a picture at rest and begins again with the still', () => {
    const { board } = get();
    const { c } = board;
    expect(c.spans[c.spans.length - 1]!.hold).toBeGreaterThan(300);
    const end = board.render(c.total);
    expect(end.sample).toMatchObject({ beat: def.beats.length - 1, phase: 'hold' });
    expect(wrapped(def, end.sample.params)).toEqual(wrapped(def, c.ends[c.ends.length - 1]!));
    expect(board.render(0)).toEqual(new Board(def).render(0));
  });
  it('shows finished pictures under reduced motion', () => {
    const board = new Board(def, true);
    def.beats.forEach((b, i) => {
      const f = board.render(beatSettled(board.c, i));
      expect(f.sample.beat, b.id).toBe(i);
      expect(f.sample.progress, b.id).toBe(1);
      expect(wrapped(def, f.sample.params), b.id).toEqual(wrapped(def, board.c.ends[i]!));
      expect(
        f.panels.every((p) => p.prims.length > 0 && p.prims.every(finite)),
        b.id,
      ).toBe(true);
    });
  });
});
