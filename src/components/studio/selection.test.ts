import { describe, expect, it } from 'vitest';
import { combineSelection, inRect, pickMode } from './selection';

describe('Material Builder selection rules', () => {
  it('keys pick the mode: Shift adds (toggles on a click), Ctrl or Cmd removes', () => {
    expect(pickMode({})).toBe('replace');
    expect(pickMode({ shiftKey: true })).toBe('add');
    expect(pickMode({ shiftKey: true }, true)).toBe('toggle');
    expect(pickMode({ ctrlKey: true })).toBe('remove');
    expect(pickMode({ metaKey: true, shiftKey: true })).toBe('remove');
  });
  it('combines picks with the current selection', () => {
    expect(combineSelection([1, 2], [3, 3, 4], 'replace')).toEqual([3, 4]);
    expect(combineSelection([1, 2], [2, 3], 'add')).toEqual([1, 2, 3]);
    expect(combineSelection([1, 2, 3], [2, 9], 'remove')).toEqual([1, 3]);
    expect(combineSelection([1, 2], [2, 3], 'toggle')).toEqual([1, 3]);
  });
  it('finds the atoms inside a box dragged in any direction, each once', () => {
    const pts = [
      { x: 10, y: 10, idx: 0 },
      { x: 50, y: 50, idx: 1 },
      { x: 52, y: 48, idx: 1 },
      { x: 90, y: 10, idx: 2 },
    ];
    expect(inRect(pts, { x0: 60, y0: 60, x1: 0, y1: 0 })).toEqual([0, 1]);
    expect(inRect(pts, { x0: 80, y0: 0, x1: 100, y1: 20 })).toEqual([2]);
    expect(inRect(pts, { x0: 200, y0: 200, x1: 300, y1: 300 })).toEqual([]);
  });
});
