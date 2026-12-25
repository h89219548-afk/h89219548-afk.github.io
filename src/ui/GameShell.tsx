import { useCallback, useEffect, useReducer, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { CountryFlag } from '../components/common/CountryFlag';
import { Icon } from '../components/common/Icon';
import { ConfirmDialog } from '../components/country/ConfirmDialog';
import { CountryHome } from '../components/country/CountryHome';
import { InfrastructureScreen, WorldScreen } from '../components/country/Screens';
import { TradePanel } from '../components/country/TradePanel';
import { flagOf } from '../components/country/flag';
import { SavePanel } from '../components/game/SavePanel';
import { StatStrip } from '../components/game/StatStrip';
import { TimePanel } from '../components/game/TimePanel';
import { gameConfig } from '../core/config/gameConfig';
import { activeCountryIdFromSerialized, type ActiveCountryManager, type CountrySelectionManager } from '../core/player/CountryControl';
import type { SaveManager } from '../core/save/SaveManager';
import type { Engine } from '../core/engine/Engine';
import type { GameState } from '../core/state/gameState';
import type { GeoRepository } from '../geography';
import { loadCountries, loadDivisions } from '../geography/countryData';
import { useLang } from '../i18n';
import { CountryPanel } from '../map/components/CountryPanel';
import { displayName } from '../map/MapDataAdapter';
import { chronicle } from '../systems/chronicle/ChronicleSystem';
import { economy } from '../systems/economy/EconomySystem';
import { military } from '../systems/military/MilitarySystem';
import { diplomacy } from '../systems/diplomacy/DiplomacySystem';
import { trade } from '../systems/trade/TradeSystem';
import { development } from '../systems/development/DevelopmentSystem';
import { startFromData } from '../systems/economy/loadData';
import { politics } from '../systems/politics/PoliticalSystem';
import { territory } from '../systems/territory/TerritorySystem';
import { countryList } from './countries';
import { EventList, useEntryTitle } from './Events';
import { dragSheet, panels, tapSheet, type SheetState } from './layout';
import { Diplomacy, ForeignRelations } from './sections/Diplomacy';
import { BudgetShares, Economy, EconomyCharts, Population, Resources } from './sections/Economy';
import { Government } from './sections/Government';
import { Intelligence } from './sections/Intelligence';
import { Military } from './sections/Military';
import { Projects } from './sections/Projects';
import { SECTIONS, type SectionId } from './sections/list';
import { useSystems } from './store';
import { MOBILE, useMedia } from './useMedia';


interface Props {
  geography: GeoRepository; engine: Engine; active: ActiveCountryManager; selection: CountrySelectionManager; saves: SaveManager;
  clock: GameState['clock']; player: GameState['player'];
}
type Sheet = 'menu' | 'section' | 'country' | 'events';

export function GameShell({ geography, engine, active, selection, saves, clock, player }: Props) {
  const { tr, lang, next, toggle } = useLang();
  useSystems('chronicle');
  const mobile = useMedia(MOBILE);
  const [selectedId, setSelectedId] = useState<string>();
  const onCountriesLoaded = useCallback(() => {}, []);
  const [layout, dispatch] = useReducer(
    (s: Parameters<typeof panels>[0], a: Parameters<typeof panels>[1]) => panels(s, a, typeof window === 'undefined' ? 1920 : window.innerWidth),
    { nav: typeof window === 'undefined' || window.innerWidth >= 1280, info: false, events: false, section: null },
  );
  const [sheet, setSheet] = useState<Sheet>('country');
  const [snap, setSnap] = useState<SheetState>('collapsed');
  const [eventsHeight, setEventsHeight] = useState(240);
  const [pendingId, setPendingId] = useState<string>();
  const [notice, setNotice] = useState('');
  const [mapLoads, setMapLoads] = useState(0);
  const strategicMapFrame = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    const onReady = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.source === strategicMapFrame.current?.contentWindow && event.data?.type === 'WD_MAP_LOADED') setMapLoads((n) => n + 1);
    };
    window.addEventListener('message', onReady);
    return () => window.removeEventListener('message', onReady);
  }, []);
  useEffect(() => {
    if (!mapLoads || loaded !== 'ready') return;
    const frame = strategicMapFrame.current;
    let lastMapSyncAt = 0;
    const sendSnapshot = () => frame?.contentWindow?.postMessage({ type: 'WD_GAME_SYNC', version: 1, sentAt: Date.now(),
      countries: [...geography.view('country').all(), ...geography.view('territory').all()].map((c) => ({ id: c.id, name: displayName(c), owner: territory.ownerOf(c.id), iso2: c.iso2 })),
      selectedCountryId: player.activeCountryId, date: engine.state.getState().clock.date,
      economy: Object.fromEntries([...geography.view('country').all(), ...geography.view('territory').all()].map(c => [c.id, economy.get(c.id)]).filter(([, v]) => !!v)),
      military: military.saveState(), diplomacy: diplomacy.saveState(), trade: trade.saveState(),
      infrastructure: development.saveState(), development: development.saveState(), political: politics.saveState?.() ?? null,
      strategic: { date: engine.state.getState().clock.date, playerId: player.activeCountryId,
        owners: territory.saveState().owners, units: military.all(), forces: Object.fromEntries(military.owners().map(id => [id, military.forces(id)])),
        relations: Object.fromEntries([...geography.view('country').all()].map(a => [a.id, Object.fromEntries([...geography.view('country').all()].filter(b=>b.id!==a.id).map(b=>[b.id,diplomacy.get(a.id,b.id)]))])),
        tradeDeals: trade.all(), projects: development.saveState(),
        infrastructureLevels: Object.fromEntries([...geography.view('country').all(), ...geography.view('territory').all()].map(c => [c.id, Object.fromEntries(['roads','rail','ports','airports','power','industrial','urban'].map(k => [k,development.level(c.id,k)]))])) },
    }, window.location.origin);
    const onMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.source === frame?.contentWindow && event.data?.type === 'WD_MAP_SELECT') {
        const id = `country:${String(event.data.code)}`;
        if (geography.getById(id)) setSelectedId(id);
        return;
      }
      if (event.origin !== window.location.origin || event.source !== frame?.contentWindow || event.data?.type !== 'WD_MAP_SYNC' || event.data?.version !== 1 || !Number.isFinite(event.data.sentAt) || event.data.sentAt <= lastMapSyncAt || !event.data.owners || typeof event.data.owners !== 'object') return;
      lastMapSyncAt = event.data.sentAt;
      const entities = [...geography.view('country').all(), ...geography.view('territory').all(), ...geography.view('division').all()];
      const known = new Set(entities.map(x => x.id));
      // The map names countries by their 3-letter code.
      const byIso = new Map(entities.map(x => [x.id.split(':')[1]!, x.id]));
      const owners: Record<string, string> = { ...territory.saveState().owners };
      for (const [id, owner] of Object.entries(event.data.owners)) if (known.has(id) && typeof owner === 'string' && known.has(owner) && id !== owner) owners[id] = owner;
      if (event.data.countryOwners && typeof event.data.countryOwners === 'object') for (const [iso, ownerIso] of Object.entries(event.data.countryOwners)) { const id = byIso.get(iso), owner = typeof ownerIso === 'string' ? byIso.get(ownerIso) : undefined; if (id && owner && id !== owner) owners[id] = owner; }
      const current = territory.saveState().owners;
      if (Object.keys(owners).length === Object.keys(current).length && Object.entries(owners).every(([id, owner]) => current[id] === owner)) return;
      try {
        territory.loadState({ version: 1, owners, log: territory.events() });
        // The game simulation is authoritative for economy, military, diplomacy,
        // trade and development. The map may cache these snapshots for display,
        // but importing a whole stale snapshot here can roll back newer game state.
        // Only the validated ownership changes above are accepted from map messages.
        const accepted: string[] = ['الملكية السياسية'];
        chronicle.add({ category: 'decision', title: accepted.length ? `مزامنة ثنائية الاتجاه: ${accepted.join('، ')}` : 'تمت مزامنة ملكية الأراضي من الخريطة الاستراتيجية' });
        setNotice(accepted.length ? `تم استيراد تحديثات الخريطة: ${accepted.join('، ')}` : 'تمت مزامنة الملكية؛ بيانات الاقتصاد والجيش والدبلوماسية تبقى تحت تحكم المحاكاة');
      } catch { setNotice('تعذرت مزامنة بيانات الخريطة'); }
    };
    window.addEventListener('message', onMessage);
    const timer = window.setTimeout(sendSnapshot, 350);
    return () => { window.clearTimeout(timer); window.removeEventListener('message', onMessage); };
  }, [mapLoads, loaded, geography, player.activeCountryId, engine]);
  const [, bump] = useState(0);

  const playerId = player.activeCountryId;
  const section = layout.section as SectionId | null;
  const nameOf = (id: string) => { const c = geography.getById(id); return c ? displayName(c) : id; };
  const title = useEntryTitle(nameOf);
  const home = playerId ? geography.getById(playerId) : undefined;

  const initPolitics = useCallback(() => politics.initializeCountries(
    [...geography.view('country').all(), ...geography.view('territory').all()].map((c) => ({ id: c.id, name: displayName(c) })),
    engine.state.getState().clock.day, engine.state.getState().clock.date), [engine, geography]);
  const load = useCallback(() => loadCountries(geography).then(() => {
    initPolitics();
    diplomacy.initializeCountries(geography.view('country').all().map(c => c.id), engine.state.getState().clock.date);
    setLoaded('ready');
  }, () => setLoaded('error')), [geography, initPolitics, engine]);
  useEffect(() => { diplomacy.setPlayerCountry(playerId); }, [playerId]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { chronicle.setTime(clock.day, clock.date); }, [clock.day, clock.date]);

  useEffect(() => {
    selection.inspect(selectedId);
    if (!selectedId) return;
    dispatch({ type: 'select' });
    // Before a country is chosen, a tap on the map opens its card with the choose button.
    if (!player.activeCountryId) {
      setSheet('country');
      setSnap((s) => (s === 'collapsed' ? 'half' : s));
    }
  }, [selectedId, selection, player.activeCountryId]);

  const showOnMap = useCallback((id: string) => {
    const entity = geography.getById(id);
    if (!entity) return;
    const countryId = entity.type === 'city' || entity.type === 'division' ? entity.countryId : entity.id;
    strategicMapFrame.current?.contentWindow?.postMessage({ type: 'WD_GAME_FOCUS', version: 1, code: countryId.split(':')[1] }, window.location.origin);
  }, [geography]);
  // A newly loaded map (or a loaded save) centres on the player's country.
  useEffect(() => { if (playerId && mapLoads) showOnMap(playerId); }, [playerId, mapLoads, showOnMap]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { dispatch({ type: 'closeSection' }); setSnap('collapsed'); setPendingId(undefined); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The player's regions come from their division records.
  const iso2 = home?.type === 'country' ? home.iso2 : undefined;
  useEffect(() => {
    if (iso2) void loadDivisions(geography, iso2).then(() => bump((v) => v + 1), (error) => {
      setNotice(`تعذّر تحميل التقسيمات الإدارية: ${error instanceof Error ? error.message : String(error)}`);
    });
  }, [geography, iso2]);

  const open = (id: SectionId) => { dispatch({ type: 'open', section: id }); setSheet('section'); setSnap((s) => (s === 'collapsed' ? 'half' : s)); };
  const pick = (id: string) => { setSelectedId(id); showOnMap(id); };
  const focus = (id: string) => { pick(id); if (mobile) setSnap('collapsed'); };
  const choose = (id: string) => {
    try { selection.select(id); setPendingId(selection.id ?? undefined); } catch { setNotice('تعذّر اختيار هذه الدولة'); }
  };
  const confirm = () => {
    try {
      active.take(pendingId!);
      setNotice('');
      if (!economy.count) void startFromData().catch(() => setNotice('تعذر تحميل بيانات الاقتصاد'));
      chronicle.add({ category: 'decision', title: 'توليت قيادة {a}', a: pendingId! });
    } catch { setNotice('تعذّر تغيير الدولة'); }
    setPendingId(undefined);
  };

  const loadSave = async (id: string) => {
    await loadCountries(geography);
    initPolitics();
    const { data, recovered } = await saves.load(id);
    initPolitics();
    selection.inspect(data.selectedCountryId ?? undefined);
    if (data.selectedCountryId) pick(data.selectedCountryId);
    return recovered ? 'الملف تالف؛ تم استرجاع النسخة الاحتياطية' : 'تم التحميل';
  };
  const savedName = (saved: string) => { const id = activeCountryIdFromSerialized(saved); return id ? nameOf(id) : tr('لم تُحدد دولة'); };

  const content = (): ReactNode => {
    if (!section) return null;
    if (section === 'settings') return <>
      <section className="card"><h2>{tr('اللغة')}</h2><button onClick={toggle} lang={next === 'EN' ? 'en' : 'ar'}>{next === 'EN' ? 'English' : 'العربية'}</button></section>
      <TimePanel engine={engine} clock={clock} />
      <SavePanel saves={saves} nameOf={savedName} canSave={!!playerId} onLoad={loadSave} />
      <p><small>{gameConfig.title} {gameConfig.version}</small></p>
    </>;
    if (section === 'events') return <EventList nameOf={nameOf} />;
    if (!playerId) return <div className="empty"><p>{tr('اختر دولة من الخريطة أو البحث، ثم اضغط «اختيار هذه الدولة للعب».')}</p></div>;
    const countries = countryList(geography);
    const divisions = geography.view('division').byParent(playerId).filter((d) => d.countryId === playerId);
    const econ = { countryId: playerId, countries, divisions: divisions.filter((d) => d.type === 'division' && d.level === 1).map((d) => ({ id: d.id, name: displayName(d) })) };
    switch (section) {
      case 'overview': return <CountryHome key={playerId} repository={geography} countryId={playerId} playerName={player.name} onRename={(n) => active.setName(n)} onMap={(id) => id && focus(id)} />;
      case 'government': return <Government countryId={playerId} regions={divisions.map((d) => ({ id: d.id, name: displayName(d) }))} />;
      case 'economy': return <Economy {...econ} />;
      case 'population': return <Population {...econ} />;
      case 'resources': return <Resources {...econ} />;
      case 'military': return <Military countryId={playerId} countries={countries} date={clock.date} />;
      case 'diplomacy': return <Diplomacy countryId={playerId} countries={countries} date={clock.date} />;
      case 'intelligence': return <Intelligence countryId={playerId} countries={countries} />;
      case 'infrastructure': return <><Projects countryId={playerId} group="infrastructure" /><InfrastructureScreen countryId={playerId} /></>;
      case 'technology': return <Projects countryId={playerId} group="technology" />;
      case 'trade': return <><TradePanel countryId={playerId} countries={countries} /><EconomyCharts countryId={playerId} /></>;
      case 'relations': return <ForeignRelations countryId={playerId} countries={countries} onFocus={focus} />;
      case 'statistics': return <><BudgetShares countryId={playerId} /><EconomyCharts countryId={playerId} /><WorldScreen countryId={playerId} countries={countries} /></>;
    }
  };

  const nav = <nav className="shell__nav" aria-label={tr('القائمة')}>
    {!mobile && <button className="shell__navToggle" onClick={() => dispatch({ type: 'toggleNav' })} aria-expanded={layout.nav} aria-label={tr(layout.nav ? 'طي القائمة' : 'توسيع القائمة')}><Icon name="menu" /><span>{tr('القائمة')}</span></button>}
    {SECTIONS.map(([id, label, icon]) => <button key={id} data-section={id} aria-current={section === id || undefined} title={tr(label)} aria-label={tr(label)}
      onClick={() => (section === id && !mobile ? dispatch({ type: 'closeSection' }) : open(id))}><Icon name={icon} /><span>{tr(label)}</span></button>)}
  </nav>;

  const workspace = section && <div className="shell__section" key="section">
    <header><h1>{tr(SECTIONS.find(([id]) => id === section)![1])}</h1>{!mobile && <button onClick={() => dispatch({ type: 'closeSection' })}>{tr('إغلاق')}</button>}</header>
    <div className="country">{content()}</div>
  </div>;

  const country = <CountryPanel repository={geography} selectedId={selectedId ?? playerId ?? undefined} playerId={playerId} onSelect={pick} onLoaded={onCountriesLoaded} onChoose={choose} />;
  const unread = chronicle.unread;
  const latest = chronicle.all()[0];
  const pending = pendingId ? geography.getById(pendingId) : undefined;

  const tab = (id: Sheet | 'map', label: string, icon: Parameters<typeof Icon>[0]['name'], badge?: number) => (
    <button aria-current={(id === 'map' ? snap === 'collapsed' : sheet === id && snap !== 'collapsed') || undefined}
      onClick={() => { if (id === 'map') setSnap('collapsed'); else { setSheet(id); setSnap((s) => (s === 'collapsed' ? 'half' : sheet === id ? 'collapsed' : s)); } }}>
      <Icon name={icon} /><span>{tr(label)}</span>{!!badge && <b className="count">{badge}</b>}
    </button>
  );

  return (
    <div className={`shell ${mobile ? 'shell--mobile' : `${layout.nav ? 'shell--nav' : ''} ${layout.info ? 'shell--info' : ''} ${section ? 'shell--section' : ''}`}`}>
      <header className="shell__top">
        <strong>{home ? <><CountryFlag code={flagOf(home)} name={displayName(home)} /> {displayName(home)}</> : <bdi>{gameConfig.title}</bdi>}</strong>
        <time dir="ltr">{clock.date}</time>
        <button onClick={() => engine.toggle()} aria-label={tr(clock.paused ? 'استئناف' : 'إيقاف مؤقت')}><Icon name={clock.paused ? 'play' : 'pause'} /></button>
        {!mobile && playerId && <StatStrip countryId={playerId} speeds={engine.config.clock.speeds} speed={clock.speed} onSpeed={(s) => engine.setSpeed(s)} />}
        {mobile && <select aria-label={tr('سرعة اللعبة')} value={clock.speed} onChange={(e) => engine.setSpeed(Number(e.target.value))}>{engine.config.clock.speeds.map((s) => <option key={s} value={s}>×{s}</option>)}</select>}
        <button onClick={toggle} aria-label={next === 'EN' ? 'English' : 'العربية'}>{next}</button>
        {!mobile && <button onClick={() => dispatch({ type: 'toggleInfo' })} aria-pressed={layout.info} aria-label={tr('لوحة الدولة')}><Icon name="info" /></button>}
      </header>

      {!mobile && nav}
      {!mobile && workspace}

      <main className="shell__stage" key="stage">
        <iframe key={lang} ref={strategicMapFrame} className="shell__map" title={tr('WORLD DOMINION MAP V17 — متزامنة مع المحاكاة')}
          src={`${import.meta.env.BASE_URL}strategic-map-v17/world-dominion-map.html`} />
        {loaded === 'error' && <p className="shell__alert" role="alert">{tr('تعذّر تحميل بيانات الدول')} <button onClick={() => { setLoaded('loading'); void load(); }}>{tr('إعادة المحاولة')}</button></p>}
        {notice && <p className="shell__alert" role="alert">{tr(notice)} <button onClick={() => setNotice('')}>{tr('إغلاق')}</button></p>}
      </main>

      {!mobile && layout.info && <aside className="shell__info" aria-label={tr('لوحة الدولة')}>{country}</aside>}

      {!mobile && <section className="shell__events" aria-label={tr('الأحداث')} style={layout.events ? { height: eventsHeight } : undefined}>
        {layout.events && <div className="resizer" role="separator" aria-orientation="horizontal" aria-label={tr('تغيير ارتفاع اللوحة')} tabIndex={0}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setEventsHeight(Math.max(140, Math.min(window.innerHeight * 0.6, window.innerHeight - e.clientY))); }}
          onKeyDown={(e) => { if (e.key === 'ArrowUp') setEventsHeight((h) => Math.min(window.innerHeight * 0.6, h + 30)); if (e.key === 'ArrowDown') setEventsHeight((h) => Math.max(140, h - 30)); }} />}
        <button className="shell__eventsBar" onClick={() => dispatch({ type: 'toggleEvents' })} aria-expanded={layout.events}>
          <Icon name="alert" /><strong>{tr('الأحداث')}</strong>{unread > 0 && <b className="count">{unread}</b>}
          <span>{latest ? `${latest.date} · ${title(latest)}` : tr('لا أحداث بعد.')}</span>
        </button>
        {layout.events && <EventList nameOf={nameOf} />}
      </section>}

      {mobile && <section className={`shell__sheet shell__sheet--${snap}`} data-state={snap} aria-label={tr('لوحة سفلية')}>
        <SheetHandle onDrag={(opening) => setSnap((s) => dragSheet(s, opening))} onTap={() => setSnap(tapSheet)} label={tr(snap === 'full' ? 'طي' : 'توسيع')} />
        <div className="shell__sheetBody">
          {sheet === 'menu' && nav}
          {sheet === 'section' && (workspace || nav)}
          {sheet === 'country' && country}
          {sheet === 'events' && <EventList nameOf={nameOf} />}
        </div>
      </section>}

      {mobile && <nav className="shell__bottom">
        {tab('map', 'الخريطة', 'globe')}{tab('menu', 'الأقسام', 'list')}{tab('section', 'الإدارة', 'bank')}{tab('country', 'الدولة', 'info')}{tab('events', 'الأحداث', 'alert', unread)}
      </nav>}


      {pending && <ConfirmDialog country={pending} onConfirm={confirm} onCancel={() => setPendingId(undefined)} />}
    </div>
  );
}

/** Follows the finger (or mouse) and reports how far the sheet was pulled towards open. */
function SheetHandle({ onDrag, onTap, label }: { onDrag(opening: number): void; onTap(): void; label: string }) {
  const start = useRef<{ x: number; y: number }>();
  const end = (e: PointerEvent<HTMLButtonElement>) => {
    const from = start.current;
    start.current = undefined;
    const sheet = e.currentTarget.parentElement!;
    sheet.style.translate = '';
    if (!from) return;
    const side = window.matchMedia('(max-height: 500px) and (orientation: landscape)').matches;
    const towards = document.documentElement.dir === 'rtl' ? 1 : -1;
    const opening = side ? (e.clientX - from.x) * towards : from.y - e.clientY;
    if (Math.abs(opening) < 8) onTap(); else onDrag(opening);
  };
  return <button className="shell__handle" aria-label={label}
    onPointerDown={(e) => { start.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
    onPointerMove={(e) => {
      if (!start.current || window.matchMedia('(orientation: landscape) and (max-height: 500px)').matches) return;
      e.currentTarget.parentElement!.style.translate = `0 ${Math.max(-60, e.clientY - start.current.y)}px`;
    }}
    onPointerUp={end} onPointerCancel={(e) => { start.current = undefined; e.currentTarget.parentElement!.style.translate = ''; }}
    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); } }} />;
}
