import { describe, expect, it } from 'vitest';
import { checkExplainer, groupsAt, termsInTex } from './bindings';
import { explainer } from './explainers/plane-wave';
import type { ArtPanel, ExplainerDef } from './types';

describe('termsInTex', () => {
  it('reads term ids in order, once each', () => {
    expect(
      termsInTex(String.raw`\htmlData{term=a}{x} + \htmlData{term=b-c}{y} = \htmlData{term=a}{x}`),
    ).toEqual(['a', 'b-c']);
  });
});

describe('checkExplainer catches broken explainers', () => {
  const broken = (patch: Partial<ExplainerDef>): string[] => checkExplainer({ ...explainer, ...patch });
  it('a term that names a group nothing draws', () => {
    const terms = explainer.terms.map((t) => (t.id === 'k' ? { ...t, groups: ['nope'] } : t));
    expect(broken({ terms }).join('\n')).toMatch(/group "nope" that no panel draws/);
  });
  it('a term missing from the equation', () => {
    expect(broken({ equation: String.raw`\htmlData{term=k}{k}` }).join('\n')).toMatch(
      /not tagged in the equation/,
    );
  });
  it('a term id the equation tag cannot carry (upper case)', () => {
    const terms = explainer.terms.map((t) => (t.id === 'k' ? { ...t, id: 'K' } : t));
    expect(broken({ terms }).join('\n')).toMatch(/term id "K" is not lower kebab case/);
  });
  it('a beat that moves nothing', () => {
    const beats = [...explainer.beats, { ...explainer.beats[1]!, id: 'again', to: {} }];
    expect(broken({ beats }).join('\n')).toMatch(/beat "again": changes no physics parameter/);
  });
  it('a value out of range', () => {
    const beats = explainer.beats.map((b, i) => (i === 2 ? { ...b, to: { kmag: 9 } } : b));
    expect(broken({ beats }).join('\n')).toMatch(/kmag = 9 outside/);
  });
  it('an em dash in a narration', () => {
    const beats = explainer.beats.map((b, i) =>
      i === 1 ? { ...b, narration: `${b.narration} \u2014 so` } : b,
    );
    expect(broken({ beats }).join('\n')).toMatch(/em dash/);
  });
  it('a lead that names no drawing', () => {
    expect(broken({ lead: 'nowhere' }).join('\n')).toMatch(/lead names no drawing: nowhere/);
  });
  it('no 3D view and no leading drawing', () => {
    expect(broken({ views: [] }).join('\n')).toMatch(/no 3D view and no leading drawing/);
  });
  it('a drawing with a broken point or without a description', () => {
    const art = (o: Partial<ReturnType<ArtPanel['build']>>): ArtPanel[] => [
      {
        id: 'art',
        title: 'Drawing',
        build: () => ({ prims: [], describe: 'A drawing that is described well enough.', ...o }),
      },
    ];
    const line = (x: number) => ({ k: 'path' as const, p: [0, 0, x, 1], stroke: 'ink' as const });
    const before = broken({});
    expect(broken({ art: art({ prims: [line(1)] }) })).toEqual(before);
    expect(broken({ art: art({ prims: [line(NaN)] }) }).join('\n')).toMatch(/drawing art: non-finite point/);
    expect(broken({ art: art({ describe: 'Short.' }) }).join('\n')).toMatch(/drawing art: describe missing/);
  });
});

describe('groupsAt', () => {
  it('counts the shapes of drawings, bars, markers and table rows as well as the 3D layers', () => {
    const def: ExplainerDef = {
      ...explainer,
      views: [
        {
          id: 'main',
          title: 'Space',
          build: () => ({
            describe: '',
            layers: [{ kind: 'points', positions: [], size: 1, color: 'ink', group: 'space' }],
          }),
        },
      ],
      art: [
        {
          id: 'a',
          title: 'A',
          build: () => ({
            describe: '',
            prims: [
              { k: 'circle', x: 0, y: 0, r: 1, fill: 'ink', g: 'art' },
              { k: 'circle', x: 0, y: 0, r: 1, fill: 'ink' },
            ],
          }),
        },
      ],
      plots: [
        {
          id: 'p',
          title: 'P',
          build: () => ({
            xLabel: '',
            yLabel: '',
            xRange: [0, 1],
            yRange: [0, 1],
            describe: '',
            series: [{ id: 'curve', label: '', points: [], color: 'ink' }],
            markers: [{ id: 'mark', color: 'ink' }],
            bars: [{ id: 'bar', x: 0, y: 0, color: 'ink' }],
          }),
        },
      ],
      tables: [
        {
          id: 't',
          title: 'T',
          build: () => ({ columns: [], caption: '', rows: [{ cells: [], group: 'row' }, { cells: [] }] }),
        },
      ],
    };
    expect([...groupsAt(def, {})].sort()).toEqual(['art', 'bar', 'curve', 'mark', 'row', 'space']);
  });
});
