import { CountryFlag } from '../common/CountryFlag';
import { CountrySelect, type CountryOption } from '../common/CountrySelect';
import { useLang } from '../../i18n';
import { useState, useSyncExternalStore } from 'react';
import { territory } from '../../systems/territory/TerritorySystem';

export function TerritoryPanel({ countryId, countries, date }: { date: string; countryId: string; countries: (CountryOption)[] }) {
  useSyncExternalStore(territory.subscribe, territory.getVersion, territory.getVersion);
  const { tr } = useLang();
  const [target, setTarget] = useState('');
  const nameOf = (id: string) => countries.find((c) => c.id === id)?.name ?? id;
  const owner = territory.ownerOf(countryId);
  const held = territory.heldBy(countryId);
  return (
    <section className="card diplomacy">
      <h2>{tr('الأراضي')}</h2>
      <p>{tr('أداة صندوق رملي: تنقل السيطرة مباشرة، دون حرب أو تأثير على الاقتصاد.')}</p>
      {owner !== countryId ? <p>{tr('دولتك تحت سيطرة')} {nameOf(owner)} <button onClick={() => territory.release(countryId, date)}>{tr('استعادة الاستقلال')}</button></p> : <>
        <CountrySelect value={target} placeholder={tr('اختر دولة')} onChange={setTarget} options={countries.filter((c) => c.id !== countryId && territory.ownerOf(c.id) !== countryId)} />
        <button onClick={() => { if (territory.annex(target, countryId, date)) setTarget(''); }}>{tr('ضم')}</button>
      </>}
      {held.map((id) => <p className="row-card" key={id}>{nameOf(id)} <button onClick={() => territory.release(id, date)}>{tr('منح الاستقلال')}</button></p>)}
      <h2>{tr('أحداث العالم')}</h2>
      {!territory.events().length && <p>{tr('لا أحداث بعد.')}</p>}
      {territory.events().slice(0, 10).map((e) => <p className="row-card" key={e.id}><span dir="ltr">{e.date}</span> <CountryFlag code={countries.find((c) => c.id === (e.type === 'annexed' ? e.by : e.target))?.code} name={nameOf(e.type === 'annexed' ? e.by : e.target)} /> {e.type === 'annexed' ? `${nameOf(e.by)} ${tr('ضمّت')} ${nameOf(e.target)}` : `${nameOf(e.target)} ${tr('استقلت عن')} ${nameOf(e.by)}`}</p>)}
    </section>
  );
}
