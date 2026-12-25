import { CountryFlag } from '../../components/common/CountryFlag';
import { useLang } from '../../i18n';
import { Icon } from '../../components/common/Icon';
import { useEffect, useState } from 'react';
import type { GeoRepository } from '../../geography';
import { loadCities, loadCountries, loadDivisions, searchCountries } from '../../geography/countryData';
import { displayName } from '../MapDataAdapter';
import { CountryStats } from '../../ui/CountryStats';

interface Props { repository: GeoRepository; selectedId?: string; playerId?: string | null; onSelect(id: string): void; onChoose(id: string): void; onLoaded(): void }

export function CountryPanel({ repository, selectedId, playerId, onSelect, onChoose, onLoaded }: Props) {
  const [query, setQuery] = useState('');
  const { tr } = useLang();
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [, setVersion] = useState(0);
  const selected = selectedId ? repository.getById(selectedId) : undefined;
  const country = selected?.type === 'division' || selected?.type === 'city' ? repository.getById(selected.countryId) : selected;
  const iso2 = country?.type === 'country' ? country.iso2 : undefined;

  useEffect(() => {
    loadCountries(repository).then(() => { setState('ready'); onLoaded(); }, () => setState('error'));
  }, [repository, onLoaded]);
  useEffect(() => {
    if (!iso2) return;
    Promise.all([loadDivisions(repository, iso2), loadCities(repository, iso2)])
      .then(() => { setVersion((v) => v + 1); onLoaded(); }, () => setState('error'));
  }, [repository, iso2, onLoaded]);

  const results = query ? searchCountries(repository, query) : [];
  const divisions = country ? repository.view('division').byParent(country.id).filter((d) => d.countryId === country.id) : [];

  const cities = country ? repository.view('city').byParent(country.id) : [];
  const info = (key: string) => country?.metadata?.[key] ?? tr('غير متوفر');
  const capital = country?.metadata?.capital ?? cities.find((c) => c.metadata?.capital === true)?.names.und ?? tr('غير متوفر');
  const nameOf = (id: string) => { const c = repository.getById(id); return c ? displayName(c) : id; };

  return (
    <div className="countries">
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr('ابحث عن دولة أو رمز ISO')} aria-label={tr('ابحث عن دولة أو رمز ISO')} />
      {state === 'loading' && <p>{tr('جارٍ تحميل الدول…')}</p>}
      {state === 'error' && <p>{tr('تعذّر تحميل البيانات')}</p>}
      {results.map((c) => (
        <button key={c.id} onClick={() => { setQuery(''); onSelect(c.id); }}><CountryFlag code={'iso2' in c ? c.iso2 : undefined} name={displayName(c)} /> {displayName(c)}</button>
      ))}
      {query && state === 'ready' && !results.length && <p>{tr('لا نتائج')}</p>}
      {country?.type === 'country' && (
        <div>
          <h2><CountryFlag code={iso2} name={displayName(country)} /> {displayName(country)}</h2>
          {country.id === playerId ? <p className="badge">{tr('هذه دولتك')}</p> : <button className="primary" onClick={() => onChoose(country.id)}>{tr('اختيار هذه الدولة للعب')}</button>}
          <p>{tr('العاصمة')}: {capital}</p>
          <CountryStats id={country.id} playerId={playerId} nameOf={nameOf} />
          <details><summary>{tr('معلومات الدولة')}</summary>
          <p>{tr('الاسم الرسمي')}: {country.names.official ?? tr('غير متوفر')}</p>
          <p>ISO: {country.iso2} · {country.iso3} · {country.metadata?.isoNumeric}</p>
          <p>{tr('التصنيف')}: {country.metadata?.neType ?? tr('غير محدد في المصدر')}</p>
          <p>{tr('القارة')}: {info('continent')}</p>
          <p>{tr('المساحة (كم²)')}: {info('areaKm2')}</p>
          <p>{tr('السكان')}: {info('population')} ({tr('سنة')} {info('populationYear')})</p>
          <p>{tr('العملة')}: {info('currency')} · {tr('اللغات')}: {info('languages')}</p>
          {!country.geometry && <p>{tr('لا توجد حدود هندسية لهذه الدولة')}</p>}
          <p>{tr('المصدر')}: {country.provenance?.source} {country.provenance?.sourceVersion}</p>
          </details>
          <details>
            <summary>{tr('المدن الكبرى')} ({cities.length})</summary>
            {cities.slice(0, 50).map((c) => (
              <button key={c.id} onClick={() => onSelect(c.id)}>
                {displayName(c)}{c.metadata?.capital ? <> <Icon name="star" label="عاصمة" /></> : ''}{c.id === selectedId ? <> <Icon name="check" label="محدد" /></> : ''} · {c.metadata?.population}
              </button>
            ))}
          </details>
          <p>{tr('المدن والعواصم: GeoNames (CC BY 4.0)')}</p>
          <details>
            <summary>{tr('التقسيمات الإدارية')} ({divisions.length})</summary>
            {divisions.map((d) => (
              <button key={d.id} onClick={() => onSelect(d.id)}>
                {displayName(d)}{d.id === selectedId ? <> <Icon name="check" label="محدد" /></> : ''} ({repository.view('division').byParent(d.id).length})
              </button>
            ))}
          </details>
        </div>
      )}
    </div>
  );
}
