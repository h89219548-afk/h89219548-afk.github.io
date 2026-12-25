export interface Scheduler {
  now(): number;
  set(callback: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

export const timerScheduler: Scheduler = {
  now: () => performance.now(),
  set: (callback, ms) => setTimeout(callback, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** Self-rescheduling timer: frames never overlap and a late device gets a capped delta. */
export class SimulationLoop {
  private handle: unknown;
  private last = 0;
  private generation = 0;
  private active = false;

  constructor(
    private readonly onFrame: (deltaMs: number) => void,
    private readonly onError: (error: unknown) => void,
    private readonly options: { intervalMs: number; maxDeltaMs: number },
    private readonly scheduler: Scheduler = timerScheduler,
  ) {}

  get running(): boolean { return this.active; }

  start(): void {
    if (this.active) return;
    this.active = true;
    this.last = this.scheduler.now();
    this.schedule(++this.generation);
  }

  stop(): void {
    this.active = false;
    this.generation += 1;
    this.scheduler.clear(this.handle);
  }

  private schedule(generation: number): void {
    this.handle = this.scheduler.set(() => {
      if (generation !== this.generation) return;
      const now = this.scheduler.now();
      const delta = Math.min(now - this.last, this.options.maxDeltaMs);
      this.last = now;
      try {
        this.onFrame(delta);
      } catch (error) {
        this.stop();
        this.onError(error);
      }
      if (generation === this.generation) this.schedule(generation);
    }, this.options.intervalMs);
  }
}
