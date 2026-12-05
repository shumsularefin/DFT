import { describe, expect, it } from 'vitest';
import { colour, fmt, levelFromSlider, scaleOf, sliderFromLevel } from './volumeScale';

const density = { file: { kind: 'density' }, st: { min: -0.2, max: 8 } };
const potential = { file: { kind: 'potential' }, st: { min: -12, max: 4 } };

describe('the Volume tab level slider', () => {
  it('a density level is a share of the largest |value|, squared so small levels are reachable', () => {
    expect(levelFromSlider(density, 0)).toBe(0);
    expect(levelFromSlider(density, 1000)).toBe(8);
    expect(levelFromSlider(density, 500)).toBeCloseTo(2, 12);
  });
  it('a potential level runs linearly from the smallest to the largest value', () => {
    expect(levelFromSlider(potential, 0)).toBe(-12);
    expect(levelFromSlider(potential, 1000)).toBe(4);
    expect(levelFromSlider(potential, 250)).toBeCloseTo(-8, 12);
  });
  it('slider and level are inverse to each other', () => {
    for (const l of [density, potential])
      for (const r of [0, 1, 137, 500, 999, 1000]) expect(sliderFromLevel(l, levelFromSlider(l, r))).toBe(r);
  });
  it('a density level above the largest value pins the slider at its end', () => {
    expect(sliderFromLevel(density, 100)).toBe(1000);
  });
});

describe('the Volume tab slice colours', () => {
  it('ends and middle of the signed map are blue, white, red', () => {
    expect(colour(0, true)).toEqual([33, 102, 172]);
    expect(colour(0.5, true)).toEqual([247, 247, 247]);
    expect(colour(1, true)).toEqual([178, 24, 43]);
  });
  it('clamps t outside [0, 1] and interpolates between stops', () => {
    expect(colour(-1, false)).toEqual(colour(0, false));
    expect(colour(2, false)).toEqual(colour(1, false));
    expect(colour(0.125, false)).toEqual([64, 42, 112]);
  });
  it('a signed scale puts zero in the middle; an unsigned one spans min to max', () => {
    const s = { min: -2, max: 1 };
    expect(scaleOf(s, true)(0)).toBe(0.5);
    expect(scaleOf(s, true)(-2)).toBe(0);
    expect(scaleOf(s, false)(-2)).toBe(0);
    expect(scaleOf(s, false)(1)).toBe(1);
  });
});

describe('the Volume tab number format', () => {
  it('four decimals in range, exponent form outside', () => {
    expect(fmt(1.23456)).toBe('1.2346');
    expect(fmt(0)).toBe('0.0000');
    expect(fmt(12345)).toBe('1.235e+4');
    expect(fmt(0.0001)).toBe('1.000e-4');
  });
});
