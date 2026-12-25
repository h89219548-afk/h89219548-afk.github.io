import { number, useLang } from '../../i18n';
import { CountryFlag } from '../common/CountryFlag';
import { useSyncExternalStore } from 'react';
import { economy, population, type CountryState } from '../../systems/economy/EconomySystem';

const n = (v: number) => number(v);

export function InfrastructureScreen({ countryId }: { countryId: string }) {
  useSyncExternalStore(economy.subscribe, economy.getVersion, economy.getVersion);
  const { tr } = useLang();
  const s = economy.get(countryId);
  if (!s) return <section className="card"><p>{tr('ابدأ الاقتصاد أولاً.')}</p></section>;
  return (
    <section className="card">
      <h2>{tr('البنية التحتية والطاقة')}</h2>
      <dl className="politics-stats">
        <div><dt>{tr('الإنفاق من الناتج')}</dt><dd>{(s.params.spend.infrastructure * 100).toFixed(1)}%</dd></div>
        <div><dt>{tr('إنتاج الطاقة')}</dt><dd>{n(s.energy.generated)}</dd></div>
        <div><dt>{tr('الطلب')}</dt><dd>{n(s.energy.demand)}</dd></div>
        <div><dt>{tr('العجز')}</dt><dd>{n(s.energy.shortage)}</dd></div>
      </dl>
      <button onClick={() => economy.applyPolicyEffects(countryId, { infrastructureSpend: 0.005 })}>{tr('زد الإنفاق')}</button>
      <button onClick={() => economy.applyPolicyEffects(countryId, { infrastructureSpend: -0.005 })}>{tr('قلّل الإنفاق')}</button>
    </section>
  );
}

export function WorldScreen({ countryId, countries }: { countryId: string; countries: { id: string; name: string; code?: string }[] }) {
  const { tr } = useLang();
  useSyncExternalStore(economy.subscribe, economy.getVersion, economy.getVersion);
  const top = (title: string, value: (s: CountryState) => number) => (
    <section className="card"><h2>{title}</h2>
      {[...economy.entries()].sort((a, b) => value(b[1]) - value(a[1])).slice(0, 10).map(([id, s], i) =>
        <p key={id} style={id === countryId ? { color: 'var(--brass)' } : undefined}>{i + 1}. <CountryFlag code={countries.find((c) => c.id === id)?.code} name={countries.find((c) => c.id === id)?.name ?? id} /> {countries.find((c) => c.id === id)?.name ?? id} · {n(value(s))}</p>)}
    </section>
  );
  if (!economy.count) return <section className="card"><p>{tr('ابدأ الاقتصاد أولاً.')}</p></section>;
  return <>{top(tr('أكبر الاقتصادات'), (s) => s.gdp.nominal)}{top(tr('أكثر الدول سكاناً'), population)}</>;
}
