import { MilitaryPanel } from '../../components/country/MilitaryPanel';
import { StatGrid } from '../../components/common/ui';
import { number, percent, useLang } from '../../i18n';
import { chronicle } from '../../systems/chronicle/ChronicleSystem';
import { economy } from '../../systems/economy/EconomySystem';
import { BRANCH_LIMIT, COSTS, military, type Branch } from '../../systems/military/MilitarySystem';
import { development } from '../../systems/development/DevelopmentSystem';
import { politics } from '../../systems/politics/PoliticalSystem';
import { Chart } from '../Chart';
import { useSystems } from '../store';
import { militaryStrength, readiness } from '../stats';
import { decide } from './decisions';
import type { CountryRef } from '../countries';

const BRANCHES: [Branch, string, string][] = [['air', 'القوات الجوية', 'أضف سرباً'], ['navy', 'القوات البحرية', 'أضف أسطولاً']];

export function Military({ countryId, countries, date }: { countryId: string; countries: CountryRef[]; date: string }) {
  useSystems('military', 'economy', 'development');
  const { tr } = useLang();
  const s = economy.get(countryId);
  const forces = military.forces(countryId);
  const army = military.all().filter((u) => u.owner === countryId).length;
  const upkeep = s ? s.gdp.nominal * COSTS.upkeep * (army + forces.air + forces.navy) : 0;
  const build = (branch: Branch) => {
    if (!s || !military.build(countryId, branch)) return;
    economy.charge(countryId, COSTS[branch]);
    politics.act(countryId, (x) => { x.government.approval = Math.max(0, x.government.approval - 0.3); return true; });
    chronicle.add({ category: 'decision', title: 'قرار حكومي: {x}', x: branch === 'air' ? 'أضف سرباً' : 'أضف أسطولاً', a: countryId });
  };
  const h = s?.history ?? [];
  return (
    <>
      <StatGrid items={[
        [tr('مؤشر القوة العسكرية'), number(militaryStrength(countryId))], [tr('الجاهزية'), s ? percent(readiness(s) / 100) : '—'],
        [tr('الإنفاق الدفاعي'), s ? percent(s.params.spend.defense) : '—'], [tr('كلفة الصيانة الشهرية'), s ? number(upkeep) : '—'],
        [tr('التقنيات العسكرية'), `${development.level(countryId, 'techMilitary')}/5`],
      ]} />
      {s && <div className="stepper card"><span>{tr('الدفاع')}</span><bdi>{percent(s.params.spend.defense)}</bdi>
        <button aria-label={`${tr('خفض')} ${tr('الدفاع')}`} onClick={() => decide(countryId, 'الدفاع', { defenseSpend: -0.005 }, 0.2)}>−</button>
        <button aria-label={`${tr('رفع')} ${tr('الدفاع')}`} onClick={() => decide(countryId, 'الدفاع', { defenseSpend: 0.005 }, -0.4)}>+</button></div>}
      <section className="card">
        <h2>{tr('فئات المعدات')}</h2>
        {BRANCHES.map(([branch, label, action]) => <div className="row-card" key={branch}>
          <span><b>{tr(label)}</b> {forces[branch]}/{BRANCH_LIMIT}<br /><small>{tr('التكلفة')} {s ? number(s.gdp.nominal * COSTS[branch]) : '—'}</small></span>
          <button disabled={!s || forces[branch] >= BRANCH_LIMIT} onClick={() => build(branch)}>{tr(action)}</button>
        </div>)}
        <p><small>{tr('سربان جويان أكثر من المدافع يضيفان نقطة هجوم. الأساطيل تدخل في مؤشر القوة فقط؛ لا توجد معارك بحرية.')}</small></p>
      </section>
      <MilitaryPanel date={date} countryId={countryId} countries={countries} />
      <Chart title="الإنفاق العسكري" dates={h.map((x) => x.date)} series={[{ label: 'الدفاع', values: h.map((x) => x.defense) }]} />
    </>
  );
}
