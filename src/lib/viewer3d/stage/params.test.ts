// The controls of a stage are printed by the server and kept up to date by the live view: both use these two functions.
import { describe, expect, it } from 'vitest';
import type { ParamDef } from '../types';
import { SCENES } from '../scenes/eager';
import { withDefaults } from '../types';
import { formatValue, rangeOf } from './params';

const slider = { kind: 'slider', id: 's', label: 'S', min: 0, max: 2, step: 0.05, value: 1 } as ParamDef;
const step = { kind: 'step', id: 'n', label: 'N', min: 1, max: 12, value: 1 } as ParamDef;
const time = { kind: 'time', id: 't', label: 'T', period: 4, value: 0 } as ParamDef;

describe('values and ranges of the stage controls', () => {
  it('writes a slider with the digits of its step, or its own, and its unit', () => {
    expect(formatValue(slider, 1)).toBe('1.00');
    expect(formatValue({ ...slider, unit: 'Å', digits: 1 } as ParamDef, 1.25)).toBe('1.3 Å');
    expect(formatValue({ ...slider, step: 5 } as ParamDef, 40)).toBe('40');
  });
  it('writes a step as a count and a time as a share of its period', () => {
    expect(formatValue(step, 3)).toBe('3 of 12');
    expect(formatValue(time, 1)).toBe('25%');
  });
  it('gives the range input its limits', () => {
    expect(rangeOf(slider)).toEqual({ min: 0, max: 2, step: 0.05 });
    expect(rangeOf(step)).toEqual({ min: 1, max: 12, step: 1 });
    expect(rangeOf(time)).toEqual({ min: 0, max: 4, step: 0.04 });
  });
  it('holds the first value of every numeric control of every scene', () => {
    for (const def of SCENES.values()) {
      const start = withDefaults(def, {});
      for (const p of def.params) {
        if (p.kind === 'select' || p.kind === 'toggle') continue;
        const r = rangeOf(p);
        const v = Number(start[p.id]);
        expect(v >= r.min && v <= r.max, `${def.title}: ${p.id}`).toBe(true);
        expect(formatValue(p, v), `${def.title}: ${p.id}`).not.toMatch(/NaN|undefined/);
      }
    }
  });
});
