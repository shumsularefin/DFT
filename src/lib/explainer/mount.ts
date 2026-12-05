// The explainer player in the browser (M17.3, D-177). Loaded only when the reader presses Play. It borrows the page's one
// live stage (D-058) or, on a page without one, opens a view inside the card; without WebGL it still plays the plots,
// the equation and the narration. One clock drives every panel; the equation's terms light their shapes.
import { FrameGovernor, PlayerClock } from './clock';
import { plotSvg } from './plot';
import { loadExplainer } from './registry';
import { compile, sample } from './timeline';
import type { ExplainerDef, Sample } from './types';
import type { Viewer3D } from '../viewer3d/Viewer3D';

interface Host {
  viewer: Viewer3D | null;
  root: HTMLElement;
  top: HTMLElement;
  bottom: HTMLElement;
  release(): void;
}

let active: ExplainerPlayer | null = null;

const reduced = (w: Window) => !!w.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function webgl(doc: Document): boolean {
  try {
    const c = doc.createElement('canvas');
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  attrs: Record<string, string> = {},
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

/** A view inside the card, for pages that have no stage. */
async function ownHost(card: HTMLElement): Promise<Host> {
  const doc = card.ownerDocument;
  const box = el(doc, 'div', { class: 'xp-own' });
  const top = el(doc, 'div', { class: 'xp-own-top' });
  const view = el(doc, 'div', {
    class: 'xp-own-view',
    role: 'img',
    'aria-roledescription': '3D view',
    'aria-label': 'Animated 3D view; its text is the caption below',
  });
  const bottom = el(doc, 'div', { class: 'xp-own-bottom' });
  box.append(top, view, bottom);
  card.querySelector('[data-xp-poster]')?.after(box);
  card.classList.add('is-own');
  let viewer: Viewer3D | null = null;
  if (webgl(doc)) {
    const { Viewer3D } = await import('../viewer3d/Viewer3D');
    viewer = new Viewer3D(view);
  } else view.hidden = true;
  return {
    viewer,
    root: card,
    top,
    bottom,
    release() {
      viewer?.dispose();
      box.remove();
      card.classList.remove('is-own');
    },
  };
}

async function stageHost(stage: HTMLElement): Promise<Host | null> {
  const { stageFor } = await import('../viewer3d/stage/stageApp');
  const app = await stageFor(stage);
  return app ? app.hostExplainer() : null;
}

export class ExplainerPlayer {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly c;
  private readonly clock: PlayerClock;
  private readonly gov = new FrameGovernor();
  private raf = 0;
  private beat = -1;
  private hover: string | null = null;
  private pinned: string | null = null;
  private lastSample: Sample | undefined;
  private cleanups: (() => void)[] = [];
  private eqs: HTMLElement[] = [];
  private plotEls = new Map<string, HTMLElement>();
  private ui!: {
    caption: HTMLElement;
    count: HTMLElement;
    play: HTMLButtonElement;
    scrub: HTMLInputElement;
    readouts: HTMLElement;
    describe: HTMLElement;
  };

  constructor(
    private readonly def: ExplainerDef,
    private readonly card: HTMLElement,
    private readonly host: Host,
  ) {
    this.doc = card.ownerDocument;
    this.win = this.doc.defaultView!;
    this.c = compile(def, reduced(this.win));
    this.clock = new PlayerClock(this.c);
  }

  start(): void {
    this.buildUi();
    this.wire();
    this.card.classList.add('is-playing');
    this.card.setAttribute('data-xp-state', 'live');
    const s = sample(this.def, this.c, 0);
    if (this.host.viewer) {
      const frame = this.def.views[0]!.build(s.params);
      this.host.viewer.setFrame(frame, this.def.beats[0]!.groups ?? null, frame.camera ?? true);
    }
    this.draw(true);
    // Pressing "Play the explainer" is the reader's Play: the story starts moving at once, so a second Play is not
    // needed (owner report, D-180). Under reduced motion nothing plays by itself; the reader steps or presses Play.
    if (!reduced(this.win)) this.toggle();
    this.ui.play.focus();
  }

  /* UI */

  private buildUi(): void {
    const d = this.doc;
    const { top, bottom } = this.host;
    // the equation strip above the view: the card's server-rendered MathML, so it is identical
    const eqSrc = this.card.querySelector<HTMLElement>('[data-xp-eq]');
    const strip = el(d, 'div', { class: 'xp-strip' });
    const head = el(d, 'p', { class: 'xp-strip-title' }, this.def.title);
    const exit = el(
      d,
      'button',
      { type: 'button', class: 'btn btn-small xp-exit', 'data-xp-exit': '' },
      'Close',
    );
    exit.setAttribute('aria-label', `Close the explainer ${this.def.title}`);
    head.append(exit);
    strip.append(head);
    if (eqSrc) {
      const eq = el(d, 'div', { class: 'xp-eq xp-eq-live' });
      // the strip scrolls sideways when the equation is wide, so it takes focus (axe scrollable-region-focusable)
      eq.setAttribute('role', 'region');
      eq.setAttribute('aria-label', `Live equation: ${this.def.title}`);
      eq.tabIndex = 0;
      eq.innerHTML = eqSrc.innerHTML;
      strip.append(eq);
      this.eqs.push(eq);
    }
    if (eqSrc) this.eqs.push(eqSrc);
    top.replaceChildren(strip);

    const live = el(d, 'div', { class: 'xp-live', 'data-xp-live': this.def.id });
    const plots = el(d, 'div', { class: 'xp-plots' });
    for (const p of this.def.plots ?? []) {
      const fig = el(d, 'figure', { class: 'xp-plotbox' });
      fig.append(el(d, 'figcaption', { class: 'xp-plot-title' }, p.title));
      const holder = el(d, 'div', { 'data-plot': p.id });
      fig.append(holder);
      plots.append(fig);
      this.plotEls.set(p.id, holder);
    }
    const caption = el(d, 'p', { class: 'xp-caption', 'aria-live': 'polite', 'data-xp-caption': '' });
    const count = el(d, 'span', { class: 'xp-count', 'data-xp-count': '' });
    const bar = el(d, 'div', { class: 'xp-bar', role: 'group', 'aria-label': 'Explainer controls' });
    const prev = el(d, 'button', { type: 'button', class: 'btn btn-small', 'data-xp-prev': '' }, 'Previous');
    const play = el(
      d,
      'button',
      { type: 'button', class: 'btn btn-small btn-primary', 'data-xp-toggle': '' },
      'Play',
    );
    play.setAttribute('aria-pressed', 'false');
    const next = el(d, 'button', { type: 'button', class: 'btn btn-small', 'data-xp-next': '' }, 'Next');
    const scrub = el(d, 'input', {
      type: 'range',
      class: 'xp-scrub',
      min: '0',
      max: String(Math.round(this.c.total)),
      step: '10',
      value: '0',
      'aria-label': 'Position in the explainer',
      'data-xp-scrub': '',
    });
    const speed = el(d, 'select', { class: 'xp-speed', 'aria-label': 'Speed', 'data-xp-speed': '' });
    for (const [v, t] of [
      ['0.5', '0.5 times'],
      ['1', 'Normal speed'],
      ['1.5', '1.5 times'],
    ] as const) {
      const o = el(d, 'option', { value: v }, t);
      if (v === '1') o.selected = true;
      speed.append(o);
    }
    bar.append(prev, play, next, scrub, speed, count);
    const readouts = el(d, 'dl', { class: 'xp-readouts', 'data-xp-readouts': '' });
    const more = el(d, 'details', { class: 'xp-more' });
    more.append(el(d, 'summary', {}, 'Describe this picture'));
    const describe = el(d, 'p', { 'data-xp-describe': '' });
    more.append(describe);
    const keys = el(
      d,
      'p',
      { class: 'xp-keys' },
      'Keys: Space plays or pauses, [ and ] step, Escape closes. Hover a term, or focus a term button, to light its shapes.',
    );
    live.append(caption, bar, plots, readouts, more, keys);
    bottom.replaceChildren(live);
    this.ui = { caption, count, play, scrub, readouts, describe };
    prev.addEventListener('click', () => this.step(-1));
    next.addEventListener('click', () => this.step(1));
    play.addEventListener('click', () => this.toggle());
    exit.addEventListener('click', () => this.close());
    scrub.addEventListener('input', () => {
      this.clock.seek(Number(scrub.value));
      this.draw(true);
    });
    speed.addEventListener('change', () => (this.clock.speed = Number(speed.value) || 1));
  }

  private wire(): void {
    // terms: in the card and in the strip, hover (and focus on a term button) lights them; a press pins one
    const termEls = () => [
      ...this.eqs.flatMap((e) => [...e.querySelectorAll<HTMLElement>('[data-term]')]),
      ...this.card.querySelectorAll<HTMLElement>('button[data-term]'),
    ];
    // math terms take the pointer only; the keyboard reaches the same terms through the card's term buttons
    for (const t of termEls()) {
      const id = t.getAttribute('data-term')!;
      const isButton = t instanceof HTMLButtonElement;
      if (isButton) t.disabled = false;
      const on = () => this.setHover(id);
      const off = () => this.setHover(null);
      const pin = () => this.togglePin(id);
      t.addEventListener('pointerenter', on);
      t.addEventListener('pointerleave', off);
      t.addEventListener('click', pin);
      if (isButton) {
        t.addEventListener('focus', on);
        t.addEventListener('blur', off);
      }
      this.cleanups.push(() => {
        t.removeEventListener('pointerenter', on);
        t.removeEventListener('pointerleave', off);
        t.removeEventListener('click', pin);
        t.classList.remove('is-lit', 'is-current');
        if (isButton) {
          t.removeEventListener('focus', on);
          t.removeEventListener('blur', off);
          t.setAttribute('aria-pressed', 'false');
          t.disabled = true;
        }
      });
    }
    // keys, on the whole host (captured before the stage's own keys)
    const keys = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase() ?? '';
      const typing = tag === 'input' || tag === 'select' || tag === 'textarea' || tag === 'button';
      if (e.key === 'Escape') this.close();
      else if (e.key === ']') this.step(1);
      else if (e.key === '[') this.step(-1);
      else if (e.key === ' ' && !typing) this.toggle();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    for (const r of new Set([this.host.root, this.card])) {
      r.addEventListener('keydown', keys, true);
      this.cleanups.push(() => r.removeEventListener('keydown', keys, true));
    }
    // a click on a shape lights the term that draws it
    const canvas = this.host.root.querySelector<HTMLElement>('[data-stage-canvas], .xp-own-view');
    if (canvas && this.host.viewer) {
      let down: { x: number; y: number } | null = null;
      const pd = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
      const pu = (e: PointerEvent) => {
        if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return;
        const hit = this.host.viewer?.pick(e.clientX, e.clientY);
        const term = hit && this.def.terms.find((t) => t.groups.includes(hit.group));
        if (term) this.togglePin(term.id);
      };
      canvas.addEventListener('pointerdown', pd);
      canvas.addEventListener('pointerup', pu);
      this.cleanups.push(() => {
        canvas.removeEventListener('pointerdown', pd);
        canvas.removeEventListener('pointerup', pu);
      });
    }
    const vis = () => {
      if (this.doc.hidden && this.clock.playing) this.toggle();
    };
    this.doc.addEventListener('visibilitychange', vis);
    this.cleanups.push(() => this.doc.removeEventListener('visibilitychange', vis));
  }

  /* Playback */

  toggle(): void {
    this.clock.toggle(this.win.performance.now());
    this.syncPlay();
    if (this.clock.playing) this.loop();
  }

  private step(dir: 1 | -1): void {
    if (dir > 0) this.clock.next();
    else this.clock.prev();
    this.draw(true);
  }

  private loop(): void {
    if (this.raf) return;
    const tick = (now: number) => {
      this.raf = 0;
      this.clock.tick(now);
      if (this.gov.shouldUpdate(now) || !this.clock.playing) this.draw(false, now);
      if (this.clock.playing) this.raf = this.win.requestAnimationFrame(tick);
      else this.syncPlay();
    };
    this.raf = this.win.requestAnimationFrame(tick);
  }

  private syncPlay(): void {
    const p = this.clock.playing;
    this.ui.play.textContent = p ? 'Pause' : this.clock.t >= this.c.total ? 'Play again' : 'Play';
    this.ui.play.setAttribute('aria-pressed', String(p));
    this.card.setAttribute('data-xp-playing', String(p));
  }

  /* Drawing: every panel from one sample */

  private draw(force: boolean, now = this.win.performance.now()): void {
    const s = sample(this.def, this.c, this.clock.t);
    this.lastSample = s;
    const t0 = this.win.performance.now();
    const frame = this.def.views[0]!.build(s.params);
    this.host.viewer?.updateFrame(frame);
    const lit = this.litGroups();
    for (const p of this.def.plots ?? []) {
      const holder = this.plotEls.get(p.id);
      if (holder) holder.innerHTML = plotSvg(p.build(s.params), { width: 320, height: 190 }, lit);
    }
    this.gov.record(now, this.win.performance.now() - t0);
    this.ui.scrub.value = String(Math.round(s.t));
    if (s.beat !== this.beat || force) this.onBeat(s, frame.describe);
    else this.ui.describe.textContent = frame.describe;
    this.ui.readouts.replaceChildren(
      ...(frame.readouts ?? []).flatMap((r) => [
        el(this.doc, 'dt', {}, r.label),
        el(this.doc, 'dd', {}, r.value),
      ]),
    );
    this.card.setAttribute('data-xp-t', String(Math.round(s.t)));
    this.card.setAttribute('data-xp-params', JSON.stringify(s.params));
  }

  private onBeat(s: Sample, describe: string): void {
    const changed = s.beat !== this.beat;
    this.beat = s.beat;
    const b = this.def.beats[s.beat]!;
    const n = this.def.beats.length;
    if (changed || !this.ui.caption.textContent) this.ui.caption.textContent = b.narration;
    this.ui.count.textContent = `Step ${s.beat + 1} of ${n}`;
    this.ui.scrub.setAttribute('aria-valuetext', `Step ${s.beat + 1} of ${n}: ${b.narration}`);
    this.ui.describe.textContent = describe;
    this.card.setAttribute('data-xp-beat', b.id);
    for (const li of this.card.querySelectorAll<HTMLElement>('[data-xp-beats] [data-beat]')) {
      const on = li.dataset.beat === String(s.beat);
      li.classList.toggle('is-current', on);
      if (on) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    }
    for (const e of this.eqs)
      for (const t of e.querySelectorAll<Element>('[data-term]'))
        t.classList.toggle('is-current', s.terms.includes(t.getAttribute('data-term')!));
    if (changed && this.host.viewer) {
      if (b.groups) this.host.viewer.setGroups(b.groups);
      if (b.camera) this.host.viewer.goTo(b.camera);
    }
  }

  /* Terms */

  private litGroups(): string[] {
    const id = this.hover ?? this.pinned;
    return id ? (this.def.terms.find((t) => t.id === id)?.groups ?? []) : [];
  }

  private setHover(id: string | null): void {
    this.hover = id;
    this.applyLit();
  }

  private togglePin(id: string): void {
    this.pinned = this.pinned === id ? null : id;
    for (const b of this.card.querySelectorAll<HTMLElement>('button[data-term]'))
      b.setAttribute('aria-pressed', String(b.dataset.term === this.pinned));
    this.applyLit();
    const t = this.def.terms.find((x) => x.id === this.pinned);
    if (t) this.ui.caption.textContent = `${t.label}: ${t.meaning}`;
    else if (this.lastSample) this.ui.caption.textContent = this.def.beats[this.lastSample.beat]!.narration;
  }

  private applyLit(): void {
    const id = this.hover ?? this.pinned;
    for (const e of [...this.eqs, this.card])
      for (const t of e.querySelectorAll<Element>('[data-term]'))
        t.classList.toggle('is-lit', t.getAttribute('data-term') === id);
    this.host.viewer?.emphasize(id ? this.litGroups() : null);
    this.card.setAttribute('data-xp-lit', id ?? '');
    if (!this.clock.playing) this.draw(false);
  }

  /** Stop and hand the view back. `refocus` returns focus to the card's Play button (not when another card starts). */
  close(refocus = true): void {
    if (this.raf) this.win.cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.clock.pause();
    for (const c of this.cleanups.splice(0)) c();
    this.host.release();
    for (const li of this.card.querySelectorAll('[data-xp-beats] [data-beat]')) {
      li.classList.remove('is-current');
      li.removeAttribute('aria-current');
    }
    this.card.classList.remove('is-playing');
    this.card.setAttribute('data-xp-state', 'closed');
    if (active === this) active = null;
    if (refocus) this.card.querySelector<HTMLButtonElement>('[data-xp-play]')?.focus();
  }
}

/** Play the explainer of a card: borrow the page's stage, or open a view in the card. One explainer plays at a time. */
export async function mountExplainer(card: HTMLElement): Promise<ExplainerPlayer> {
  active?.close(false);
  const id = card.dataset.explainer!;
  const def = await loadExplainer(id);
  const stage = card.ownerDocument.querySelector<HTMLElement>('[data-stage]');
  const host = (stage && (await stageHost(stage))) ?? (await ownHost(card));
  const player = new ExplainerPlayer(def, card, host);
  active = player;
  player.start();
  return player;
}
