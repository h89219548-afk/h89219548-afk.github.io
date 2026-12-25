import { SystemRegistry } from '../../systems/SystemRegistry';
import { createEngineConfig, type EngineConfig, type EngineConfigOverrides } from '../config/engineConfig';
import { EventBus } from '../events/EventBus';
import type { GameEvents } from '../events/gameEvents';
import { Logger, type LogSink } from '../logging/Logger';
import { createGameState } from '../state/gameState';
import { GameClock, type ClockSnapshot } from '../time/GameClock';
import type { GameSystem } from '../types/system';
import { SimulationLoop, type Scheduler } from './SimulationLoop';

export type EngineStatus = GameEvents['engine:status']['status'];

export interface EngineOptions {
  config?: EngineConfigOverrides;
  scheduler?: Scheduler;
  logSink?: LogSink;
}

export class Engine {
  readonly config: EngineConfig;
  readonly logger: Logger;
  readonly events: EventBus<GameEvents>;
  readonly systems: SystemRegistry;
  readonly state: ReturnType<typeof createGameState>;
  private readonly clock: GameClock;
  private readonly loop: SimulationLoop;
  private currentStatus: EngineStatus = 'idle';

  constructor({ config, scheduler, logSink }: EngineOptions = {}) {
    this.config = createEngineConfig(config);
    this.logger = new Logger(this.config.logging.level, this.config.logging.historySize, logSink);
    this.events = new EventBus<GameEvents>(
      (error, event) => this.logger.error('events', `listener failed: ${event}`, error),
      this.config.events.maxDepth,
    );
    this.systems = new SystemRegistry({ events: this.events, logger: this.logger });
    this.clock = new GameClock(this.config.clock);
    this.state = createGameState(this.clock.snapshot());
    this.loop = new SimulationLoop(
      (delta) => this.step(delta),
      (error) => {
        this.logger.error('loop', 'frame failed', error);
        this.setStatus('error');
      },
      this.config.loop,
      scheduler,
    );
  }

  get status(): EngineStatus { return this.currentStatus; }

  register(system: GameSystem): void { this.systems.register(system); }

  start(): void {
    if (this.currentStatus === 'running') return;
    try {
      this.systems.initAll();
    } catch (error) {
      this.logger.error('engine', 'start failed', error);
      this.setStatus('error');
      return;
    }
    this.loop.start();
    this.setStatus('running');
    this.logger.info('engine', 'started');
  }

  /** Stops the loop and disposes systems; game time is kept. */
  stop(): void {
    if (this.currentStatus !== 'running' && this.currentStatus !== 'error') return;
    this.loop.stop();
    this.systems.disposeAll({ keepRegistered: true });
    this.setStatus('stopped');
  }

  restart(): void {
    this.stop();
    this.clock.reset();
    this.state.reset();
    this.start();
  }

  pause(): void { this.control(() => this.clock.pause()); }
  resume(): void { this.control(() => this.clock.resume()); }
  faster(): void { this.control(() => this.clock.faster()); }
  slower(): void { this.control(() => this.clock.slower()); }

  toggle(): void { if (this.state.getState().clock.paused) this.resume(); else this.pause(); }
  setSpeed(speed: number): void { this.control(() => this.clock.setSpeed(speed)); }
  restoreClock(snapshot: ClockSnapshot): void { this.control(() => this.clock.restore(snapshot)); }

  /** Advances the simulation by real elapsed time. */
  step(elapsedMs: number): void {
    const days = this.clock.advance(elapsedMs);
    for (let i = 0; i < days; i += 1) {
      this.clock.tick();
      const time = this.clock.snapshot();
      this.systems.updateAll(time);
      this.events.emit('clock:tick', { day: time.day, date: time.date });
      if (this.config.development.logTicks) this.logger.debug('clock', time.date);
    }
    if (days > 0) this.publishClock();
  }

  private control(action: () => void): void {
    const before = this.clock.snapshot();
    action();
    this.publishClock();
    const after = this.clock.snapshot();
    if (before.paused !== after.paused) this.events.emit(after.paused ? 'simulation:paused' : 'simulation:resumed', {});
    if (before.speed !== after.speed) this.events.emit('simulation:speed-changed', { speed: after.speed });
  }

  private publishClock(): void {
    this.state.update('clock', () => this.clock.snapshot());
  }

  private setStatus(status: EngineStatus): void {
    this.currentStatus = status;
    this.events.emit('engine:status', { status });
  }
}
