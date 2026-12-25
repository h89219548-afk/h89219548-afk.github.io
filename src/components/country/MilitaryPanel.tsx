import { CountrySelect, type CountryOption } from '../common/CountrySelect';
import { useLang } from '../../i18n';
import { useState, useSyncExternalStore } from 'react';
import { military, type Point } from '../../systems/military/MilitarySystem';
import { territory } from '../../systems/territory/TerritorySystem';
import { economy } from '../../systems/economy/EconomySystem';

export function MilitaryPanel({ countryId, countries, date }: { date: string; countryId: string; countries: (CountryOption & { center?: Point })[] }) {
  useSyncExternalStore(military.subscribe, military.getVersion, military.getVersion);
  const { tr } = useLang();
  const [target, setTarget] = useState('');
  useSyncExternalStore(territory.subscribe, territory.getVersion, territory.getVersion);
  const find = (id: string) => countries.find((c) => c.id === id);
  const home = find(countryId)?.center;
  const hasEconomy = !!economy.get(countryId);
  const recruit = () => {
    if (home && military.recruit(countryId, home)) economy.applyPolicyEffects(countryId, {}, 0.001);
  };
  return (
    <section className="card">
      <h2>{tr('الجيش البري')}</h2>
      {(() => { const own = military.all().filter((u) => u.owner === countryId), moving = own.filter((u) => u.to).length; return <dl className="politics-stats"><div><dt>{tr('الوحدات')}</dt><dd>{own.length} / 10</dd></div><div><dt>{tr('متمركزة')}</dt><dd>{own.length - moving}</dd></div><div><dt>{tr('في الطريق')}</dt><dd>{moving}</dd></div></dl>; })()}
      <p>{tr('التجنيد يكلّف 0.1% من الناتج. الحد الأقصى 10 وحدات. للاحتلال تحتاج وحدات في الدولة أكثر من دفاعها (ميليشيا + وحدات المدافع)، وتخسر بقدر الدفاع.')}</p>
      <button disabled={!hasEconomy || !home} onClick={recruit}>{tr('جنّد وحدة')}</button>
      {!hasEconomy && <p>{tr('ابدأ الاقتصاد أولاً.')}</p>}
      <CountrySelect value={target} placeholder={tr('وجهة التحرك')} onChange={setTarget} options={countries.filter((c) => c.center)} />
      {military.all().filter((u) => u.owner === countryId).map((u) => <p className="row-card" key={u.id}>
        {tr('وحدة')} {u.id}: {u.to ? `${tr('في الطريق إلى')} ${find(u.to)?.name ?? u.to} · ${tr('الأيام المتبقية')}: ${u.days - u.progress}` : `${tr('موقعها')} ${find(u.at)?.name ?? u.at}`}
        {!u.to && <button disabled={!target || target === u.at} onClick={() => { const c = find(target); if (c?.center) military.move(u.id, c.id, c.center); }}>{tr('حرّك')}</button>}
      </p>)}
      {[...new Set(military.all().filter((u) => u.owner === countryId && !u.to).map((u) => u.at))]
        .filter((id) => id !== countryId && territory.ownerOf(id) !== territory.ownerOf(countryId))
        .map((id) => {
          const holder = territory.ownerOf(id);
          const mine = military.all().filter((u) => u.owner === countryId && !u.to && u.at === id).length;
          const defence = 1 + military.all().filter((u) => u.owner === holder && !u.to && u.at === id).length;
          return <p className="row-card" key={id}>{find(id)?.name ?? id}: {tr('قواتك')} {mine} · {tr('الدفاع')} {defence}
            <button disabled={mine <= defence} onClick={() => { if (military.attack(countryId, id, holder)) territory.annex(id, countryId, date); }}>{tr('احتل')}</button></p>;
        })}
    </section>
  );
}
