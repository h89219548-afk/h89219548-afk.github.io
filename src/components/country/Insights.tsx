import { useLang } from '../../i18n';
import { Icon } from '../common/Icon';
import { economy, population, unemploymentRate, type CountryState } from '../../systems/economy/EconomySystem';
import { politics } from '../../systems/politics/PoliticalSystem';
import { military } from '../../systems/military/MilitarySystem';
import { territory } from '../../systems/territory/TerritorySystem';

/** Alerts, ranks, objectives and trend, all read from live simulation state. */
export function Insights({ countryId }: { countryId: string }) {
  const { tr } = useLang();
  const eco = economy.get(countryId);
  const gov = politics.get(countryId);
  if (!eco) return null;
  const jobless = unemploymentRate(eco);
  const debt = eco.gdp.nominal > 0 ? eco.debt / eco.gdp.nominal : 0;
  const alerts = [
    military.all().some((u) => u.to === countryId && u.owner !== countryId) && 'جيش أجنبي في طريقه إليك: جنّد للدفاع',
    territory.ownerOf(countryId) !== countryId && 'دولتك محتلة',
    jobless > 0.1 && 'البطالة مرتفعة',
    debt > 0.9 && 'الدين يقترب من حجم الاقتصاد أو يتجاوزه',
    eco.inflation > 0.08 && 'التضخم مرتفع',
    eco.food.shortage > 0 && 'نقص في الغذاء',
    eco.energy.shortage > 0 && 'نقص في الطاقة',
    (gov?.stability.unrestPressure ?? 0) > 60 && 'خطر اضطرابات',
  ].filter(Boolean) as string[];

  const all = economy.entries();
  const rank = (value: (s: CountryState) => number) => 1 + all.filter(([, s]) => value(s) > value(eco)).length;

  const goals: [string, boolean][] = [
    ['خفض البطالة تحت 6%', jobless < 0.06],
    ['رضا شعبي 60% أو أكثر', (gov?.government.approval ?? 0) >= 60],
    ['دين أقل من نصف الناتج', debt < 0.5],
    ['ضم دولة (صندوق رملي)', territory.heldBy(countryId).length > 0],
  ];

  return (
    <>
      <section className="card"><h2>{tr('تنبيهات')}</h2>{alerts.length ? alerts.map((a) => <p key={a}><Icon name="alert" /> {tr(a)}</p>) : <p>{tr('لا تنبيهات حالياً.')}</p>}</section>
      <section className="card"><h2>{tr('ترتيبك بين الدول')} ({all.length})</h2>
        <p>{tr('الناتج')}: {rank((s) => s.gdp.nominal)} · {tr('السكان')}: {rank(population)}</p></section>
      <section className="card"><h2>{tr('الأهداف')} {goals.filter(([, done]) => done).length}/{goals.length}</h2>
        {goals.map(([label, done]) => <p key={label}><Icon name={done ? 'check' : 'box'} label={tr(done ? 'مكتمل' : 'غير مكتمل')} /> {tr(label)}</p>)}</section>
    </>
  );
}
