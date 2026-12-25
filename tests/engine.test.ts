import { describe, expect, test } from 'vitest';
import { createEngineConfig } from '../src/core/config/engineConfig';
import { Engine } from '../src/core/engine/Engine';
import type { Scheduler } from '../src/core/engine/SimulationLoop';
import { EventBus } from '../src/core/events/EventBus';
import { Logger } from '../src/core/logging/Logger';
import { StateManager } from '../src/core/state/StateManager';
import { GameClock } from '../src/core/time/GameClock';
import type { GameSystem } from '../src/core/types/system';

function fakeScheduler() {
  let time = 0;
  let next: (() => void) | undefined;
  const scheduler: Scheduler = {
    now: () => time,
    set: (callback) => (next = callback),
    clear: () => { next = undefined; },
  };
  const advance = (ms: number) => { time += ms; const run = next; next = undefined; run?.(); };
  return { scheduler, advance, pending: () => next !== undefined };
}

const makeEngine = (scheduler = fakeScheduler().scheduler) => new Engine({ scheduler, logSink: () => {} });

const system = (id: string, log: string[], extra: Partial<GameSystem> = {}): GameSystem => ({
  id,
  init: () => { log.push(`init:${id}`); },
  dispose: () => { log.push(`dispose:${id}`); },
  ...extra,
});

describe('state', () => {
  const make = () => new StateManager({ box: { n: 1 } }, { box: (b) => b.n >= 0 });

  test('creates, reads, updates and resets', () => {
    const state = make();
    state.update('box', (b) => ({ n: b.n + 1 }));
    expect(state.getState().box.n).toBe(2);
    state.reset();
    expect(state.getState().box.n).toBe(1);
  });

  test('rejects invalid updates and direct mutation', () => {
    const state = make();
    expect(() => state.update('box', () => ({ n: -1 }))).toThrow();
    expect(() => { (state.getState().box as { n: number }).n = 9; }).toThrow();
    state.snapshot().box.n = 9;
    expect(state.getState().box.n).toBe(1);
  });
});

describe('events', () => {
  test('unsubscribes and isolates listener errors', () => {
    const errors: unknown[] = [];
    const bus = new EventBus<{ ping: number }>((e) => errors.push(e));
    const seen: number[] = [];
    bus.on('ping', () => { throw new Error('bad'); });
    const off = bus.on('ping', (n) => seen.push(n));
    bus.emit('ping', 1);
    off();
    bus.emit('ping', 2);
    expect(seen).toEqual([1]);
    expect(errors).toHaveLength(2);
  });

  test('stops runaway recursion', () => {
    const errors: unknown[] = [];
    const bus = new EventBus<{ ping: number }>((e) => errors.push(e), 4);
    let calls = 0;
    bus.on('ping', () => { calls += 1; bus.emit('ping', 0); });
    bus.emit('ping', 0);
    expect(calls).toBe(4);
    expect(errors).toHaveLength(1);
  });
});

describe('systems', () => {
  test('dependency order, reverse disposal, subscription cleanup', () => {
    const engine = makeEngine();
    const log: string[] = [];
    engine.register(system('b', log, { dependencies: ['a'] }));
    engine.register(system('a', log, { init: (ctx) => { log.push('init:a'); ctx.subscribe('clock:tick', () => {}); } }));
    engine.start();
    expect(engine.systems.activeIds).toEqual(['a', 'b']);
    expect(engine.events.listenerCount('clock:tick')).toBe(1);
    engine.stop();
    expect(log).toEqual(['init:a', 'init:b', 'dispose:b', 'dispose:a']);
    expect(engine.events.listenerCount('clock:tick')).toBe(0);
  });

  test('init failure rolls everything back', () => {
    const engine = makeEngine();
    const log: string[] = [];
    engine.register(system('a', log));
    engine.register(system('bad', log, { init: () => { throw new Error('boom'); } }));
    engine.start();
    expect(engine.status).toBe('error');
    expect(engine.systems.activeIds).toEqual([]);
    expect(log).toEqual(['init:a', 'dispose:bad', 'dispose:a']);
  });

  test('failing update is isolated and interval is respected', () => {
    const engine = makeEngine();
    const days: number[] = [];
    engine.register(system('bad', [], { update: () => { throw new Error('x'); } }));
    engine.register(system('slow', [], { interval: 2, update: (t) => { days.push(t.day); } }));
    engine.start();
    engine.step(4000);
    expect(engine.systems.statusOf('bad')).toBe('failed');
    expect(days).toEqual([2, 4]);
  });

  test('rejects missing and circular dependencies', () => {
    const missing = makeEngine();
    missing.register(system('a', [], { dependencies: ['nope'] }));
    missing.start();
    expect(missing.status).toBe('error');
    const circular = makeEngine();
    circular.register(system('a', [], { dependencies: ['b'] }));
    circular.register(system('b', [], { dependencies: ['a'] }));
    circular.start();
    expect(circular.status).toBe('error');
  });
});

describe('clock and loop', () => {
  test('pause, resume, speed, cap, date, reset', () => {
    const clock = new GameClock(createEngineConfig().clock);
    clock.pause();
    expect(clock.advance(5000)).toBe(0);
    clock.resume();
    clock.faster();
    expect(clock.advance(1000)).toBe(2);
    expect(clock.advance(1_000_000)).toBe(16);
    clock.slower();
    expect(clock.speed).toBe(1);
    clock.tick();
    expect(clock.snapshot().date).toBe('2026-01-02');
    clock.reset();
    expect(clock.snapshot().day).toBe(0);
  });

  test('loop advances, caps lag, stops and restarts', () => {
    const fake = fakeScheduler();
    const engine = makeEngine(fake.scheduler);
    engine.start();
    fake.advance(1000);
    fake.advance(60_000);
    expect(engine.state.getState().clock.day).toBe(2);
    engine.stop();
    expect(fake.pending()).toBe(false);
    engine.restart();
    expect(engine.state.getState().clock.day).toBe(0);
    expect(engine.status).toBe('running');
  });

  test('config validation and log levels', () => {
    expect(() => createEngineConfig({ clock: { msPerDay: 0 } })).toThrow();
    const logger = new Logger('warn', 10, () => {});
    logger.info('t', 'hidden');
    logger.error('t', 'shown');
    expect(logger.history).toHaveLength(1);
  });
});
