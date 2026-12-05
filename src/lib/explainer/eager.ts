// Every explainer, loaded at once: for the build (posters, server-rendered narration) and for tests. Never imported by
// client code.
import { EXPLAINER_ID } from './registry';
import type { ExplainerDef, ExplainerModule } from './types';

const all = import.meta.glob<ExplainerModule>(['./explainers/*.ts', '!./explainers/*.test.ts'], {
  eager: true,
});

export const EXPLAINERS: ReadonlyMap<string, ExplainerDef> = (() => {
  const out = new Map<string, ExplainerDef>();
  for (const [file, mod] of Object.entries(all)) {
    const id = file.replace(/^\.\/explainers\/(.+)\.ts$/, '$1');
    if (!EXPLAINER_ID.test(id)) throw new Error(`${file}: an explainer file is named in kebab case`);
    if (mod.explainer.id !== id) throw new Error(`${file}: exports id "${mod.explainer.id}"`);
    out.set(id, mod.explainer);
  }
  return out;
})();

export function getExplainer(id: string): ExplainerDef {
  const d = EXPLAINERS.get(id);
  if (!d) throw new Error(`unknown explainer "${id}"`);
  return d;
}
