import { describe, expect, it } from 'vitest';
import { plainTex, renderEquation } from './equation';
import { EXPLAINERS } from './eager';

describe('renderEquation', () => {
  it('puts data-term on each tagged term, even inside a superscript', () => {
    const html = renderEquation(
      String.raw`e^{i(\htmlData{term=k}{\mathbf{k}}\cdot\htmlData{term=r}{\mathbf{r}})}`,
    );
    expect(html).toContain('<math');
    expect(html.match(/data-term="k"/g)).toHaveLength(1);
    expect(html.match(/data-term="r"/g)).toHaveLength(1);
    expect(html).not.toMatch(/mathcolor|0a0b/);
  });
  it('keeps a clean TeX annotation', () => {
    const html = renderEquation(String.raw`\htmlData{term=k}{k} = 1`);
    expect(html).toContain('<annotation encoding="application/x-tex">{k} = 1</annotation>');
    expect(plainTex(String.raw`\htmlData{term=a-b}{x}`)).toBe('{x}');
  });
  it('gives each term its meaning as a hover title', () => {
    expect(renderEquation(String.raw`\htmlData{term=k}{k}`, { k: 'wave vector' })).toContain(
      'title="wave vector"',
    );
  });
  it('renders every registered explainer equation with all its terms', () => {
    for (const def of EXPLAINERS.values()) {
      const html = renderEquation(def.equation);
      for (const t of def.terms) expect(html, `${def.id}: ${t.id}`).toContain(`data-term="${t.id}"`);
    }
  });
  it('fails loudly on bad TeX', () => {
    expect(() => renderEquation(String.raw`\frac{1}{`)).toThrow();
  });
});
