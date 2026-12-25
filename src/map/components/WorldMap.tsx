import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useLang } from '../../i18n';
import { displayName } from '../MapDataAdapter';
import { Icon } from '../../components/common/Icon';
import { CountryFlag } from '../../components/common/CountryFlag';
import type { GeoRepository } from '../../geography';
import { createMapLibre, labelLanguage } from '../createMapLibre';
import type { MapController } from '../MapController';
import type { MapConfig } from '../MapConfiguration';
import { formatCoordinates } from '../utils/coordinateUtils';
import { attachStrategicLayer, MAP_MODES, NO_DATA, SCALE, type MapMode } from '../strategicLayer';
import type { DiplomacyLinkMode } from '../diplomacyMapLinks';
import { mapQualityProfile, resolveMapQuality, type MapQuality } from '../performance';
import styles from './WorldMap.module.css';

interface Props { controller: MapController; config: MapConfig; repository: GeoRepository; selectedId?: string; onFullscreen?(): void }

/** The map and its controls. Panels live outside; the map is told when its box changes. */
export default function WorldMap({ controller, config, repository, selectedId, onFullscreen }: Props) {
  const { tr, lang } = useLang();
  const [attempt, setAttempt] = useState(0);
  const [dataError, setDataError] = useState('');
  const container = useRef<HTMLDivElement>(null);
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const [mode, setMode] = useState<MapMode>('political');
  const [diplomacyLinkMode, setDiplomacyLinkMode] = useState<DiplomacyLinkMode>('all');
  const [options, setOptions] = useState(false);
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState('auto');
  const [quality, setQuality] = useState<MapQuality>(() => {
    try {
      const saved = localStorage.getItem('wd-map-quality');
      return saved === 'low' || saved === 'medium' || saved === 'high' || saved === 'automatic' ? saved : 'automatic';
    } catch { return 'automatic'; }
  });
  const mapRef = useRef<any>();
  const strategic = useRef<ReturnType<typeof attachStrategicLayer>>();
  const effectiveQuality = resolveMapQuality(quality, typeof navigator === 'undefined' ? {} : {
    deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    hardwareConcurrency: navigator.hardwareConcurrency,
  });

  useEffect(() => {
    controller.mount(() => {
      const map = createMapLibre(container.current!, config);
      mapRef.current = map;
      strategic.current = attachStrategicLayer(map as unknown as Parameters<typeof attachStrategicLayer>[0], repository, (error) => {
        setDataError(error instanceof Error ? error.message : String(error));
      });
      return map;
    });
    return () => { strategic.current?.dispose(); controller.destroy(); mapRef.current = undefined; };
  }, [controller, config, repository, attempt]);

  useEffect(() => strategic.current?.setMode(mode), [mode, attempt]);
  useEffect(() => strategic.current?.setDiplomacyLinkMode(diplomacyLinkMode), [diplomacyLinkMode, attempt]);
  useEffect(() => { strategic.current?.setSelected(selectedId); }, [selectedId, state.status, attempt]);
  useEffect(() => { if (state.status === 'ready') labelLanguage(mapRef.current, lang); }, [lang, state.status, attempt]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const profile = mapQualityProfile(effectiveQuality);
    if (map.getLayer('provinces')) map.setLayoutProperty('provinces', 'visibility', detail !== 'countries' && profile.showProvinceLines ? 'visible' : 'none');
    if (map.getLayer('province-names')) map.setLayoutProperty('province-names', 'visibility', detail !== 'countries' && profile.showProvinceLabels ? 'visible' : 'none');
    try { localStorage.setItem('wd-map-quality', quality); } catch { /* Storage may be disabled in private browsing. */ }
  }, [detail, effectiveQuality, quality, state.status, attempt]);
  // Panels change the container size, not the window size. resize() keeps the center and zoom.
  useEffect(() => {
    if (!container.current || typeof ResizeObserver === 'undefined') return;
    let frame = 0;
    const observer = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => mapRef.current?.resize?.()); });
    observer.observe(container.current);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [attempt]);

  const active = MAP_MODES.find((m) => m.id === mode)!;
  const tool = (icon: Parameters<typeof Icon>[0]['name'], label: string, onClick: () => void, pressed?: boolean) => (
    <button onClick={onClick} aria-label={tr(label)} title={tr(label)} aria-pressed={pressed}><Icon name={icon} /></button>
  );
  const results = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return needle ? repository.view('country').all()
      .filter((c) => displayName(c).toLocaleLowerCase().includes(needle)).slice(0, 6) : [];
  }, [query, repository]);

  return (
    <div className={styles.stage}>
      <div ref={container} className={styles.map} />
      <div className={styles.search}>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr('ابحث عن دولة')} aria-label={tr('ابحث عن دولة')} />
        {results.map((c) => <button key={c.id} onClick={() => { controller.focus(c.id); setQuery(''); }}><CountryFlag code={'iso2' in c ? c.iso2 : undefined} name={displayName(c)} /> {displayName(c)}</button>)}
      </div>
      <div className={styles.tools}>
        {tool('plus', 'تكبير', () => controller.zoomIn())}
        {tool('minus', 'تصغير', () => controller.zoomOut())}
        {tool('globe', 'عرض العالم', () => controller.worldView())}
        {selectedId && tool('target', 'تركيز على المحدد', () => controller.focus(selectedId))}
        {tool('north', 'إعادة ضبط الكاميرا', () => controller.resetCamera())}
        {onFullscreen && tool('full', 'ملء الشاشة', onFullscreen)}
        {tool('layers', 'الطبقات', () => setOptions(!options), options)}
      </div>
      {options && <div className={styles.options}>
        <label>{tr('وضع الخريطة')}<select value={mode} onChange={(e) => setMode(e.target.value as MapMode)}>
          {MAP_MODES.map((m) => <option key={m.id} value={m.id}>{tr(m.label)}</option>)}
        </select></label>
        <label>{tr('شبكة العلاقات الدبلوماسية')}<select value={diplomacyLinkMode} onChange={(e) => setDiplomacyLinkMode(e.target.value as DiplomacyLinkMode)}>
          <option value="all">{tr('كل الروابط')}</option>
          <option value="relations">{tr('العلاقات الثنائية')}</option>
          <option value="treaties">{tr('المعاهدات النشطة')}</option>
          <option value="alliances">{tr('التحالفات النشطة')}</option>
          <option value="sanctions">{tr('العقوبات')}</option>
          <option value="disputes">{tr('النزاعات المفتوحة')}</option>
          <option value="missions">{tr('البعثات الدبلوماسية')}</option>
          <option value="organizations">{tr('المنظمات الدولية')}</option>
          <option value="aid">{tr('المساعدات النشطة')}</option>
        </select></label>
        <label>{tr('جودة الأداء')}<select value={quality} onChange={(e) => setQuality(e.target.value as MapQuality)}>
          <option value="automatic">{tr('تلقائي')}</option>
          <option value="low">{tr('منخفضة')}</option>
          <option value="medium">{tr('متوسطة')}</option>
          <option value="high">{tr('مرتفعة')}</option>
        </select></label>
        <small>{tr('الجودة الفعلية:')} {tr(effectiveQuality === 'low' ? 'منخفضة' : effectiveQuality === 'high' ? 'مرتفعة' : 'متوسطة')}</small>
        <label>{tr('مستوى التفاصيل')}<select value={detail} onChange={(e) => setDetail(e.target.value)}>
          <option value="auto">{tr('الدول والأقاليم')}</option>
          <option value="countries">{tr('الدول فقط')}</option>
        </select></label>
        {controller.layers.list().map((layer) => <label className={styles.check} key={layer.id}>
          <input type="checkbox" checked={layer.visible} onChange={(e) => controller.setLayerVisible(layer.id, e.target.checked)} />{tr(layer.title)}
        </label>)}
        <small>{tr(active.legend)}</small>
        <small>{tr('الخطوط على الخريطة تمثل روابط دبلوماسية مسجلة في المحاكاة، وليست حدوداً جغرافية.')}</small>
        {active.value && <small className={styles.scale}>{tr('منخفض')} {SCALE.map((c) => <i key={c} style={{ background: c }} />)} {tr('مرتفع')} <i style={{ background: NO_DATA }} /> {tr('لا بيانات')}</small>}
        {config.isDevelopmentSource && <small>{tr('مصدر خرائط للتطوير (OpenFreeMap)')}</small>}
      </div>}
      <div className={styles.readout} role="status">
        {state.status === 'loading' && <span className={styles.loading}>{tr('جارٍ تحميل الخريطة…')}</span>}
        {state.status === 'error' && <span>{tr('تعذّر تحميل الخريطة:')} <bdi>{state.error}</bdi> <button onClick={() => { setDataError(''); strategic.current?.dispose(); controller.destroy(); setAttempt((n) => n + 1); }}>{tr('إعادة المحاولة')}</button></span>}
        {state.status === 'ready' && dataError && <span role="alert">{tr('تعذّر تحميل بيانات الخريطة:')} <bdi>{dataError}</bdi> <button onClick={() => { setDataError(''); setAttempt((n) => n + 1); }}>{tr('إعادة المحاولة')}</button></span>}
        {state.status === 'ready' && <span>{tr(state.zoomLevel)}{state.coordinates && <> · <bdi>{formatCoordinates(state.coordinates)}</bdi></>}{state.warning && <> · {tr('تعذّر تحميل جزء من الخريطة')}</>}</span>}
      </div>
    </div>
  );
}
