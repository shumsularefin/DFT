// Learn tracks (M17.8, D-177): a short ordered path through animated explainers. A track is plain data
// (src/content/learn/*.json): each station names an explainer, says in plain words why it matters, and links the
// handbook topics that use the idea. The explainers carry their own sources; a track adds no numbers of its own.

export interface TrackStation {
  /** An explainer id (src/lib/explainer/explainers). */
  explainer: string;
  title: string;
  /** Why this shape matters in DFT, in plain words. */
  why: string;
  /** Handbook topic ids ("module/topic") that use the idea. */
  topics: string[];
}

export interface Track {
  id: string;
  title: string;
  intro: string[];
  stations: TrackStation[];
}

export interface TrackKnown {
  explainerIds: ReadonlySet<string>;
  topicIds: ReadonlySet<string>;
}

export const trackHref = (id: string): string => `/learn/${id}/`;

const EM = String.fromCharCode(0x2014);

/** Problems with a track, empty when it is fine. */
export function validateTrack(t: Track, known: TrackKnown): string[] {
  const out: string[] = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.id)) out.push(`track id "${t.id}" is not kebab-case`);
  if (!t.title.trim()) out.push('track has no title');
  if (t.intro.length === 0) out.push('track has no intro');
  if (t.stations.length < 2) out.push('track has fewer than two stations');
  const seen = new Set<string>();
  const text = [t.title, ...t.intro];
  t.stations.forEach((s, i) => {
    const at = `station ${i + 1} (${s.explainer})`;
    if (!known.explainerIds.has(s.explainer)) out.push(`${at}: no such explainer`);
    if (seen.has(s.explainer)) out.push(`${at}: explainer used twice`);
    seen.add(s.explainer);
    if (s.why.trim().length < 40) out.push(`${at}: "why" is too short`);
    if (s.topics.length === 0) out.push(`${at}: links no topic`);
    for (const topic of s.topics) if (!known.topicIds.has(topic)) out.push(`${at}: no such topic "${topic}"`);
    text.push(s.title, s.why);
  });
  if (text.some((x) => x.includes(EM))) out.push('track text has an em dash');
  return out;
}
