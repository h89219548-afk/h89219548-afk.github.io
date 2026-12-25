import { expect, test } from 'vitest';
import { Engine } from '../src/core/engine/Engine';
import { ActiveCountryManager } from '../src/core/player/CountryControl';
import { SaveManager } from '../src/core/save/SaveManager';
import { MemoryStorage } from '../src/core/save/storage';
import { calendarInfo, isValidDate } from '../src/core/time/calendar';
import { GeoRepository } from '../src/geography';

const setup = (storage = new MemoryStorage()) => {
  const repo = new GeoRepository();
  repo.addAll([{ id: 'country:AAA', type: 'country', names: { en: 'A' } }]);
  const engine = new Engine({ logSink: () => {} });
  const active = new ActiveCountryManager(repo, engine.state, engine.events);
  let value = 1;
  engine.register({ id: 'demo', init() {}, dispose() {}, saveState: () => value, loadState: (v) => { value = v as number; } });
  return { storage, engine, active, saves: new SaveManager(storage, engine, active, 'test'), get: () => value, set: (v: number) => { value = v; } };
};

test('calendar and speeds', () => {
  expect(isValidDate('2028-02-29')).toBe(true);
  expect(isValidDate('2026-02-29')).toBe(false);
  expect(calendarInfo('2026-12-31').month).toBe(12);
  const { engine } = setup();
  expect(engine.state.getState().clock.date).toBe('2026-01-01');
  engine.setSpeed(50);
  engine.step(200);
  expect(engine.state.getState().clock.day).toBe(10);
  engine.pause();
  engine.step(1000);
  expect(engine.state.getState().clock.day).toBe(10);
  expect(() => engine.setSpeed(3)).toThrow();
});

test('save, list, rename, load restores everything, delete', async () => {
  const t = setup();
  t.active.take('country:AAA');
  t.engine.setSpeed(5);
  t.engine.step(1000);
  const { id } = await t.saves.save('one');
  t.active.clear(); t.set(9); t.engine.restoreClock({ day: 0, date: '2026-01-01', speed: 1, paused: true });
  await t.saves.load(id);
  expect(t.active.countryId).toBe('country:AAA');
  expect(t.engine.state.getState().clock.date).toBe('2026-01-06');
  expect(t.engine.state.getState().clock.speed).toBe(5);
  expect(t.get()).toBe(1);
  await t.saves.rename(id, 'two');
  expect((await t.saves.list())[0]?.data?.name).toBe('two');
  await t.saves.delete(id);
  expect(await t.saves.list()).toHaveLength(0);
});

test('corruption, versions and failed writes', async () => {
  const t = setup();
  const { id } = await t.saves.save('one');
  await t.saves.save('two', id);
  t.storage.data.set(id, '{broken');
  expect((await t.saves.load(id)).recovered).toBe(true);
  expect(() => t.saves.parse('{"schema":99}')).toThrow('Incompatible');
  t.storage.put = async () => { throw new Error('quota'); };
  expect(await t.saves.autosave()).toBe(false);
});
