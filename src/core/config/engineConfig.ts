import type { LogLevel } from '../logging/Logger';
import { isValidDate } from '../time/calendar';
import defaults from './engine.config.json';

export interface EngineConfig {
  clock: { startDate: string; msPerDay: number; speeds: number[]; maxTicksPerAdvance: number };
  loop: { intervalMs: number; maxDeltaMs: number };
  events: { maxDepth: number };
  logging: { level: LogLevel; historySize: number };
  development: { logTicks: boolean };
}

export type EngineConfigOverrides = { [K in keyof EngineConfig]?: Partial<EngineConfig[K]> };

export function createEngineConfig(overrides: EngineConfigOverrides = {}): EngineConfig {
  const base = structuredClone(defaults) as EngineConfig;
  const config: EngineConfig = {
    clock: { ...base.clock, ...overrides.clock },
    loop: { ...base.loop, ...overrides.loop },
    events: { ...base.events, ...overrides.events },
    logging: { ...base.logging, ...overrides.logging },
    development: { ...base.development, ...overrides.development },
  };
  const { clock, loop, events, logging } = config;
  const positive = [clock.msPerDay, clock.maxTicksPerAdvance, loop.intervalMs, loop.maxDeltaMs, events.maxDepth, logging.historySize, ...clock.speeds];
  if (!clock.speeds.length || positive.some((n) => !Number.isFinite(n) || n <= 0)) {
    throw new Error('Invalid engine config: numeric values must be positive');
  }
  if (!isValidDate(clock.startDate)) throw new Error('Invalid engine config: startDate');
  return config;
}
