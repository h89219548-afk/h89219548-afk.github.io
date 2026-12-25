import { number, percent, useLang } from '../i18n';
import { economy, population, unemploymentRate } from '../systems/economy/EconomySystem';
import { politics } from '../systems/politics/PoliticalSystem';
import { diplomacy } from '../systems/diplomacy/DiplomacySystem';
import { development, PROJECTS } from '../systems/development/DevelopmentSystem';
import { chronicle } from '../systems/chronicle/ChronicleSystem';
import { military } from '../systems/military/MilitarySystem';
import { trade } from '../systems/trade/TradeSystem';
import { territory } from '../systems/territory/TerritorySystem';
import { useSystems } from './store';
import { useEntryTitle } from './Events';
import { militaryStrength } from './stats';
import { GOVERNMENT_TYPES } from '../components/politics/PoliticsPanel';

/** Live simulation figures for one country. A value the simulation does not hold shows as unavailable. */
export function CountryStats({ id, playerId, nameOf }: { id: string; playerId?: string | null; nameOf(id: string): string }) {
  useSystems('economy', 'politics', 'diplomacy', 'development', 'chronicle', 'military', 'trade', 'territory');
  const { tr } = useLang();
  const title = useEntryTitle(nameOf);
  const s = economy.get(id), p = politics.get(id);
  const none = tr('غير متوفر');
  const forces = military.forces(id), owner = territory.ownerOf(id);
  const events = chronicle.all().filter((e) => e.a === id || e.b === id).slice(0, 4);
  const built = PROJECTS.filter((x) => x.group === 'infrastructure').map((x) => [x.label, development.level(id, x.id)] as const).filter(([, l]) => l > 0);
  const resources = s?.deposits.map((d) => d.type) ?? [];
  const relation = playerId && playerId !== id ? diplomacy.get(playerId, id) : undefined;
  const rows: [string, string][] = [
    ['السكان', s ? number(population(s), 2) : none],
    ['نوع الحكم', p ? tr(GOVERNMENT_TYPES[p.government.type] ?? p.government.type) : none],
    ['الاستقرار', p ? percent(p.stability.political / 100, 0) : none],
    ['رضا الشعب', p ? percent(p.government.approval / 100, 0) : none],
    ['الناتج (شهري)', s ? number(s.gdp.nominal) : none],
    ['البطالة', s ? percent(unemploymentRate(s)) : none],
    ['الخزينة', s ? number(s.treasury ?? 0) : none],
    ['الدين العام', s ? number(s.debt) : none],
  ];
  return (
    <div className="countryStats">
      {owner !== id && <p role="alert">{tr('تحت سيطرة')} {nameOf(owner)}</p>}
      <dl className="politics-stats">{rows.map(([k, v]) => <div key={k}><dt>{tr(k)}</dt><dd>{v}</dd></div>)}</dl>
      <p className="note"><small>{tr(s?.baseline ? 'السكان والناتج يبدآن من البنك الدولي، وكل ما بعد ذلك محاكاة. الحكم والسياسة سيناريو مولّد.' : 'قيم محاكاة وسيناريو مولّد، وليست إحصاءات حقيقية.')}</small></p>
      <h3>{tr('نظرة عسكرية')}</h3>
      <p>{tr('مؤشر القوة العسكرية')} {militaryStrength(id)} · {tr('الوحدات البرية')} {military.all().filter((u) => u.owner === id).length} · {tr('القوات الجوية')} {forces.air} · {tr('القوات البحرية')} {forces.navy}</p>
      <h3>{tr('العلاقات الدبلوماسية')}</h3>
      {relation ? <p>{tr('العلاقة مع دولتك')}: <bdi>{relation.score}</bdi> {relation.pacts.includes('alliance') && `· ${tr('تحالف')}`} {relation.sanctionsBy.length > 0 && `· ${tr('عقوبات')}`}</p> : null}
      <p>{tr('اتفاقيات تجارية')}: {trade.all().filter((d) => d.a === id || d.b === id).length}</p>
      <h3>{tr('الموارد الوطنية')}</h3>
      <p>{resources.length ? resources.map((r) => tr(RESOURCE_LABEL[r] ?? r)).join(' · ') : tr('لا توجد بيانات احتياطيات')}</p>
      <h3>{tr('البنية التحتية')}</h3>
      <p>{built.length ? built.map(([label, level]) => `${tr(label)} ${level}`).join(' · ') : tr('لم تُنفذ مشاريع خلال هذه اللعبة')}</p>
      <h3>{tr('الأحداث الجارية')}</h3>
      {events.map((e) => <p key={e.id}><bdi>{e.date}</bdi> {title(e)}</p>)}
      {!events.length && <p>{tr('لا أحداث بعد.')}</p>}
    </div>
  );
}

const RESOURCE_LABEL: Record<string, string> = { oil: 'النفط', gas: 'الغاز', coal: 'الفحم', iron: 'الحديد', copper: 'النحاس', bauxite: 'البوكسيت', phosphate: 'الفوسفات', rare_earths: 'العناصر النادرة', lithium: 'الليثيوم', gold: 'الذهب', cobalt: 'الكوبالت', nickel: 'النيكل', uranium: 'اليورانيوم', timber: 'الأخشاب' };
