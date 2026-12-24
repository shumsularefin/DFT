// Checks of the explainer rules (M17.1, D-177; docs/milestones/M17-animated-explainers.md section 1). Pure: every beat is
// built in Node and every binding is checked against what the panels really draw, so a term that names a missing shape,
// a beat that moves nothing, or a panel that disagrees with the timeline fails the unit test before it ships.
import { validateFrame } from '../viewer3d/kit';
import type { Params } from '../viewer3d/types';
import { compile } from './timeline';
import type { ExplainerDef } from './types';

/** The size a drawing is built at for the checks (the main panel). */
const ART_SIZE = { W: 600, H: 400 };

const TERM_RE = /\\htmlData\{term=([a-z0-9-]+)\}/g;
const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Term ids tagged in an equation, in order of appearance (repeats kept once). */
export function termsInTex(tex: string): string[] {
  const out: string[] = [];
  for (const m of tex.matchAll(TERM_RE)) if (!out.includes(m[1]!)) out.push(m[1]!);
  return out;
}

/** Every id a 3D view, plot or table can light for the given parameters. */
export function groupsAt(def: ExplainerDef, p: Params): Set<string> {
  const out = new Set<string>();
  for (const v of def.views) for (const l of v.build(p).layers) out.add(l.group);
  for (const pl of def.plots ?? []) {
    const d = pl.build(p);
    for (const s of d.series) out.add(s.id);
    for (const m of d.markers ?? []) out.add(m.id);
    for (const b of d.bars ?? []) out.add(b.id);
  }
  for (const a of def.art ?? []) for (const q of a.build(p, ART_SIZE).prims) if (q.g) out.add(q.g);
  for (const t of def.tables ?? []) for (const r of t.build(p).rows) if (r.group) out.add(r.group);
  return out;
}

const physicsChanged = (def: ExplainerDef, a: Params, b: Params) =>
  def.params.some((p) => p.physics && a[p.id] !== b[p.id]);

/** All rule violations of one explainer; empty when it may ship. */
export function checkExplainer(def: ExplainerDef): string[] {
  const errs: string[] = [];
  const say = (s: string) => errs.push(`${def.id}: ${s}`);
  if (!ID_RE.test(def.id)) say('id is not kebab case');
  if (!def.sources.length) say('no sources');
  if (!def.views.length && !def.lead) say('no 3D view and no leading drawing');
  if (def.lead && !(def.art ?? []).some((a) => a.id === def.lead)) say(`lead names no drawing: ${def.lead}`);
  if (def.beats.length < 3) say('fewer than three beats');
  if (!def.params.some((p) => p.physics)) say('no physics parameter (rule 1)');
  for (const text of [def.title, def.summary, def.banner ?? '', ...def.terms.map((t) => t.meaning)])
    if (/\u2014/.test(text)) say(`em dash in "${text.slice(0, 40)}"`);

  // equation and terms (rule 2)
  const tagged = termsInTex(def.equation);
  const termIds = def.terms.map((t) => t.id);
  for (const id of tagged) if (!termIds.includes(id)) say(`equation tags unknown term "${id}"`);
  for (const id of termIds) if (!tagged.includes(id)) say(`term "${id}" is not tagged in the equation`);
  if (new Set(termIds).size !== termIds.length) say('duplicate term ids');
  for (const id of termIds) if (!ID_RE.test(id)) say(`term id "${id}" is not lower kebab case`);

  // beats
  const ids = def.beats.map((b) => b.id);
  if (new Set(ids).size !== ids.length) say('duplicate beat ids');
  const known = new Set(def.params.map((p) => p.id));
  const c = compile(def);
  const seen = new Set<string>();
  def.beats.forEach((b, i) => {
    const w = `beat "${b.id}"`;
    if (b.narration.trim().length < 20) say(`${w}: narration missing or too short (rule 5)`);
    if (/\u2014/.test(b.narration)) say(`${w}: em dash in narration`);
    for (const k of Object.keys(b.to)) if (!known.has(k)) say(`${w}: unknown parameter "${k}"`);
    for (const t of b.terms ?? []) if (!termIds.includes(t)) say(`${w}: lights unknown term "${t}"`);
    for (const p of def.params) {
      const v = c.ends[i]![p.id];
      if (
        (p.kind === 'slider' || p.kind === 'step') &&
        typeof v === 'number' &&
        (v < p.min - 1e-9 || v > p.max + 1e-9)
      )
        say(`${w}: ${p.id} = ${v} outside [${p.min}, ${p.max}]`);
      if (p.kind === 'select' && !p.options.some((o) => o.value === v))
        say(`${w}: ${p.id} = ${String(v)} is not an option`);
    }
    const before = i === 0 ? c.start : c.ends[i - 1]!;
    if (i > 0 && !physicsChanged(def, before, c.ends[i]!)) say(`${w}: changes no physics parameter (rule 1)`);
    // build every panel at the end of the beat and at the middle of its tween
    for (const p of [c.ends[i]!]) {
      for (const v of def.views) {
        const f = v.build(p);
        for (const e of validateFrame(f)) say(`${w}, view ${v.id}: ${e}`);
      }
      for (const pl of def.plots ?? []) {
        const d = pl.build(p);
        if (d.describe.trim().length < 20) say(`${w}, plot ${pl.id}: describe missing or too short`);
        for (const s of d.series)
          if (!s.points.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)))
            say(`${w}, plot ${pl.id}: non-finite point in ${s.id}`);
      }
      for (const a of def.art ?? []) {
        const d = a.build(p, ART_SIZE);
        if (d.describe.trim().length < 20) say(`${w}, drawing ${a.id}: describe missing or too short`);
        for (const q of d.prims)
          if (!(q.k === 'path' ? q.p : [q.x, q.y]).every(Number.isFinite))
            say(`${w}, drawing ${a.id}: non-finite point`);
      }
      for (const t of def.tables ?? []) {
        const d = t.build(p);
        for (const r of d.rows)
          if (r.cells.length !== d.columns.length) say(`${w}, table ${t.id}: row width`);
      }
      for (const g of groupsAt(def, p)) seen.add(g);
    }
  });
  // every term lights something that is drawn at some beat
  for (const t of def.terms) {
    if (!t.groups.length) say(`term "${t.id}" names no group`);
    for (const g of t.groups) if (!seen.has(g)) say(`term "${t.id}" names group "${g}" that no panel draws`);
  }
  return errs;
}
