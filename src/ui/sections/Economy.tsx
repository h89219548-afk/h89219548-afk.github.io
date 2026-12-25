import { number, percent, useLang } from '../../i18n';
import { economy, unemploymentRate } from '../../systems/economy/EconomySystem';
import { EconomyPanel } from '../../components/country/EconomyPanel';
import { StatGrid } from '../../components/common/ui';
import { Bars, Chart } from '../Chart';
import { useSystems } from '../store';
import { decide } from './decisions';
import type { CountryRef } from '../countries';

const TAXES = [['incomeTax', 'income', 'ضريبة الدخل'], ['corporateTax', 'corporate', 'ضريبة الشركات'], ['consumptionTax', 'consumption', 'ضريبة الاستهلاك']] as const;
export const SPENDING = [['services', undefined, 'الخدمات العامة'], ['infrastructure', 'infrastructureSpend', 'البنية التحتية'], ['health', 'healthSpend', 'الصحة'], ['education', 'educationSpend', 'التعليم'], ['defense', undefined, 'الدفاع'], ['social', 'socialSpend', 'الحماية الاجتماعية']] as const;

interface Props { countryId: string; countries: CountryRef[]; divisions: { id: string; name: string }[] }

export function EconomyCharts({ countryId }: { countryId: string }) {
  useSystems('economy');
  const s = economy.get(countryId);
  if (!s) return null;
  const h = s.history, dates = h.map((x) => x.date);
  return <>
    <Chart title="تطور الناتج المحلي" dates={dates} series={[{ label: 'الناتج', values: h.map((x) => x.gdp) }]} />
    <Chart title="الإيرادات والنفقات" dates={dates} series={[{ label: 'الإيرادات', values: h.map((x) => x.revenue) }, { label: 'النفقات', values: h.map((x) => x.expenditure) }]} />
    <Chart ratio title="التضخم" dates={dates} series={[{ label: 'التضخم', values: h.map((x) => x.inflation) }]} />
    <Chart ratio title="البطالة" dates={dates} series={[{ label: 'البطالة', values: h.map((x) => x.unemployment) }]} />
    <Chart title="الميزان التجاري للطاقة" dates={dates} series={[{ label: 'الصادرات', values: h.map((x) => x.exports) }, { label: 'الواردات', values: h.map((x) => x.imports) }]} />
    <Chart title="التنمية الاقتصادية" dates={dates} series={[{ label: 'القدرة الإنتاجية', values: h.map((x) => x.capacity) }]} />
  </>;
}

export function BudgetShares({ countryId }: { countryId: string }) {
  useSystems('economy');
  const s = economy.get(countryId);
  if (!s) return null;
  return <Bars title="توزيع الميزانية (% من الناتج)" parts={SPENDING.map(([k, , label]) => [label, s.params.spend[k]])} />;
}

export function Economy(props: Props) {
  useSystems('economy');
  const { tr } = useLang();
  const s = economy.get(props.countryId);
  return (
    <>
      {s && <>
        <StatGrid items={[
          [tr('الناتج (شهري)'), number(s.gdp.nominal)], [tr('النمو الشهري'), percent(s.gdp.growth)], [tr('الخزينة'), number(s.treasury ?? 0)], [tr('الدين العام'), number(s.debt)],
          [tr('الإيرادات'), number(s.revenue)], [tr('النفقات'), number(s.expenditure)], [tr('التضخم الشهري'), percent(s.inflation)], [tr('البطالة'), percent(unemploymentRate(s))],
          [tr('الميزان التجاري للطاقة'), number(s.gdp.X - s.gdp.M)],
        ]} />
        <section className="card">
          <h2>{tr('الضرائب')}</h2>
          {TAXES.map(([effect, key, label]) => <div className="stepper" key={key}>
            <span>{tr(label)}</span><bdi>{percent(s.params.tax[key])}</bdi>
            <button aria-label={`${tr('خفض')} ${tr(label)}`} onClick={() => decide(props.countryId, label, { [effect]: -0.01 }, 0.5)}>−</button>
            <button aria-label={`${tr('رفع')} ${tr(label)}`} onClick={() => decide(props.countryId, label, { [effect]: 0.01 }, -0.8)}>+</button>
          </div>)}
          <h2>{tr('تخصيص الميزانية')}</h2>
          {SPENDING.map(([key, effect, label]) => effect && <div className="stepper" key={key}>
            <span>{tr(label)}</span><bdi>{percent(s.params.spend[key])}</bdi>
            <button aria-label={`${tr('خفض')} ${tr(label)}`} onClick={() => decide(props.countryId, label, { [effect]: -0.005 }, -0.3)}>−</button>
            <button aria-label={`${tr('رفع')} ${tr(label)}`} onClick={() => decide(props.countryId, label, { [effect]: 0.005 }, 0.3)}>+</button>
          </div>)}
        </section>
        <BudgetShares countryId={props.countryId} />
        <EconomyCharts countryId={props.countryId} />
      </>}
      <EconomyPanel view="economy" {...props} />
    </>
  );
}

export function Population(props: Props) {
  useSystems('economy', 'politics');
  const { tr } = useLang();
  const s = economy.get(props.countryId);
  const h = s?.history ?? [];
  return (
    <>
      {s && <>
        <StatGrid items={[
          [tr('الإنفاق على التعليم'), percent(s.params.spend.education)], [tr('الإنفاق الصحي'), percent(s.params.spend.health)],
          [tr('التحضر'), percent(s.params.urbanShare)], [tr('مستوى المعيشة (ناتج الفرد)'), number(s.gdp.nominal / Math.max(1, s.ages.reduce((a, b) => a + b, 0)))],
        ]} />
        <Chart title="النمو السكاني" dates={h.map((x) => x.date)} series={[{ label: 'السكان', values: h.map((x) => x.population) }]} />
      </>}
      <EconomyPanel view="population" {...props} />
    </>
  );
}

export function Resources(props: Props) {
  useSystems('economy');
  const s = economy.get(props.countryId);
  const h = s?.history ?? [];
  return (
    <>
      {s && <Chart title="إنتاج الموارد" dates={h.map((x) => x.date)} series={[{ label: 'الإنتاج (وحدات مختلطة)', values: h.map((x) => x.resources) }]} />}
      <EconomyPanel view="resources" {...props} />
    </>
  );
}
