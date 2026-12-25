import type { EngineConfig } from '../config/engineConfig';

export interface ClockSnapshot {
  day: number;
  date: string;
  speed: number;
  paused: boolean;
}

const DAY_MS = 86_400_000;

/** In-game time, driven only by the elapsed milliseconds passed to advance(). */
export class GameClock {
  private day = 0;
  private remainder = 0;
  private speedIndex = 0;
  private paused = false;

  constructor(private readonly config: EngineConfig['clock']) {}

  /** Returns the whole days that passed. Excess backlog is dropped, never queued. */
  advance(elapsedMs: number): number {
    if (this.paused || !(elapsedMs > 0)) return 0;
    this.remainder += elapsedMs * this.speed;
    const due = Math.floor(this.remainder / this.config.msPerDay);
    this.remainder %= this.config.msPerDay;
    return Math.min(due, this.config.maxTicksPerAdvance);
  }

  /** Commits one day. Called once per simulation tick. */
  tick(): void { this.day += 1; }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  faster(): void { this.speedIndex = Math.min(this.speedIndex + 1, this.config.speeds.length - 1); }
  slower(): void { this.speedIndex = Math.max(this.speedIndex - 1, 0); }

  setSpeed(speed: number): void {
    const index = this.config.speeds.indexOf(speed);
    if (index < 0) throw new Error(`Unknown speed: ${speed}`);
    this.speedIndex = index;
    this.paused = false;
  }

  restore({ day, speed, paused }: ClockSnapshot): void {
    if (!Number.isInteger(day) || day < 0) throw new Error('Invalid day');
    this.setSpeed(speed);
    this.day = day;
    this.paused = paused;
    this.remainder = 0;
  }

  reset(): void {
    this.day = 0;
    this.remainder = 0;
    this.speedIndex = 0;
    this.paused = false;
  }

  get speed(): number { return this.config.speeds[this.speedIndex] ?? 1; }

  snapshot(): ClockSnapshot {
    const date = new Date(Date.parse(this.config.startDate) + this.day * DAY_MS).toISOString().slice(0, 10);
    return { day: this.day, date, speed: this.speed, paused: this.paused };
  }
}
