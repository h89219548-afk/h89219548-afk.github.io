import { PoliticsPanel } from '../../components/politics/PoliticsPanel';
import { useLang } from '../../i18n';
import { decide, type Effects } from './decisions';

const PRIORITIES: [string, Effects][] = [
  ['التعليم أولاً', { educationSpend: 0.005, socialSpend: -0.002 }],
  ['الصحة أولاً', { healthSpend: 0.005, educationSpend: -0.002 }],
  ['البنية التحتية أولاً', { infrastructureSpend: 0.005, socialSpend: -0.002 }],
  ['الحماية الاجتماعية أولاً', { socialSpend: 0.005, infrastructureSpend: -0.002 }],
];

export function Government({ countryId, regions }: { countryId: string; regions: { id: string; name: string }[] }) {
  const { tr } = useLang();
  return (
    <>
      <section className="card">
        <h2>{tr('الأولويات الوطنية')}</h2>
        <p><small>{tr('كل قرار ينقل الإنفاق بين البنود ويُسجل في الأحداث. يتطلب اقتصاداً مهيأً.')}</small></p>
        <div className="actions">{PRIORITIES.map(([label, effects]) => <button key={label} onClick={() => decide(countryId, label, effects, 0.5)}>{tr(label)}</button>)}</div>
      </section>
      <PoliticsPanel countryId={countryId} regions={regions} />
    </>
  );
}
