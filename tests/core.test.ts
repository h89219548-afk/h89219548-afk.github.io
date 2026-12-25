import { expect, test } from 'vitest';
import { EventBus } from '../src/core/events/EventBus';
import type { GameEvents } from '../src/core/events/gameEvents';
import { SystemRegistry } from '../src/systems';
import { formatPhase } from '../src/utils/formatPhase';

test('EventBus delivers and unsubscribes', () => {
  const bus = new EventBus<GameEvents>();
  const seen: string[] = [];
  const off = bus.on('system:registered', ({ id }) => seen.push(id));
  bus.emit('system:registered', { id: 'a' });
  off();
  bus.emit('system:registered', { id: 'b' });
  expect(seen).toEqual(['a']);
});

test('SystemRegistry registers, rejects duplicates, disposes in reverse', () => {
  const registry = new SystemRegistry({ events: new EventBus<GameEvents>() });
  const disposed: string[] = [];
  const make = (id: string) => ({ id, init() {}, dispose: () => disposed.push(id) });
  registry.register(make('a'));
  registry.register(make('b'));
  expect(() => registry.register(make('a'))).toThrow();
  expect(registry.count).toBe(2);
  registry.initAll();
  registry.disposeAll();
  expect(disposed).toEqual(['b', 'a']);
  expect(registry.count).toBe(0);
});

test('formatPhase pads numbers', () => {
  expect(formatPhase(1, 12)).toBe('01 / 12');
});
