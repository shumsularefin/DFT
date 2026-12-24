// Labels and solids (M18): a label behind a solid is moved beside it or left out, never printed over it.
import { describe, expect, it } from 'vitest';
import { fitView } from '../figure/space';
import { blockersOf, isHidden, leadLabels, withoutHiddenLabels } from './hidden';
import { atoms, labels, quadLayer, sphereLayer } from './kit';
import { dressStage } from './stageView';
import type { LabelsLayer, Layer, LinesLayer, SceneFrame, Vec3 } from './types';

const up: Vec3 = [0, 0, 1];
// a square of side 4 at height 1, seen from above
const roof = quadLayer([-2, -2, 1], [4, 0, 0], [0, 4, 0], { group: 'roof', color: 'accent', opacity: 1 });
const view = (layers: Layer[]) =>
  fitView(
    [{ frame: { layers, describe: '' }, groups: null }],
    { eye: [0, 0, 1], up: [0, 1, 0] },
    { W: 480, H: 360 },
  );

describe('isHidden', () => {
  it('sees a triangle between the point and the reader, and only there', () => {
    const b = blockersOf([roof]);
    expect(isHidden(b, [0, 0, 0], up)).toBe(true);
    expect(isHidden(b, [0, 0, 2], up)).toBe(false); // in front of it
    expect(isHidden(b, [3, 0, 0], up)).toBe(false); // beside it
    expect(isHidden(b, [0, 0, 0], [0, 0, -1])).toBe(false); // from below
  });
  it('lets a label lie on a surface, inside glass, and at the middle of the ball it names', () => {
    expect(isHidden(blockersOf([roof]), [0, 0, 0.95], up)).toBe(false);
    expect(isHidden(blockersOf([{ ...roof, opacity: 0.3 } as Layer]), [0, 0, 0], up)).toBe(false);
    const ball = atoms([[0, 0, 0]], 1, 'c0', 'a');
    expect(isHidden(blockersOf([ball]), [0, 0, 0], up)).toBe(false);
    expect(isHidden(blockersOf([ball]), [0.2, 0, -3], up)).toBe(true);
  });
  it('a point inside a closed solid counts as covered', () => {
    const shell = sphereLayer([0, 0, 0], 2, { group: 's', color: 'pos', opacity: 1 });
    expect(isHidden(blockersOf([shell]), [0, 0, 0], up)).toBe(true);
  });
});

describe('leadLabels', () => {
  const scene = (at: Vec3, front = false): Layer[] => [
    roof,
    quadLayer([-6, -6, -1], [12, 0, 0], [0, 12, 0], { group: 'floor', color: 'muted', opacity: 0.1 }),
    labels([{ text: 'core', at, front }], 'labels'),
  ];
  it('moves a covered label to a free place and ties it to its old one', () => {
    const at: Vec3 = [1.5, 0, 0];
    const layers = scene(at);
    const v = view(layers);
    const out = leadLabels(layers, null, v);
    const it0 = (out[2] as LabelsLayer).items[0]!;
    expect(it0.at).not.toEqual(at);
    expect(Math.max(Math.abs(it0.at[0]), Math.abs(it0.at[1]))).toBeGreaterThan(2);
    const line = out.at(-1) as LinesLayer;
    expect(line.group).toBe('labels');
    expect(line.segments).toHaveLength(1);
    expect(line.segments[0]![1]).toEqual(at);
    expect((withoutHiddenLabels(out, v)[2] as LabelsLayer).items).toHaveLength(1);
  });
  it('leaves a free label, and one that names the solid, where they are', () => {
    for (const layers of [scene([0, 0, 2]), scene([0, 0, 0], true)]) {
      const out = leadLabels(layers, null, view(layers));
      expect(out[2]).toBe(layers[2]);
      expect((out.at(-1) as LinesLayer).segments).toHaveLength(0);
    }
  });
  it('does not draw a covered label that finds no free place', () => {
    const big = quadLayer([-900, -900, 1], [1800, 0, 0], [0, 1800, 0], {
      group: 'roof',
      color: 'accent',
      opacity: 1,
    });
    const layers: Layer[] = [big, labels([{ text: 'core', at: [0, 0, -100] }], 'labels')];
    const v = view(layers);
    const out = leadLabels(layers, null, v);
    expect((out[1] as LabelsLayer).items).toHaveLength(1);
    expect((withoutHiddenLabels(out, v)[1] as LabelsLayer).items).toHaveLength(0);
  });
  it('ignores solids whose group is off', () => {
    const layers = scene([1.5, 0, 0]);
    const out = leadLabels(layers, ['floor', 'labels'], view(layers));
    expect(out[2]).toBe(layers[2]);
  });
  it('dressStage keeps the same parts whatever the labels do, so a moving picture is not rebuilt', () => {
    const f = (at: Vec3): SceneFrame => ({
      layers: scene(at),
      describe: '',
      camera: { eye: [0, 0, 1], up: [0, 1, 0] },
    });
    const kinds = (at: Vec3) => dressStage(f(at), null, f(at).camera).layers.map((l) => l.kind + l.group);
    expect(kinds([1.5, 0, 0])).toEqual(kinds([0, 0, 2]));
  });
});
