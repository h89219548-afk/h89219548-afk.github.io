import { number, useLang } from '../../i18n';
import { development, MAX_LEVEL, PROJECTS, type ProjectType } from '../../systems/development/DevelopmentSystem';
import { economy } from '../../systems/economy/EconomySystem';
import { useSystems } from '../store';

export function Projects({ countryId, group }: { countryId: string; group: ProjectType['group'] }) {
  useSystems('development', 'economy');
  const { tr } = useLang();
  const s = economy.get(countryId);
  const running = development.active(countryId);
  return (
    <section className="card">
      <h2>{tr(group === 'infrastructure' ? 'مشاريع البنية التحتية' : 'البحث والتقنية')}</h2>
      <p><small>{tr('المستويات تقيس ما بُني خلال هذه اللعبة، لا الأصول الواقعية. تُدفع التكلفة مقدماً.')}</small></p>
      {PROJECTS.filter((p) => p.group === group).map((p) => {
        const level = development.level(countryId, p.id), job = running.find((r) => r.type === p.id);
        return <div className="row-card" key={p.id}>
          <div><b>{tr(p.label)}</b> <small>{tr('المستوى')} {level}/{MAX_LEVEL}</small><br />
            <small>{tr(p.effect)} · {p.days} {tr('يوماً')}{s && ` · ${tr('التكلفة')} ${number(s.gdp.nominal * p.cost)}`}</small></div>
          {job ? <span><progress max={p.days} value={p.days - job.daysLeft} /> {job.daysLeft} {tr('يوماً')}</span>
            : <button disabled={!s || level >= MAX_LEVEL} onClick={() => development.start(countryId, p.id)}>{tr('ابدأ المشروع')}</button>}
        </div>;
      })}
    </section>
  );
}
