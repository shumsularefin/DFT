import { describe, expect, it } from 'vitest';
import { beatAt, beatSettled, beatStart, between, compile, ease, sample } from './timeline';
import type { ExplainerDef } from './types';
import type { ParamDef } from '../viewer3d/types';

const params: ParamDef[] = [
  { kind: 'slider', id: 'x', label: 'x', min: 0, max: 10, step: 0.1, value: 0, physics: true },
  { kind: 'step', id: 'n', label: 'n', min: 0, max: 10, value: 0, physics: true },
  {
    kind: 'select',
    id: 'm',
    label: 'm',
    value: 'a',
    options: [
      { value: 'a', label: 'a' },
      { value: 'b', label: 'b' },
    ],
  },
  { kind: 'time', id: 't', label: 't', period: 1, value: 0 },
];

const def = {
  id: 'toy',
  params,
  beats: [
    { id: 'one', narration: 'first beat narration here', to: { x: 2 }, ms: 1000, hold: 500, ease: 'linear' },
    {
      id: 'two',
      narration: 'second beat narration here',
      to: { n: 4, m: 'b' },
      ms: 1000,
      hold: 0,
      ease: 'linear',
    },
    { id: 'three', narration: 'third beat narration here', to: { t: 1.5 }, ms: 0, hold: 100 },
  ],
} as unknown as ExplainerDef;

describe('ease', () => {
  it('starts at 0, ends at 1 and stays monotone', () => {
    for (const k of ['linear', 'inOut', 'out'] as const) {
      expect(ease(k, 0)).toBe(0);
      expect(ease(k, 1)).toBe(1);
      let last = -1;
      for (let i = 0; i <= 20; i++) {
        const v = ease(k, i / 20);
        expect(v).toBeGreaterThanOrEqual(last);
        last = v;
      }
    }
    expect(ease('cut', 0)).toBe(1);
    expect(ease('inOut', 0.5)).toBeCloseTo(0.5, 12);
  });
});

describe('compile', () => {
  it('carries values from beat to beat and adds up the time', () => {
    const c = compile(def);
    expect(c.start).toEqual({ x: 0, n: 0, m: 'a', t: 0 });
    expect(c.ends[1]).toEqual({ x: 2, n: 4, m: 'b', t: 0 });
    expect(c.starts).toEqual([0, 1500, 2500]);
    expect(c.total).toBe(2600);
  });
  it('turns every tween into a cut under reduced motion', () => {
    const c = compile(def, true);
    expect(c.spans.every((s) => s.ms === 0 && s.ease === 'cut')).toBe(true);
    expect(c.total).toBe(600);
    expect(sample(def, c, 0).params.x).toBe(2);
  });
});

describe('sample', () => {
  const c = compile(def);
  it('glides numbers and holds at the end values', () => {
    expect(sample(def, c, 500).params.x).toBeCloseTo(1, 12);
    expect(sample(def, c, 500).phase).toBe('tween');
    expect(sample(def, c, 1200).params.x).toBe(2);
    expect(sample(def, c, 1200).phase).toBe('hold');
  });
  it('steps integers one at a time and never past the target', () => {
    const seen = new Set<number>();
    for (let t = 1500; t <= 2500; t += 10) seen.add(sample(def, c, t).params.n as number);
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4]);
  });
  it('switches a choice as its beat starts', () => {
    expect(sample(def, c, 1499).params.m).toBe('a');
    expect(sample(def, c, 1501).params.m).toBe('b');
  });
  it('wraps a time parameter into its period', () => {
    expect(sample(def, c, 2600).params.t).toBeCloseTo(0.5, 12);
  });
  it('clamps time to the timeline', () => {
    expect(sample(def, c, -50).t).toBe(0);
    expect(sample(def, c, 99999).beat).toBe(2);
  });
});

describe('beat helpers', () => {
  const c = compile(def);
  it('finds beats and their starts', () => {
    expect(beatAt(c, 0)).toBe(0);
    expect(beatAt(c, 1500)).toBe(1);
    expect(beatAt(c, 2599)).toBe(2);
    expect(beatStart(c, 1)).toBe(1500);
    expect(beatStart(c, 9)).toBe(2500);
    expect(beatSettled(c, 0)).toBe(1000);
  });
  it('between with k = 0 keeps the old choice', () => {
    expect(between(params, c.start, c.ends[1]!, 0)).toEqual(c.start);
  });
});
