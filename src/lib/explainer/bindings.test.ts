import { describe, expect, it } from 'vitest';
import { checkExplainer, termsInTex } from './bindings';
import { explainer } from './explainers/plane-wave';
import type { ExplainerDef } from './types';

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
});
