import { CountrySelect, type CountryOption } from '../common/CountrySelect';
import { number, useLang } from '../../i18n';
import { useState, useSyncExternalStore } from 'react';
import { trade } from '../../systems/trade/TradeSystem';
import { economy } from '../../systems/economy/EconomySystem';

export function TradePanel({ countryId, countries }: { countryId: string; countries: (CountryOption & { center?: [number, number] })[] }) {
  useSyncExternalStore(trade.subscribe, trade.getVersion, trade.getVersion);
  const { tr } = useLang();
  const [target, setTarget] = useState('');
  const find = (id: string) => countries.find((c) => c.id === id);
  const sign = () => {
    const from = find(countryId)?.center, to = find(target)?.center;
    if (from && to && trade.sign({ a: countryId, b: target, from, to })) setTarget('');
  };
  return (
    <section className="card diplomacy">
      <h2>{tr('التجارة')}</h2>
      {!economy.get(countryId) ? <p>{tr('ابدأ الاقتصاد أولاً.')}</p> : <>
        <p>{tr('كل 30 يوماً يسدد الطرفان من دينهما 0.1% من الناتج الأصغر (تجارة مبسطة).')}</p>
        <CountrySelect value={target} placeholder={tr('اختر شريكاً')} onChange={setTarget} options={countries.filter((c) => c.id !== countryId && c.center && economy.get(c.id))} />
        <button onClick={sign}>{tr('وقّع اتفاقية')}</button>
      </>}
      {trade.all().filter((d) => d.a === countryId).map((d) => <p className="row-card" key={d.b}>{find(d.b)?.name ?? d.b} · {trade.active(d) ? number(trade.gain(d)) : tr('متوقفة')}
        <button onClick={() => trade.cancel(d.a, d.b)}>{tr('إلغاء')}</button></p>)}
    </section>
  );
}
