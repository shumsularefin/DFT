import { describe, expect, it } from 'vitest';
import { niceTicks, plotSvg, sampleFn, yRangeOf } from './plot';

describe('plot helpers', () => {
  it('samples a function and drops poles', () => {
    const pts = sampleFn((x) => 1 / x, -1, 1, 3);
    expect(pts).toEqual([
      [-1, -1],
      [1, 1],
    ]);
  });
  it('picks round ticks', () => {
    expect(niceTicks(0, 80, 4)).toEqual([0, 20, 40, 60, 80]);
    expect(niceTicks(-1.25, 1.25, 4)).toEqual([-1, -0.5, 0, 0.5, 1]);
  });
  it('keeps zero inside the y range', () => {
    const [lo, hi] = yRangeOf([
      [
        [0, 2],
        [1, 3],
      ],
    ]);
    expect(lo).toBe(0);
    expect(hi).toBeGreaterThan(3);
  });
  it('tags every item with its group and marks lit and dim items', () => {
    const svg = plotSvg(
      {
        xLabel: 'r',
        yLabel: 'R',
        xRange: [0, 1],
        yRange: [-1, 1],
        series: [
          {
            id: 're',
            label: 'Re',
            points: [
              [0, 0],
              [1, 1],
            ],
            color: 'pos',
          },
        ],
        markers: [{ id: 'm', x: 0.5, y: 0.5, color: 'neg', label: 'r' }],
        describe: 'a test plot with one line',
      },
      { width: 200, height: 120 },
      ['m'],
    );
    expect(svg).toContain('data-group="re"');
    expect(svg).toMatch(/data-group="m" class="xp-item is-lit"/);
    expect(svg).toMatch(/data-group="re" class="xp-item is-dim/);
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).not.toMatch(/NaN|undefined/);
  });
  it('escapes labels', () => {
    const svg = plotSvg({
      xLabel: '<x>',
      yLabel: 'y',
      xRange: [0, 1],
      yRange: [0, 1],
      series: [],
      describe: 'empty plot here',
    });
    expect(svg).toContain('&lt;x&gt;');
  });
});
