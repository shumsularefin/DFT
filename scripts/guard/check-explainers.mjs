// M17 (D-177): every animated explainer is registered, tested and referenced correctly.
//  * each file in src/lib/explainer/explainers/ has a sibling .test.ts with reference values;
//  * every <Explainer id="..."> in handbook, workflow or learn content names an existing explainer file.
// The deep rule checks (beats move physics, terms bind to drawn groups, narration, sources) run in vitest:
// src/lib/explainer/explainers.test.ts.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, walk, rel, result } from './lib.mjs';

const USE = /<Explainer\s+[^>]*id=["']([^"']+)["']/g;

export function checkExplainers(root = ROOT) {
  const problems = [];
  const dir = path.join(root, 'src/lib/explainer/explainers');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  const ids = new Set(files.filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => f.slice(0, -3)));
  for (const id of ids)
    if (!files.includes(`${id}.test.ts`)) problems.push(`src/lib/explainer/explainers/${id}.ts: no ${id}.test.ts`);
  const content = ['src/content/handbook', 'src/content/workflow', 'src/content/learn']
    .map((d) => path.join(root, d))
    .filter((d) => fs.existsSync(d))
    .flatMap((d) => walk(d, { exts: ['.mdx', '.md'] }));
  for (const f of content) {
    const text = fs.readFileSync(f, 'utf8');
    for (const m of text.matchAll(USE))
      if (!ids.has(m[1])) problems.push(`${rel(f)}: <Explainer id="${m[1]}"> names no explainer`);
  }
  return result('explainers', problems);
}

export default () => checkExplainers();
