// How a stage writes the value of a control (M16.2). Pure and shared by the server, which prints the controls with the
// page so that nothing moves when the view goes live, and by the live stage, which keeps them up to date.
import type { ParamDef, Params } from '../types';

export function formatValue(p: ParamDef, v: Params[string]): string {
  if (p.kind === 'slider')
    return `${Number(v).toFixed(p.digits ?? Math.max(0, -Math.floor(Math.log10(p.step || 1))))}${p.unit ? ` ${p.unit}` : ''}`;
  if (p.kind === 'step') return `${v} of ${p.max}`;
  if (p.kind === 'time') return `${((Number(v) / p.period) * 100).toFixed(0)}%`;
  return String(v);
}

/** Range of the slider that stands for a number, a step or a time. */
export function rangeOf(p: ParamDef): { min: number; max: number; step: number } {
  if (p.kind === 'slider') return { min: p.min, max: p.max, step: p.step };
  if (p.kind === 'step') return { min: p.min, max: p.max, step: 1 };
  if (p.kind === 'time') return { min: 0, max: p.period, step: p.period / 100 };
  return { min: 0, max: 1, step: 1 };
}
