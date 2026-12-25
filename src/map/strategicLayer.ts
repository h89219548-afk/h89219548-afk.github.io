import type { Map as MapLibreMap, GeoJSONSource } from 'maplibre-gl';
import type { GeoRepository } from '../geography';
import { displayName } from './MapDataAdapter';
import { loadCities, loadCountries } from '../geography/countryData';
import { economy, population, unemploymentRate } from '../systems/economy/EconomySystem';
import { territory } from '../systems/territory/TerritorySystem';
import { military, positionOf } from '../systems/military/MilitarySystem';
import { trade } from '../systems/trade/TradeSystem';
import { politics } from '../systems/politics/PoliticalSystem';
import { diplomacy } from '../systems/diplomacy/DiplomacySystem';
import { addCountryLabels, OFFLINE_MAP } from './offline';
import { createDiplomacyLinkBuilder, type DiplomacyLinkMode } from './diplomacyMapLinks';

export type MapMode = 'political' | 'population' | 'gdp' | 'approval' | 'unrest' | 'unemployment' | 'inflation' | 'debt' | 'stability' | 'energy' | 'food' | 'military' | 'trade' | 'diplomaticTrust' | 'diplomaticTension' | 'diplomaticNetwork' | 'treaties' | 'alliances' | 'organizations' | 'sanctions' | 'disputes' | 'missions' | 'influence';
export const MAP_MODES: { id: MapMode; label: string; legend: string; value?: (id: string) => number | undefined }[] = [
  { id: 'political', label: 'سياسية', legend: 'اللون حسب الدولة المسيطرة' },
  { id: 'population', label: 'السكان', legend: 'اقتصاد المحاكاة', value: (id) => { const s = economy.get(id); return s && population(s); } },
  { id: 'gdp', label: 'الناتج', legend: 'اقتصاد المحاكاة', value: (id) => economy.get(id)?.gdp.nominal },
  { id: 'approval', label: 'رضا الشعب', legend: 'سياسة المحاكاة (سيناريو افتراضي)', value: (id) => politics.get(id)?.government.approval },
  { id: 'unrest', label: 'الاضطراب', legend: 'سياسة المحاكاة (سيناريو افتراضي)', value: (id) => politics.get(id)?.stability.unrestPressure },
  { id: 'unemployment', label: 'البطالة', legend: 'اقتصاد المحاكاة', value: (id) => { const s = economy.get(id); return s && unemploymentRate(s); } },
  { id: 'inflation', label: 'التضخم', legend: 'اقتصاد المحاكاة', value: (id) => economy.get(id)?.inflation },
  { id: 'debt', label: 'الدين', legend: 'اقتصاد المحاكاة', value: (id) => economy.get(id)?.debt },
  { id: 'stability', label: 'الاستقرار', legend: 'سياسة المحاكاة (سيناريو افتراضي)', value: (id) => politics.get(id)?.stability.political },
  { id: 'energy', label: 'عجز الطاقة', legend: 'اقتصاد المحاكاة', value: (id) => economy.get(id)?.energy.shortage },
  { id: 'food', label: 'عجز الغذاء', legend: 'اقتصاد المحاكاة', value: (id) => economy.get(id)?.food.shortage },
  { id: 'military', label: 'الجيوش', legend: 'عدد الوحدات المتمركزة', value: (id) => military.all().filter((u) => !u.to && u.at === id).length || undefined },
  { id: 'trade', label: 'التجارة', legend: 'عدد الاتفاقيات', value: (id) => trade.all().filter((d) => d.a === id || d.b === id).length || undefined },
  { id: 'diplomaticTrust', label: 'الثقة الدبلوماسية', legend: 'متوسط الثقة في العلاقات المسجلة', value: (id) => { const rs = diplomacy.partners(territory.ownerOf(id)); return rs.length ? rs.reduce((sum, r) => sum + r.trust, 0) / rs.length : undefined; } },
  { id: 'diplomaticTension', label: 'التوتر الدبلوماسي', legend: 'متوسط التوتر في العلاقات المسجلة', value: (id) => { const rs = diplomacy.partners(territory.ownerOf(id)); return rs.length ? rs.reduce((sum, r) => sum + r.tension, 0) / rs.length : undefined; } },
  { id: 'diplomaticNetwork', label: 'الشبكة الدبلوماسية', legend: 'عدد العلاقات الثنائية المسجلة', value: (id) => diplomacy.partners(territory.ownerOf(id)).length || undefined },
  { id: 'treaties', label: 'المعاهدات', legend: 'عدد المعاهدات النشطة', value: (id) => diplomacy.allTreaties(territory.ownerOf(id)).filter((t) => t.status === 'active').length || undefined },
  { id: 'alliances', label: 'التحالفات', legend: 'عدد التحالفات النشطة', value: (id) => diplomacy.allAlliances(territory.ownerOf(id)).filter((a) => a.status === 'active').length || undefined },
  { id: 'organizations', label: 'المنظمات الدولية', legend: 'عدد العضويات المؤسسية', value: (id) => diplomacy.allOrganizations(territory.ownerOf(id)).filter((o) => o.members.includes(territory.ownerOf(id))).length || undefined },
  { id: 'sanctions', label: 'العقوبات', legend: 'حزم العقوبات النشطة الصادرة أو المفروضة', value: (id) => diplomacy.allSanctions(territory.ownerOf(id)).filter((s) => s.status === 'active').length || undefined },
  { id: 'disputes', label: 'النزاعات', legend: 'عدد النزاعات المفتوحة', value: (id) => diplomacy.allDisputes(territory.ownerOf(id)).filter((d) => d.status !== 'resolved').length || undefined },
  { id: 'missions', label: 'البعثات الدبلوماسية', legend: 'عدد البعثات النشطة المرسلة أو المستقبلة', value: (id) => diplomacy.allMissions(territory.ownerOf(id)).filter((m) => m.status === 'active').length || undefined },
  { id: 'influence', label: 'النفوذ الدولي', legend: 'مؤشر النفوذ الدبلوماسي والمؤسسي والتنموي', value: (id) => { const v = diplomacy.influence(territory.ownerOf(id)); return (v.diplomatic + v.institutional + v.development + v.reputation) / 4; } },
];
export const SCALE = ['#2c4a6b', '#2f6f73', '#6f8f55', '#c59a45', '#c4553d'];
export const NO_DATA = '#4a5258';
const POLITICAL = ['#7a5c4f', '#4f6d7a', '#6a7a4f', '#7a4f6b', '#8a7a45', '#4f7a66', '#5b5b86', '#86604a'];
const SOURCE = 'wd-countries';
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Fills real country polygons from game state. Geometry is uploaded once; updates only change feature-state. */
export function attachStrategicLayer(map: MapLibreMap, repository: GeoRepository, onDataError?: (error: unknown) => void) {
  let mode: MapMode = 'political';
  let diplomacyLinkMode: DiplomacyLinkMode = 'all';
  let ids: string[] = [];
  let alive = true;
  const painted = new Map<string, string>();
  // Initialized after the country dataset is loaded; country geometry is static for this map session.
  let buildDiplomacyLinks: ReturnType<typeof createDiplomacyLinkBuilder> | undefined;

  const paint = () => {
    if (!alive || !map.getSource(SOURCE)) return;
    const definition = MAP_MODES.find((m) => m.id === mode)!;
    let value = definition.value;
    // Build these aggregates once per paint instead of rescanning all units/deals for every country.
    if (mode === 'military') {
      const counts = new Map<string, number>();
      for (const unit of military.all()) if (!unit.to) counts.set(unit.at, (counts.get(unit.at) ?? 0) + 1);
      value = (id) => counts.get(id);
    } else if (mode === 'trade') {
      const counts = new Map<string, number>();
      for (const deal of trade.all()) { counts.set(deal.a, (counts.get(deal.a) ?? 0) + 1); counts.set(deal.b, (counts.get(deal.b) ?? 0) + 1); }
      value = (id) => counts.get(id);
    }
    const valueById = value ? new Map(ids.map((id) => [id, value!(id)])) : undefined;
    const values = valueById ? [...valueById.values()].filter((v): v is number => v !== undefined).sort((a, b) => a - b) : [];
    const rankOf = (target: number): number => {
      let low = 0, high = values.length;
      while (low < high) { const mid = (low + high) >>> 1; if (values[mid]! < target) low = mid + 1; else high = mid; }
      return low; // first equal value, matching Array#indexOf semantics.
    };
    for (const id of ids) {
      let color = POLITICAL[hash(territory.ownerOf(id)) % POLITICAL.length]!;
      if (valueById) {
        const v = valueById.get(id);
        // Quintile rank among countries that have data; binary search avoids O(n²) indexOf scans.
        color = v === undefined || values.length === 0 ? NO_DATA : SCALE[Math.min(4, Math.floor((rankOf(v) / values.length) * 5))]!;
      }
      if (painted.get(id) !== color) { painted.set(id, color); map.setFeatureState({ source: SOURCE, id }, { color }); }
    }
  };

  // Unit markers and routes; they move only when a game day passes.
  const units = () => ({ type: 'FeatureCollection' as const, features: military.all().flatMap((u) => [
    { type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: positionOf(u) } },
    ...(u.to ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: [positionOf(u), u.dest] } }] : []),
  ]) });
  const moveUnits = () => { if (alive) (map.getSource('wd-units') as GeoJSONSource | undefined)?.setData(units()); };

  const routes = () => ({ type: 'FeatureCollection' as const, features: trade.all().filter((d) => trade.active(d)).map((d) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: [d.from, d.to] } })) });
  const drawTrade = () => { if (alive) (map.getSource('wd-trade') as GeoJSONSource | undefined)?.setData(routes()); };
  const drawDiplomacyLinks = () => {
    if (!alive) return;
    const source = map.getSource('wd-diplomacy-links') as GeoJSONSource | undefined;
    if (source && buildDiplomacyLinks) source.setData(buildDiplomacyLinks(diplomacy) as unknown as Parameters<GeoJSONSource['setData']>[0]);
  };
  const diplomacyFilter = () => diplomacyLinkMode === 'all' ? ['has', 'kind'] : ['==', ['get', 'kind'], diplomacyLinkMode];

  const add = async () => {
    await loadCountries(repository);
    if (!alive || map.getSource(SOURCE)) return;
    buildDiplomacyLinks ??= createDiplomacyLinkBuilder(repository);
    const countries = [...repository.view('country').all(), ...repository.view('territory').all()].filter((c) => c.geometry);
    ids = countries.map((c) => c.id);
    map.addSource(SOURCE, { type: 'geojson', promoteId: 'id', data: { type: 'FeatureCollection', features: countries.map((c) => ({ type: 'Feature', properties: { id: c.id }, geometry: c.geometry })) } as unknown as Parameters<GeoJSONSource['setData']>[0] });
    const below = map.getLayer('borders') ? 'borders' : undefined;
    map.addLayer({ id: SOURCE, type: 'fill', source: SOURCE, paint: { 'fill-color': ['coalesce', ['feature-state', 'color'], NO_DATA], 'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.98, 0.8] } }, below);
    map.addLayer({ id: `${SOURCE}-line`, type: 'line', source: SOURCE, paint: { 'line-color': '#d6b36a', 'line-width': 0.7 } }, below);
    map.addSource('wd-trade', { type: 'geojson', data: routes() });
    map.addSource('wd-diplomacy-links', { type: 'geojson', data: buildDiplomacyLinks(diplomacy) as unknown as Parameters<GeoJSONSource['setData']>[0] });
    map.addLayer({ id: 'wd-diplomacy-links', type: 'line', source: 'wd-diplomacy-links', filter: diplomacyFilter() as never, paint: {
      'line-color': ['match', ['get', 'kind'], 'relations', '#9aa7b5', 'treaties', '#62c7a5', 'alliances', '#e7c45b', 'sanctions', '#d96b6b', 'disputes', '#e28b52', 'missions', '#78a9e8', 'organizations', '#b18be0', 'aid', '#69b7c8', '#9aa7b5'],
      'line-width': ['match', ['get', 'kind'], 'alliances', 3.2, 'disputes', 2.8, 'sanctions', 2.8, 1.8],
      'line-opacity': 0.82, 'line-blur': 0.15,
    } });
    map.addLayer({ id: 'wd-trade', type: 'line', source: 'wd-trade', paint: { 'line-color': '#5fd0c4', 'line-width': 2 } });
    map.addSource('wd-units', { type: 'geojson', data: units() });
    map.addLayer({ id: 'wd-routes', type: 'line', source: 'wd-units', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#ffd166', 'line-width': 2, 'line-dasharray': [2, 2] } });
    map.addLayer({ id: 'wd-units', type: 'circle', source: 'wd-units', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 7, 'circle-color': '#ffd166', 'circle-stroke-width': 2, 'circle-stroke-color': '#08191f' } });
    map.addSource('wd-cities', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'wd-cities', type: 'circle', source: 'wd-cities', minzoom: 3, paint: { 'circle-radius': ['case', ['get', 'capital'], 6, 3], 'circle-color': ['case', ['get', 'capital'], '#e8c77a', '#e9ebf0'], 'circle-stroke-width': 1.5, 'circle-stroke-color': '#0a1222' } });
    map.addLayer({ id: 'wd-city-names', type: 'symbol', source: 'wd-cities', minzoom: 4, layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-offset': [0, 1], 'text-anchor': 'top' }, paint: { 'text-color': '#e9ebf0', 'text-halo-color': '#0a1222', 'text-halo-width': 1.2 } });
    map.on('mousemove', SOURCE, (e) => hover(e.features?.[0]?.properties?.id as string | undefined));
    map.on('mouseleave', SOURCE, () => hover(undefined));
    if (OFFLINE_MAP) addCountryLabels(map, countries);
    drawCities();
    paint();
  };
  // Capital and major-city markers for the selected country, from whatever city records are loaded.
  let selected: string | undefined;
  const cityPoints = () => {
    const entity = selected ? repository.getById(selected) : undefined;
    const countryId = entity?.type === 'city' || entity?.type === 'division' ? entity.countryId : entity?.id;
    return { type: 'FeatureCollection' as const, features: (countryId ? repository.view('city').byParent(countryId) : []).slice(0, 60)
      .flatMap((c) => c.geometry ? [{ type: 'Feature' as const, properties: { name: displayName(c), capital: c.metadata?.capital === true }, geometry: c.geometry }] : []) };
  };
  const drawCities = () => { if (alive) (map.getSource('wd-cities') as GeoJSONSource | undefined)?.setData(cityPoints() as unknown as Parameters<GeoJSONSource['setData']>[0]); };

  let hovered: string | undefined;
  const hover = (id: string | undefined) => {
    if (id === hovered || !map.getSource(SOURCE)) return;
    if (hovered) map.setFeatureState({ source: SOURCE, id: hovered }, { hover: false });
    hovered = id;
    if (id) map.setFeatureState({ source: SOURCE, id }, { hover: true });
    map.getCanvas().style.cursor = id ? 'pointer' : '';
  };

  map.once('load', () => void add().catch((error) => { if (alive) onDataError?.(error); }));

  // The simulation publishes on each tick, so a paused game leaves the map unchanged.
  const offEconomy = economy.subscribe(paint);
  const offPolitics = politics.subscribe(paint);
  const offTerritory = territory.subscribe(paint);
  const offMilitary = military.subscribe(() => { moveUnits(); paint(); });
  const offTrade = trade.subscribe(() => { drawTrade(); paint(); });
  const offDiplomacy = diplomacy.subscribe(() => { paint(); drawDiplomacyLinks(); });
  const offOwners = territory.subscribe(drawTrade);
  return {
    setMode(next: MapMode) { mode = next; paint(); },
    /** Filters the bilateral diplomatic network without rebuilding map geometry. */
    setDiplomacyLinkMode(next: DiplomacyLinkMode) { diplomacyLinkMode = next; if (map.getLayer('wd-diplomacy-links')) map.setFilter('wd-diplomacy-links', diplomacyFilter() as never); },
    /** Loads the selected country's cities and draws them. */
    setSelected(id: string | undefined) {
      selected = id;
      const entity = id ? repository.getById(id) : undefined;
      drawCities();
      if (entity?.type === 'country' && entity.iso2) void loadCities(repository, entity.iso2).then(drawCities, (error) => { if (alive) onDataError?.(error); });
    },
    dispose() { alive = false; offEconomy(); offPolitics(); offTerritory(); offMilitary(); offTrade(); offDiplomacy(); offOwners(); },
  };
}
