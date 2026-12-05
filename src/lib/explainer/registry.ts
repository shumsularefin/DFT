// The explainer registry (M17.1, D-177). An explainer id is the file name in `explainers/`; each file is its own lazy
// chunk on the client, loaded only when the reader presses Play, so a page never downloads another explainer's code.
import type { ExplainerDef, ExplainerModule } from './types';

export const EXPLAINER_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const lazy = import.meta.glob<ExplainerModule>(['./explainers/*.ts', '!./explainers/*.test.ts']);

export async function loadExplainer(id: string): Promise<ExplainerDef> {
  if (!EXPLAINER_ID.test(id)) throw new Error(`bad explainer id "${id}"`);
  const load = lazy[`./explainers/${id}.ts`];
  if (!load) throw new Error(`no explainer "${id}"`);
  const mod = await load();
  if (mod.explainer.id !== id) throw new Error(`explainers/${id}.ts exports id "${mod.explainer.id}"`);
  return mod.explainer;
}
