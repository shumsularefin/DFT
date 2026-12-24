// The explainer's clock and frame governor (M17.3, D-177). Pure: the player feeds it timestamps, so play, pause, seek,
// beat steps and the adaptive update rate are tested in Node without a browser.
import { beatAt, beatSettled, beatStart, type Compiled } from './timeline';

export class PlayerClock {
  t = 0;
  playing = false;
  speed = 1;
  /** Start again at the end (M18: a figure runs until the reader pauses it). `wrapped` counts the restarts. */
  loop = false;
  wrapped = 0;
  private last: number | undefined;

  constructor(public c: Compiled) {}

  play(now: number): void {
    if (this.t >= this.c.total) this.t = 0;
    this.playing = true;
    this.last = now;
  }

  pause(): void {
    this.playing = false;
    this.last = undefined;
  }

  toggle(now: number): void {
    if (this.playing) this.pause();
    else this.play(now);
  }

  /** Advance to `now`; returns true when time moved. A long gap (a hidden tab) counts as at most 250 ms. */
  tick(now: number): boolean {
    if (!this.playing) return false;
    const dt = Math.min(250, Math.max(0, now - (this.last ?? now)));
    this.last = now;
    this.t = Math.min(this.c.total, this.t + dt * this.speed);
    if (this.t >= this.c.total) {
      if (this.loop) {
        this.t = 0;
        this.wrapped++;
      } else this.pause();
    }
    return dt > 0;
  }

  seek(t: number): void {
    this.t = Math.min(this.c.total, Math.max(0, t));
  }

  get beat(): number {
    return beatAt(this.c, this.t);
  }

  /** Next beat: while playing, from its start; while paused, straight to its finished picture. */
  next(): void {
    const i = Math.min(this.c.starts.length - 1, this.beat + 1);
    this.seek(this.playing ? beatStart(this.c, i) : beatSettled(this.c, i));
  }

  /** Previous beat. While playing, a beat that has run for a while restarts first (like a music player). */
  prev(): void {
    const i = this.beat;
    if (this.playing) {
      const into = this.t - beatStart(this.c, i);
      this.seek(beatStart(this.c, into > 600 ? i : Math.max(0, i - 1)));
    } else this.seek(i === 0 ? 0 : beatSettled(this.c, i - 1));
  }
}

/**
 * How often the panels are rebuilt. Starts at every frame and backs off to 30 or 20 updates a second when building a
 * frame takes long (a smoothed build time over 8 or 16 ms), so a slow machine stays responsive; it recovers when builds
 * get fast again. The clock keeps real time either way, so a slow machine sees fewer frames, never a slower story.
 */
export class FrameGovernor {
  private avg = 0;
  private lastUpdate = -Infinity;

  get interval(): number {
    return this.avg > 16 ? 50 : this.avg > 8 ? 33 : 0;
  }

  shouldUpdate(now: number): boolean {
    return now - this.lastUpdate >= this.interval;
  }

  record(now: number, buildMs: number): void {
    this.lastUpdate = now;
    this.avg = this.avg ? this.avg * 0.8 + buildMs * 0.2 : buildMs;
  }

  get averageMs(): number {
    return this.avg;
  }
}
