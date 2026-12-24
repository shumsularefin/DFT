// The explainer player in the browser (M17.3, redrawn in M18, D-182). It takes over the server's still in the same boxes:
// each panel gets a canvas over its SVG and paints the shapes of the same Board. No WebGL, no three.js. It plays while the
// figure is in view, loops, and stops for good when the reader pauses it; under reduced motion it never starts by itself.
import { Board, type BoardFrame } from '../figure/board';
import { mathHtml, mathPlain } from '../figure/mathtext';
import { paintPanel, pickGroup, type Panel } from '../figure/prim';
import type { Turn } from '../figure/space';
import type { Theme } from '../viewer3d/palette3d';
import { FrameGovernor, PlayerClock } from './clock';
import { loadExplainer } from './registry';
import type { ExplainerDef } from './types';

interface Slot {
  box: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  panel?: Panel;
  /** The last picture before a jump, faded out over the new one. */
  old?: HTMLCanvasElement;
}

const FADE_MS = 260;
const SPEEDS = [1, 0.5, 1.5];

const themeOf = (doc: Document): Theme => {
  const a = doc.documentElement.getAttribute('data-theme');
  if (a === 'dark' || a === 'light') return a;
  return doc.defaultView?.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export class ExplainerPlayer {
  private readonly doc: Document;
  private readonly win: Window & typeof globalThis;
  private readonly board: Board;
  private readonly clock: PlayerClock;
  private readonly gov = new FrameGovernor();
  private readonly slots: Slot[] = [];
  private readonly reduced: boolean;
  private theme: Theme;
  private raf = 0;
  private beat = 0;
  private turn: Turn = { yaw: 0, pitch: 0 };
  private hover: string | null = null;
  private pinned: string | null = null;
  private pointed: string | null = null;
  private inView = false;
  /** The reader pressed Pause: scrolling back to the figure must not start it again. */
  private stopped = false;
  private fadeFrom = -Infinity;
  private wrapped = 0;
  private last: BoardFrame | undefined;

  constructor(
    private readonly def: ExplainerDef,
    private readonly card: HTMLElement,
  ) {
    this.doc = card.ownerDocument;
    this.win = this.doc.defaultView!;
    this.reduced = !!this.win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.board = new Board(def, this.reduced);
    this.clock = new PlayerClock(this.board.c);
    this.clock.loop = true;
    this.theme = themeOf(this.doc);
  }

  private q<T extends HTMLElement>(sel: string): T {
    return this.card.querySelector<T>(sel)!;
  }

  start(): void {
    for (const id of ['main', ...this.board.side.map((p) => p.id)]) {
      const box = this.q<HTMLElement>(`[data-xp-panel="${id}"]`);
      const canvas = this.doc.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no 2D canvas');
      box.append(canvas);
      this.slots.push({ box, canvas, ctx });
    }
    for (const b of this.card.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input'))
      b.disabled = false;
    if (this.reduced)
      this.q<HTMLInputElement>('[data-xp-scrub]').max = String(Math.round(this.board.c.total));
    this.resize();
    this.draw();
    // the canvases now show exactly what the stills showed; only then do the stills go
    this.card.dataset.xpState = 'live';
    this.wire();
  }

  /* Drawing */

  private resize(): void {
    const dpr = Math.min(this.win.devicePixelRatio || 1, 2);
    for (const s of this.slots) {
      const w = Math.max(1, Math.round(s.box.clientWidth * dpr));
      const h = Math.max(1, Math.round(s.box.clientHeight * dpr));
      if (s.canvas.width === w && s.canvas.height === h) continue;
      s.canvas.width = w;
      s.canvas.height = h;
      s.old = undefined;
    }
  }

  private lit(): Set<string> | null {
    const id = this.hover ?? this.pinned;
    const t = id && this.def.terms.find((x) => x.id === id);
    return t ? new Set(t.groups) : null;
  }

  /** Keep the present picture, to fade it out over a jump to another one. */
  private snapshot(): void {
    if (this.reduced || !this.last) return;
    for (const s of this.slots) {
      const c = this.doc.createElement('canvas');
      c.width = s.canvas.width;
      c.height = s.canvas.height;
      c.getContext('2d')?.drawImage(s.canvas, 0, 0);
      s.old = c;
    }
    this.fadeFrom = this.win.performance.now();
  }

  private draw(now = this.win.performance.now()): void {
    const t0 = this.win.performance.now();
    const f = this.board.render(this.clock.t, this.turn);
    const jump =
      this.last &&
      (this.clock.wrapped !== this.wrapped ||
        (f.sample.beat !== this.last.sample.beat &&
          this.def.params.some(
            (p) =>
              (p.kind === 'select' || p.kind === 'toggle') &&
              f.sample.params[p.id] !== this.last!.sample.params[p.id],
          )));
    this.wrapped = this.clock.wrapped;
    if (jump) this.snapshot();
    this.last = f;
    const lit = this.lit();
    const fade = Math.min(1, (now - this.fadeFrom) / FADE_MS);
    this.slots.forEach((s, i) => {
      const panel = f.panels[i]!;
      s.panel = panel;
      const { ctx, canvas } = s;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(canvas.width / panel.W, 0, 0, canvas.height / panel.H, 0, 0);
      paintPanel(ctx, panel, this.theme, lit);
      if (s.old) {
        if (fade >= 1) s.old = undefined;
        else {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = 1 - fade;
          ctx.drawImage(s.old, 0, 0);
          ctx.globalAlpha = 1;
        }
      }
    });
    this.gov.record(now, this.win.performance.now() - t0);
    this.sync(f);
    if (fade < 1 && !this.clock.playing) this.loop();
  }

  private readonly written = new WeakMap<Element, string>();
  private write(el: Element, v: string): void {
    if (this.written.get(el) === v) return;
    this.written.set(el, v);
    el.innerHTML = mathHtml(v);
  }

  /** Text, equation and controls that follow the picture. */
  private sync(f: BoardFrame): void {
    const { card, def } = this;
    const s = f.sample;
    const n = def.beats.length;
    const scrub = this.q<HTMLInputElement>('[data-xp-scrub]');
    scrub.value = String(Math.round(s.t));
    scrub.parentElement!.style.setProperty('--at', (s.t / Math.max(1, this.board.c.total)).toFixed(4));
    card.querySelectorAll<HTMLElement>('[data-xp-seg] > span').forEach((e, i) => {
      const span = this.board.c.spans[i]!;
      const k = (s.t - this.board.c.starts[i]!) / Math.max(1, span.ms + span.hold);
      e.style.transform = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`;
    });
    // each readout sits in a slot the server sized for its longest value, so only the text changes
    [...this.q('[data-xp-readouts]').children].forEach((slot, i) => {
      const r = f.readouts[i];
      slot.classList.toggle('is-off', !r);
      if (r) [r.label, r.value].forEach((v, k) => this.write(slot.children[k]!.firstElementChild!, v));
    });
    this.beat = s.beat;
    const b = def.beats[s.beat]!;
    if (card.dataset.xpBeat !== b.id) {
      card.dataset.xpBeat = b.id;
      scrub.setAttribute('aria-valuetext', `Step ${s.beat + 1} of ${n}: ${mathPlain(b.narration)}`);
      for (const li of card.querySelectorAll<HTMLElement>('[data-xp-beats] [data-beat]')) {
        const on = li.dataset.beat === String(s.beat);
        li.classList.toggle('is-current', on);
        if (on) li.setAttribute('aria-current', 'step');
        else li.removeAttribute('aria-current');
      }
      for (const t of card.querySelectorAll('[data-term]'))
        t.classList.toggle('is-current', s.terms.includes(t.getAttribute('data-term')!));
    }
    if (!this.clock.playing) this.q('[data-xp-describe]').textContent = mathPlain(f.describe);
    card.dataset.xpT = String(Math.round(s.t));
    card.dataset.xpParams = JSON.stringify(s.params);
  }

  private loop(): void {
    if (this.raf) return;
    const tick = (now: number) => {
      this.raf = 0;
      this.clock.tick(now);
      if (this.gov.shouldUpdate(now) || !this.clock.playing) this.draw(now);
      if (this.clock.playing) this.loop();
    };
    this.raf = this.win.requestAnimationFrame(tick);
  }

  /* Playing */

  private setPlaying(on: boolean): void {
    if (on === this.clock.playing) return;
    if (on) this.clock.play(this.win.performance.now());
    else this.clock.pause();
    const b = this.q<HTMLButtonElement>('[data-xp-toggle]');
    b.setAttribute('aria-label', on ? 'Pause' : 'Play');
    b.dataset.tip = on ? 'Pause (Space)' : 'Play (Space)';
    this.card.dataset.xpPlaying = String(on);
    if (on) this.loop();
    else this.draw();
  }

  /** The reader's own Play or Pause. */
  toggle(): void {
    this.stopped = this.clock.playing;
    this.setPlaying(!this.clock.playing);
  }

  private step(dir: 1 | -1): void {
    this.stopped = true;
    this.setPlaying(false);
    this.snapshot();
    if (dir > 0 && this.beat === this.def.beats.length - 1) this.clock.seek(0);
    else if (dir > 0) this.clock.next();
    else this.clock.prev();
    this.draw();
    // read out only what the reader asked for: a playing loop would talk without end
    this.q('[data-xp-status]').textContent = mathPlain(this.def.beats[this.beat]!.narration);
  }

  private auto(): void {
    if (this.reduced || this.stopped) return;
    this.setPlaying(this.inView && !this.doc.hidden);
  }

  /* Input */

  private wire(): void {
    const { win, doc, card } = this;
    const main = this.slots[0]!.box;
    new win.ResizeObserver(() => {
      this.resize();
      this.draw();
    }).observe(this.q('[data-xp-board]'));
    new win.IntersectionObserver(
      (es) => {
        this.inView = es[es.length - 1]!.intersectionRatio >= 0.5;
        if (this.inView) this.auto();
        else if (this.clock.playing) this.setPlaying(false);
      },
      { threshold: [0, 0.5] },
    ).observe(main);
    doc.addEventListener('visibilitychange', () => {
      if (doc.hidden && this.clock.playing) this.setPlaying(false);
      else this.auto();
    });
    const theme = () => {
      this.theme = themeOf(doc);
      this.draw();
    };
    new win.MutationObserver(theme).observe(doc.documentElement, { attributeFilter: ['data-theme'] });
    win.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', theme);

    this.q('[data-xp-toggle]').addEventListener('click', () => this.toggle());
    this.q('[data-xp-prev]').addEventListener('click', () => this.step(-1));
    this.q('[data-xp-next]').addEventListener('click', () => this.step(1));
    const scrub = this.q<HTMLInputElement>('[data-xp-scrub]');
    scrub.addEventListener('input', () => {
      this.stopped = true;
      this.setPlaying(false);
      this.clock.seek(Number(scrub.value));
      this.draw();
    });
    const speed = this.q<HTMLButtonElement>('[data-xp-speed]');
    speed.addEventListener('click', () => {
      const v = SPEEDS[(SPEEDS.indexOf(this.clock.speed) + 1) % SPEEDS.length]!;
      this.clock.speed = v;
      speed.textContent = `${v}×`;
      speed.setAttribute('aria-label', `${v}× speed`);
    });
    const all = this.q<HTMLButtonElement>('[data-xp-all]');
    all.addEventListener('click', () => {
      const on = card.classList.toggle('show-all');
      all.setAttribute('aria-pressed', String(on));
    });
    const full = this.q<HTMLButtonElement>('[data-xp-full]');
    if (!card.requestFullscreen) full.hidden = true;
    full.addEventListener('click', () => this.fullScreen());
    doc.addEventListener('fullscreenchange', () => {
      const on = doc.fullscreenElement === card;
      full.setAttribute('aria-label', on ? 'Leave full screen' : 'Fill the screen');
      full.dataset.tip = on ? 'Leave full screen (F)' : 'Fill the screen (F)';
    });

    for (const t of card.querySelectorAll<HTMLElement>('[data-term]')) {
      const id = t.getAttribute('data-term')!;
      const button = t instanceof win.HTMLButtonElement;
      t.addEventListener('pointerenter', () => this.setHover(id));
      t.addEventListener('pointerleave', () => this.setHover(null));
      t.addEventListener('click', () => this.pin(id));
      if (button) {
        t.addEventListener('focus', () => t.matches(':focus-visible') && this.setHover(id));
        t.addEventListener('blur', () => this.setHover(null));
      }
    }

    // Keys work only while the focus is inside the figure. A figure the reader merely clicked on leaves Up and Down to
    // the page, so scrolling goes on; one reached with Tab turns with all four arrows.
    let clicked = false;
    main.addEventListener('pointerdown', () => (clicked = true));
    main.addEventListener('blur', () => (clicked = false));
    card.addEventListener('keydown', (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      const tag = (e.target as HTMLElement).tagName;
      const onMain = e.target === main;
      const tilt = onMain && !clicked;
      if (e.key === 'Tab') clicked = false;
      const d = 0.12;
      if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'SUMMARY') this.toggle();
      else if (e.key === ']') this.step(1);
      else if (e.key === '[') this.step(-1);
      else if (e.key === 'Escape' && this.pinned) this.pin(this.pinned);
      else if (onMain && e.key === 'ArrowLeft') this.rotate(-d, 0);
      else if (onMain && e.key === 'ArrowRight') this.rotate(d, 0);
      else if (tilt && e.key === 'ArrowUp') this.rotate(0, d);
      else if (tilt && e.key === 'ArrowDown') this.rotate(0, -d);
      else if (onMain && (e.key === 'r' || e.key === 'R')) this.rotate(0, 0, true);
      else if (e.key === 'f' || e.key === 'F') this.fullScreen();
      else return;
      e.preventDefault();
      e.stopPropagation();
    });

    // drag the main panel to turn it; double click puts it back
    let from: { x: number; y: number; moved: number } | null = null;
    main.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      from = { x: e.clientX, y: e.clientY, moved: 0 };
      main.setPointerCapture(e.pointerId);
    });
    main.addEventListener('pointermove', (e) => {
      if (!from) return;
      const dx = e.clientX - from.x;
      const dy = e.clientY - from.y;
      from = { x: e.clientX, y: e.clientY, moved: from.moved + Math.hypot(dx, dy) };
      if (from.moved > 3) this.rotate(-dx / 160, dy / 160);
    });
    const up = () => (from = null);
    main.addEventListener('pointerup', up);
    main.addEventListener('pointercancel', up);
    main.addEventListener('dblclick', () => this.rotate(0, 0, true));

    // pointing at a shape names its term in the equation; a click keeps it lit
    for (const s of this.slots) {
      const at = (e: PointerEvent | MouseEvent) => {
        const r = s.box.getBoundingClientRect();
        const p = s.panel;
        if (!p || !r.width) return null;
        const g = pickGroup(
          p,
          ((e.clientX - r.left) / r.width) * p.W,
          ((e.clientY - r.top) / r.height) * p.H,
        );
        return (g && this.def.terms.find((t) => t.groups.includes(g))?.id) || null;
      };
      s.box.addEventListener('pointermove', (e) => {
        if (!from) this.point(at(e));
      });
      s.box.addEventListener('pointerleave', () => this.point(null));
      let down = { x: 0, y: 0 };
      s.box.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
      s.box.addEventListener('click', (e) => {
        const id = at(e);
        if (id && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4) this.pin(id);
      });
    }
    this.auto();
  }

  private fullScreen(): void {
    if (this.doc.fullscreenElement) void this.doc.exitFullscreen();
    else void this.card.requestFullscreen?.().catch(() => undefined);
  }

  private rotate(yaw: number, pitch: number, reset = false): void {
    this.turn = reset ? { yaw: 0, pitch: 0 } : { yaw: this.turn.yaw + yaw, pitch: this.turn.pitch + pitch };
    this.card.dataset.xpTurn = `${this.turn.yaw.toFixed(2)},${this.turn.pitch.toFixed(2)}`;
    if (!this.clock.playing) this.draw();
  }

  /* Terms */

  private setHover(id: string | null): void {
    this.hover = id;
    this.applyLit();
  }

  private point(id: string | null): void {
    if (id === this.pointed) return;
    this.pointed = id;
    for (const t of this.card.querySelectorAll('[data-term]'))
      t.classList.toggle('is-pointed', id !== null && t.getAttribute('data-term') === id);
  }

  private pin(id: string): void {
    this.pinned = this.pinned === id ? null : id;
    for (const b of this.card.querySelectorAll<HTMLElement>('button[data-term]'))
      b.setAttribute('aria-pressed', String(b.dataset.term === this.pinned));
    const t = this.def.terms.find((x) => x.id === this.pinned);
    this.q('[data-xp-status]').textContent = t ? `${mathPlain(t.label)}: ${mathPlain(t.meaning)}` : '';
    this.applyLit();
  }

  private applyLit(): void {
    const id = this.hover ?? this.pinned;
    for (const t of this.card.querySelectorAll('[data-term]'))
      t.classList.toggle('is-lit', id !== null && t.getAttribute('data-term') === id);
    this.card.dataset.xpLit = id ?? '';
    if (!this.clock.playing) this.draw();
  }
}

/** Bring a figure to life in its own place. Several can live on a page; each plays only while it is in view. */
export async function mountExplainer(card: HTMLElement): Promise<ExplainerPlayer> {
  const def = await loadExplainer(card.dataset.explainer!);
  const player = new ExplainerPlayer(def, card);
  player.start();
  return player;
}
