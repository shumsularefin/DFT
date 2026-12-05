import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import track from '../../content/learn/shapes-of-the-math.json';
import { EXPLAINERS } from '../explainer/eager';
import { trackHref, validateTrack, type Track } from './track';

const root = path.resolve(__dirname, '../../..');
const hbDir = path.join(root, 'src/content/handbook');
const topicFiles = fs
  .readdirSync(hbDir, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.mdx'))
  .map((f) => ({
    id: f
      .replace(/\.mdx$/, '')
      .split(path.sep)
      .join('/'),
    file: path.join(hbDir, f),
  }));
const topicIds = new Set(topicFiles.map((t) => t.id));
const shapes = track as Track;
const ids = shapes.stations.map((s) => s.explainer);

describe('Learn track "The shapes of the math" (M17.8)', () => {
  it('passes the validator', () => {
    expect(validateTrack(shapes, { explainerIds: new Set(EXPLAINERS.keys()), topicIds })).toEqual([]);
  });

  it('runs E1 to E6 of the work order, eigenvectors before the stress tensor that uses them', () => {
    expect(ids).toEqual([
      'list-grid-cube',
      'outer-product',
      'kronecker',
      'eigenvectors',
      'stress-cube',
      'mohr',
    ]);
    expect(trackHref(shapes.id)).toBe('/learn/shapes-of-the-math/');
  });

  it('every topic that places one of its explainers is listed by that station and links back to the track', () => {
    const href = trackHref(shapes.id);
    for (const t of topicFiles) {
      const body = fs.readFileSync(t.file, 'utf8');
      const placed = ids.filter((id) => body.includes(`<Explainer id="${id}"`));
      for (const id of placed)
        expect(shapes.stations.find((s) => s.explainer === id)!.topics, `${t.id} places ${id}`).toContain(
          t.id,
        );
      const listed = shapes.stations.some((s) => s.topics.includes(t.id));
      if (placed.length || listed) expect(body, `${t.id} links the track`).toContain(`](${href})`);
    }
  });

  it('the validator catches a missing explainer, a missing topic and an em dash', () => {
    const bad: Track = {
      id: 'x',
      title: 'X',
      intro: ['Intro'],
      stations: [
        { explainer: 'nope', title: 'A', why: 'w'.repeat(50), topics: ['no/where'] },
        { explainer: 'mohr', title: 'B', why: `x${String.fromCharCode(0x2014)}`.repeat(30), topics: [] },
      ],
    };
    const p = validateTrack(bad, { explainerIds: new Set(['mohr']), topicIds });
    expect(p.join('\n')).toMatch(/no such explainer/);
    expect(p.join('\n')).toMatch(/no such topic/);
    expect(p.join('\n')).toMatch(/links no topic/);
    expect(p.join('\n')).toMatch(/em dash/);
  });
});
