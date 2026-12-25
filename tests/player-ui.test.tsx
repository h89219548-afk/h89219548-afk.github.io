import { renderToString } from 'react-dom/server';
import { expect, test } from 'vitest';
import { ConfirmDialog } from '../src/components/country/ConfirmDialog';
import { CountryHome } from '../src/components/country/CountryHome';
import { listDivisions } from '../src/components/country/listDivisions';
import { activeCountryIdFromSerialized, ActiveCountryManager, CountrySelectionManager } from '../src/core/player/CountryControl';
import { Engine } from '../src/core/engine/Engine';
import { GeoRepository } from '../src/geography';
import { resolveMapConfig } from '../src/map/MapConfiguration';
import { MapController } from '../src/map/MapController';

const repo = new GeoRepository();
repo.addAll([
  { id: 'country:AAA', type: 'country', names: { en: 'Aland' }, iso2: 'AA' },
  { id: 'division:AA-1', type: 'division', names: { en: 'North' }, countryId: 'country:AAA', level: 1 },
  { id: 'division:AA-2', type: 'division', names: { en: 'Town' }, countryId: 'country:AAA', parentId: 'division:AA-1', level: 2 },
]);
const noop = () => {};
const names = (parent: string, q = '') => listDivisions(repo, 'country:AAA', parent, q).map((d) => d.names.en);

test('division hierarchy and search', () => {
  expect(names('country:AAA')).toEqual(['North']);
  expect(names('division:AA-1')).toEqual(['Town']);
  expect(names('country:AAA', 'tow')).toEqual(['Town']);
});

test('map selection feeds the selection manager', () => {
  const map = new MapController(resolveMapConfig(), repo);
  const selection = new CountrySelectionManager(repo);
  map.focus('division:AA-2');
  selection.inspect(map.getSnapshot().selection?.id);
  expect(selection.id).toBe('country:AAA');
  map.clearSelection();
  selection.inspect(map.getSnapshot().selection?.id);
  expect(selection.id).toBe(null);
});

test('identity and registry', () => {
  const engine = new Engine({ logSink: noop });
  const active = new ActiveCountryManager(repo, engine.state, engine.events);
  engine.register(active);
  active.setName('  Sam  ');
  active.take('country:AAA');
  expect(engine.state.getState().player.name).toBe('Sam');
  expect(engine.state.getState().player.selectionStatus).toBe('controlling');
  expect(engine.systems.get('player-control') === active).toBe(true);
});

test('dialog and overview render without missing data', () => {
  const dialog = renderToString(<ConfirmDialog country={repo.getById('country:AAA')!} onConfirm={noop} onCancel={noop} />);
  expect(dialog.includes('Aland')).toBe(true);
  expect(dialog.includes('العاصمة')).toBe(false);
  const home = renderToString(<CountryHome repository={repo} countryId="country:AAA" playerName="Sam" onRename={noop} onMap={noop} />);
  expect(home.includes('لا توجد حدود هندسية للمعاينة')).toBe(true);
});


test('reads active country from the serialized player envelope', () => {
  expect(activeCountryIdFromSerialized(JSON.stringify({ version: 1, player: { activeCountryId: 'country:AAA' } }))).toBe('country:AAA');
  expect(activeCountryIdFromSerialized(JSON.stringify({ activeCountryId: 'country:AAA' }))).toBe('country:AAA');
  expect(activeCountryIdFromSerialized('{broken')).toBe(null);
  expect(activeCountryIdFromSerialized(JSON.stringify({ version: 1, player: { activeCountryId: null } }))).toBe(null);
});
