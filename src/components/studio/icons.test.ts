// Every icon the workspace markup names must be in the generated icon set: a missing one renders as an empty gap
// (the Display and Workbench buttons showed a blank space before their text until panel-right and
// sliders-horizontal were added to scripts/studio/make-icons.mjs).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ICONS } from './icons.generated';

const markup = readFileSync(new URL('./studio-body.html', import.meta.url), 'utf8');

describe('workspace icons', () => {
  it('has every data-lucide icon used in studio-body.html', () => {
    const used = [...new Set([...markup.matchAll(/data-lucide="([a-z0-9-]+)"/g)].map((m) => m[1]!))];
    expect(used.length).toBeGreaterThan(10);
    expect(used.filter((n) => !(n in ICONS))).toEqual([]);
  });
});
