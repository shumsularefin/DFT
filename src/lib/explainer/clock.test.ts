import { describe, expect, it } from 'vitest';
import { FrameGovernor, PlayerClock } from './clock';
import type { Compiled } from './timeline';

const c = {
  starts: [0, 1500, 2500],
  total: 3000,
  spans: [
    { ms: 1000, hold: 500, ease: 'linear' },
    { ms: 500, hold: 500, ease: 'linear' },
    { ms: 0, hold: 500, ease: 'cut' },
  ],
} as unknown as Compiled;

describe('PlayerClock', () => {
  it('plays in real time and stops at the end', () => {
    const k = new PlayerClock(c);
    k.play(100);
    k.tick(300);
    expect(k.t).toBe(200);
    for (let now = 300; now < 5000; now += 16) k.tick(now);
    expect(k.t).toBe(3000);
    expect(k.playing).toBe(false);
  });
  it('starts again at the end while looping, and counts the restarts', () => {
    const k = new PlayerClock(c);
    k.loop = true;
    k.play(0);
    for (let now = 0; now <= 3000; now += 100) k.tick(now);
    expect(k.playing).toBe(true);
    expect(k.wrapped).toBe(1);
    expect(k.t).toBe(0);
    k.tick(3100);
    expect(k.t).toBe(100);
  });
  it('treats a long gap as at most 250 ms', () => {
    const k = new PlayerClock(c);
    k.play(0);
    k.tick(10_000);
    expect(k.t).toBe(250);
  });
  it('starts over when played at the end', () => {
    const k = new PlayerClock(c);
    k.seek(3000);
    k.play(0);
    expect(k.t).toBe(0);
  });
  it('steps to the finished picture of the next beat while paused', () => {
    const k = new PlayerClock(c);
    k.next();
    expect(k.t).toBe(2000);
    expect(k.beat).toBe(1);
    k.next();
    expect(k.t).toBe(2500);
    k.next();
    expect(k.beat).toBe(2);
  });
  it('steps to beat starts while playing', () => {
    const k = new PlayerClock(c);
    k.play(0);
    k.next();
    expect(k.t).toBe(1500);
  });
  it('goes back a beat, or to the start of this one after a while', () => {
    const k = new PlayerClock(c);
    k.seek(2000);
    k.prev();
    expect(k.t).toBe(1000);
    k.prev();
    expect(k.t).toBe(0);
    k.play(0);
    k.seek(2400);
    k.prev();
    expect(k.t).toBe(1500);
  });
});

describe('FrameGovernor', () => {
  it('updates every frame while builds are fast', () => {
    const g = new FrameGovernor();
    g.record(0, 2);
    expect(g.shouldUpdate(1)).toBe(true);
  });
  it('backs off when builds are slow and recovers', () => {
    const g = new FrameGovernor();
    for (let i = 0; i < 10; i++) g.record(i * 50, 20);
    expect(g.interval).toBe(50);
    expect(g.shouldUpdate(460)).toBe(false);
    for (let i = 0; i < 30; i++) g.record(1000 + i * 16, 1);
    expect(g.interval).toBe(0);
  });
});
