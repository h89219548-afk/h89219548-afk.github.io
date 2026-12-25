import { number, percent, useLang } from '../../i18n';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { economy, population, unemploymentRate } from '../../systems/economy/EconomySystem';
import { startFromData } from '../../systems/economy/loadData';
import { politics } from '../../systems/politics/PoliticalSystem';
import { decide, type Effects } from '../../ui/sections/decisions';
import { StatGrid } from '../common/ui';
import { Insights } from './Insights';
import type { GeoRepository } from '../../geography';
import { loadCities, loadDivisions } from '../../geography/countryData';
import { displayName } from '../../map/MapDataAdapter';
import { CountryPreview } from './CountryPreview';
import { listDivisions } from './listDivisions';

interface Props {
  repository: GeoRepository; countryId: string; playerName: string; onRename(name: string): void;
  onMap(id?: string): void;
}

/** The overview of the country the player controls. */
export function CountryHome({ repository, countryId, playerName, onRename, onMap }: Props) {
  const { tr } = useLang();
  const [query, setQuery] = useState('');
  const [parentId, setParentId] = useState(countryId);
  const [status, setStatus] = useState('جارٍ التحميل…');
  const country = repository.getById(countryId);
  useSyncExternalStore(economy.subscribe, economy.getVersion, economy.getVersion);
  useSyncExternalStore(politics.subscribe, politics.getVersion, politics.getVersion);
  const eco = economy.get(countryId);
  const approval = politics.get(countryId)?.government.approval;
  const stability = politics.get(countryId)?.stability.political;
  const [decided, setDecided] = useState('');
  const startEconomy = () => startFromData().catch(() => setDecided('تعذر تحميل بيانات الاقتصاد'));
  const run = (label: string, effects: Effects) => { if (decide(countryId, label, effects, 0.5)) setDecided(label); };
  const iso2 = country?.type === 'country' ? country.iso2 : undefined;

  useEffect(() => {
    setParentId(countryId);
    if (iso2) Promise.all([loadDivisions(repository, iso2), loadCities(repository, iso2)])
      .then(() => setStatus(''), () => setStatus('تعذّر تحميل التقسيمات أو المدن'));
  }, [repository, countryId, iso2]);

  if (country?.type !== 'country') return <p>{tr('سجل الدولة غير متوفر')}</p>;
  const meta = (key: string) => country.metadata?.[key] ?? tr('غير متوفر');
  const all = repository.view('division').byParent(countryId).filter((d) => d.countryId === countryId);
  const list = listDivisions(repository, countryId, parentId, query);
  const current = parentId === countryId ? undefined : repository.getById(parentId);
  const cities = repository.view('city').byParent(countryId);
  const rows: [string, string | number | boolean][] = [
    [tr('الاسم الرسمي'), country.names.official ?? tr('غير متوفر')], [tr('العاصمة'), meta('capital')], [tr('القارة'), meta('continent')],
    [tr('المساحة (كم²)'), meta('areaKm2')], ['ISO', `${country.iso2} · ${country.iso3}`], [tr('عدد التقسيمات'), all.length],
  ];

  return (
    <div className="overview">
      <button className="mapCard" onClick={() => onMap(countryId)}><CountryPreview geometry={country.geometry} /><span>{tr('إظهار على الخريطة')}</span></button>
      <StatGrid items={[
        [tr('رضا الشعب'), approval === undefined ? '—' : percent(approval / 100, 0)],
        [tr('البطالة'), eco ? percent(unemploymentRate(eco)) : '—'],
        [tr('الناتج المحلي'), eco ? number(eco.gdp.nominal) : '—'],
        [tr('السكان'), eco ? number(population(eco)) : '—'],
        [tr('الاستقرار'), stability === undefined ? '—' : percent(stability / 100, 0)],
        [tr('الدين'), eco ? number(eco.debt) : '—'],
      ]} />
      <div className="decision">
        <h2>{tr('قرار ينتظرك')}</h2>
        {!eco ? <><p>{tr('شغّل اقتصاد دولتك لتبدأ الحكم.')}</p><button onClick={() => void startEconomy()}>{tr('ابدأ الاقتصاد')}</button></> : <>
          <p>{tr('كيف تدير ميزانيتك؟')}</p>
          <div className="actions">
            <button onClick={() => run('خفض ضريبة الدخل', { incomeTax: -0.01 })}>{tr('اخفض الضرائب')}</button>
            <button onClick={() => run('دعم الصحة', { healthSpend: 0.005 })}>{tr('ادعم الصحة')}</button>
            <button onClick={() => run('الاستثمار في البنية', { infrastructureSpend: 0.005 })}>{tr('ابنِ الطرق')}</button>
          </div>
        </>}
        {decided && <p role="status">{tr('تم')}: {tr(decided)}</p>}
      </div>
      <Insights countryId={countryId} />
      <details><summary>{tr('معلومات الدولة')}</summary>
        {rows.map(([label, value]) => <p key={label}>{label}: {String(value)}</p>)}
        <label>{tr('اسم اللاعب')}: <input defaultValue={playerName} onBlur={(e) => onRename(e.target.value)} /></label>
      </details>
      <section>
        <h2>{current ? displayName(current) : tr('التقسيمات الإدارية')}</h2>
        {status && <p>{tr(status)}</p>}
        {current && <>
          <button onClick={() => setParentId(current.parentId ?? countryId)}>{tr('رجوع')}</button>
          <button onClick={() => onMap(current.id)}>{current.geometry ? tr('إظهار على الخريطة') : tr('لا توجد حدود هندسية')}</button>
        </>}
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr('ابحث في التقسيمات')} aria-label={tr('ابحث في التقسيمات')} />
        <div>{list.map((d) => <button key={d.id} onClick={() => { setQuery(''); setParentId(d.id); }}>{displayName(d)}</button>)}</div>
        {!status && !list.length && <p>{tr('لا توجد تقسيمات مسجلة هنا')}</p>}
      </section>
      <section>
        <h2>{tr('المدن الكبرى')}</h2>
        {cities.slice(0, 20).map((c) => <button key={c.id} onClick={() => onMap(c.id)}>{displayName(c)}</button>)}
        {!cities.length && <p>{tr('لا توجد بيانات مدن محمّلة')}</p>}
      </section>
    </div>
  );
}
