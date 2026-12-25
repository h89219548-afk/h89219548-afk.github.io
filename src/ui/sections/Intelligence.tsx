import { useState } from 'react';
import { CountrySelect } from '../../components/common/CountrySelect';
import { CountryFlag } from '../../components/common/CountryFlag';
import { number, useLang } from '../../i18n';
import { economy } from '../../systems/economy/EconomySystem';
import { intelligence, MISSION_COST, MISSION_DAYS } from '../../systems/intelligence/IntelligenceSystem';
import { useSystems } from '../store';
import type { CountryRef } from '../countries';

export function Intelligence({ countryId, countries }: { countryId: string; countries: CountryRef[] }) {
  useSystems('intelligence', 'economy');
  const { tr } = useLang();
  const [target, setTarget] = useState('');
  const s = economy.get(countryId);
  const find = (id: string) => countries.find((c) => c.id === id);
  return (
    <section className="card">
      <h2>{tr('الاستخبارات')}</h2>
      <p><small>{tr('البعثة تستغرق مدة وتعيد لقطة مؤرخة لحالة الدولة داخل المحاكاة.')} {MISSION_DAYS} {tr('يوماً')}{s && ` · ${tr('التكلفة')} ${number(s.gdp.nominal * MISSION_COST)}`}</small></p>
      <CountrySelect value={target} placeholder={tr('اختر دولة')} onChange={setTarget} options={countries.filter((c) => c.id !== countryId)} />
      <button disabled={!s || !target} onClick={() => intelligence.launch(countryId, target)}>{tr('أرسل بعثة')}</button>
      {intelligence.pending(countryId).map((m) => <p className="row-card" key={m.target}>{find(m.target)?.name} · {tr('الأيام المتبقية')}: {m.daysLeft}</p>)}
      {intelligence.reports(countryId).slice().reverse().map((r) => <div className="row-card" key={r.seq}>
        <b><CountryFlag code={find(r.target)?.code} name={find(r.target)?.name ?? r.target} /> {find(r.target)?.name}</b> <bdi>{r.date}</bdi>
        <small>{tr('الوحدات البرية')} {r.army} · {tr('القوات الجوية')} {r.air} · {tr('القوات البحرية')} {r.navy} · {tr('اتفاقيات تجارية')} {r.deals}
          {r.debt !== undefined && ` · ${tr('الخزينة')} ${number(r.treasury ?? 0)} · ${tr('الدين العام')} ${number(r.debt)}`}</small>
      </div>)}
    </section>
  );
}
