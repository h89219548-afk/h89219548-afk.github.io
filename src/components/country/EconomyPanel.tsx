import { CountryFlag } from '../common/CountryFlag';
import { PopulationOverview } from './PopulationOverview';
import { StatGrid } from '../common/ui';
import { number, useLang } from '../../i18n';
import { startFromData } from '../../systems/economy/loadData';
import { useState, useSyncExternalStore } from 'react';
import { economy, population, regions, unemploymentRate, RESOURCE_CATALOG, type CountryState } from '../../systems/economy/EconomySystem';

import { continentSummaries, worldProduction } from '../../systems/economy/sectors';
import { Chart } from '../../ui/Chart';
import { details, quarters } from '../../systems/economy/details';

const UNIT_AR: Record<string, string> = { tonne: 'طن', barrel: 'برميل', cubic_metre: 'م³', m3: 'م³', kg_U: 'كغ يورانيوم', MWh: 'ميغاواط ساعة' };
const STATUS_AR: Record<string, string> = { VERIFIED: 'موثّق', SCENARIO: 'افتراض محاكاة', UNKNOWN: 'غير معروف' };
const AR: Record<string, string> = { manufacturing: 'التصنيع', construction: 'البناء', chemicals: 'الكيماويات', steel: 'الصلب', electronics: 'الإلكترونيات', automotive: 'السيارات', textiles: 'النسيج', food: 'الأغذية', oil: 'النفط', gas: 'الغاز', coal: 'الفحم', nuclear: 'النووي', hydro: 'المائية', solar: 'الشمسية', wind: 'الرياح', iron: 'الحديد', copper: 'النحاس', bauxite: 'البوكسيت', phosphate: 'الفوسفات', rare_earths: 'العناصر النادرة', lithium: 'الليثيوم', gold: 'الذهب', cobalt: 'الكوبالت', nickel: 'النيكل', uranium: 'اليورانيوم', timber: 'الأخشاب', wheat: 'القمح', rice: 'الأرز', maize: 'الذرة', vegetables: 'الخضروات', other: 'أخرى' };
const n = (v: number) => number(v, 2);
const pct = (v: number) => `${n(v * 100)}%`;

function Stats({ title, rows }: { title: string; rows: [string, string][] }) {
  const { tr } = useLang();
  return <details open><summary>{tr(title)}</summary><StatGrid items={rows.map(([k, v]): [string, string] => [tr(k), v])} /></details>;
}

interface Named { id: string; name: string; code?: string }

function Regions({ countryId, divisions }: { countryId: string; divisions: Named[] }) {
  const { tr } = useLang();
  const s = economy.get(countryId)!, data = regions(s);
  return <details><summary>{tr("الاقتصاد الإقليمي")}</summary>
    <p>{tr("أدخل وزناً نسبياً لكل إقليم. الأقاليم بلا وزن تبقى «غير معروفة».")}</p>
    {divisions.map((d) => { const r = data[d.id]; return <p key={d.id}>
      <label>{d.name} <input type="number" min="0" inputMode="decimal" style={{ width: '5em' }} defaultValue={s.regionWeights?.[d.id] ?? ''}
        onBlur={(e) => economy.setRegionWeight(countryId, d.id, Number(e.target.value))} /></label>
      <br />{r ? `${tr("السكان")} ${n(r.population)} ${tr("· الناتج")} ${n(r.output)} ${tr("· العاملون")} ${n(r.employed)}` : tr("غير معروف")}</p>; })}
    {!divisions.length && <p>{tr("لا توجد تقسيمات محملة")}</p>}
  </details>;
}

function World({ names, codes }: { names: Map<string, string>; codes: Map<string, string | undefined> }) {
  const { tr } = useLang();
  const w = economy.overview();
  const list = (title: string, rows: typeof w.byGdp, key: 'gdp' | 'population') => rows.length
    ? <><h4>{title}</h4><ol>{rows.slice(0, 10).map((r) => <li key={r.id}><CountryFlag code={codes.get(r.id)} name={names.get(r.id) ?? r.id} /> {names.get(r.id) ?? r.id}: {n(r[key])}</li>)}</ol></>
    : <p>{title}: {tr('لا يمكن الترتيب لأن القيم متساوية')}</p>;
  return <details><summary>{tr('النظرة العالمية')}</summary>
    <p>{tr('الناتج العالمي')}: {n(w.gdp)} · {tr('السكان')}: {n(w.population)} · {tr('الدول')}: {w.countries}</p>
    {Object.entries(continentSummaries(economy.entries())).map(([k, r]) => <p key={k}><b>{tr(k)}</b>{tr(": الناتج")} {n(r.gdp)} {tr("· السكان")} {n(r.population)} {tr("· الدول")} {r.countries}
      {Object.entries(r.extractionPerDay).map(([t, v]) => ` · ${tr(AR[t]) ?? t}: ${n(v)} ${tr(UNIT_AR[RESOURCE_CATALOG[t]?.unit ?? 'tonne']) ?? tr("وحدة")}${tr("/يوم")}`)}</p>)}
    <h4>{tr('إنتاج الموارد العالمي اليومي (بوحدة كل مورد)')}</h4>
    {Object.entries(worldProduction(economy.entries())).map(([t, v]) => <p key={t}>{tr(AR[t]) ?? t}: {n(v)} {tr(UNIT_AR[RESOURCE_CATALOG[t]?.unit ?? 'tonne']) ?? tr("وحدة")}{tr("/يوم")}</p>)}
    {list(tr('حسب الناتج'), w.byGdp, 'gdp')}{list(tr('حسب السكان'), w.byPopulation, 'population')}
  </details>;
}

function ResourceTerms({ countryId, deposit }: { countryId: string; deposit: CountryState['deposits'][number] }) {
  const { tr } = useLang();
  const [price, setPrice] = useState(String(deposit.price || ''));
  const [cost, setCost] = useState(String(deposit.cost || ''));
  const [royalty, setRoyalty] = useState(String(deposit.royalty || ''));
  return <details><summary>{tr("شروط السوق والإتاوة ·")} {deposit.id}</summary>
    <p>{tr("مصدر البيانات:")} {deposit.source} · {deposit.sourceDate ?? tr("تاريخ غير معروف")} · {deposit.sourceUrl ?? tr("رابط غير متوفر")}</p>
    <p>{tr("السعر والتكلفة بوحدة")} {deposit.priceCurrency ?? 'SCU'} {tr("لكل")} {tr(UNIT_AR[deposit.unit ?? 'tonne'])}{tr("، والإتاوة نسبة من القيمة الإجمالية. إدخالها يحول السعر والشروط المالية إلى افتراض محاكاة.")}</p>
    <label>{tr("سعر الوحدة")} <input type="number" min="0" step="any" value={price} onChange={(e) => setPrice(e.target.value)} /></label>{' '}
    <label>{tr("تكلفة الاستخراج")} <input type="number" min="0" step="any" value={cost} onChange={(e) => setCost(e.target.value)} /></label>{' '}
    <label>{tr("الإتاوة (0 إلى 1)")} <input type="number" min="0" max="1" step="0.01" value={royalty} onChange={(e) => setRoyalty(e.target.value)} /></label>{' '}
    <button onClick={() => economy.setResourceTerms(countryId, deposit.id, { price: Number(price), cost: Number(cost), royalty: Number(royalty) })}>{tr("حفظ شروط المورد")}</button>
  </details>;
}

function Customize({ countryId }: { countryId: string }) {
  const { tr } = useLang();
  const [people, setPeople] = useState('');
  const [output, setOutput] = useState('');
  return <details><summary>{tr("تخصيص سيناريو هذه الدولة")}</summary>
    <p>{tr("يعيد بدء اقتصادها ويمسح سجلها وأوزان أقاليمها.")}</p>
    <label>{tr("السكان")} <input type="number" value={people} onChange={(e) => setPeople(e.target.value)} /></label>
    <label> {tr("الناتج الشهري")} <input type="number" value={output} onChange={(e) => setOutput(e.target.value)} /></label>
    <button onClick={() => economy.customize(countryId, Number(people), Number(output))}>{tr("تطبيق")}</button>
  </details>;
}

export function EconomyPanel({ countryId, countries, divisions, view }: { view: 'economy' | 'population' | 'resources'; countryId: string; countries: Named[]; divisions: Named[] }) {
  const { tr } = useLang();
  useSyncExternalStore(economy.subscribe, economy.getVersion);
  const s: CountryState | undefined = economy.get(countryId);
  const [error, setError] = useState('');
  const loadReal = async () => {
    try {
      const missing = await startFromData();
      setError(missing.length ? `${tr("ملفات غير متوفرة:")} ${missing.join(tr("،"))}` : tr("حُملت البيانات المتاحة؛ راجع قائمة الملفات غير المتوفرة إن ظهرت."));
    } catch { setError(tr("تعذر تحميل البيانات")); }
  };
  if (!s) return <section><p>{tr("لم يبدأ اقتصاد هذه الدولة بعد.")}</p>
    <button onClick={loadReal}>{tr("بدء بالبيانات المتاحة (البنك الدولي وUSGS وOWID)")}</button><p role="status">{error}</p>
    {economy.count > 0 && <p>{tr("لا توجد بيانات 2024 لهذه الدولة.")}</p>}
    <button onClick={() => economy.initialize(countries.map((c) => c.id))}>{tr("بدء سيناريو افتراضي لكل الدول")}</button></section>;
  const total = population(s), h = s.history, d = details(s), dates = quarters(h).map((q) => q.quarter);
  return <section style={{ overflowWrap: 'anywhere' }}>
    <p role="note">{s.baseline
      ? `${tr("نقطة البداية: البنك الدولي")} ${s.baseline.year} ${tr("(CC BY 4.0 للناتج): السكان")} ${n(s.baseline.population)}${tr("، الناتج السنوي")} ${n(s.baseline.gdp)} ${tr("دولار. ما بعدها وباقي المؤشرات محاكاة بافتراضات؛ الدين غير معروف ويبدأ من صفر.")}`
      : tr("قيم سيناريو افتراضي (وحدة SCU)، وليست إحصاءات حقيقية.")} {tr("التحديث شهري. الدول المهيأة:")} {economy.count}</p>
    {s.facts?.source.includes('scenario') && <p role="note">{tr("تحتوي هذه الدولة على مدخلات ديموغرافية أو موارد تقديرية لأغراض اللعب فقط. لا تُعامل كإحصاءات رسمية أو احتياطيات مؤكدة.")}</p>}
    <div hidden={view !== 'economy'}><Stats title="الاقتصاد الوطني" rows={[['الناتج الاسمي (شهري)', n(s.gdp.nominal)], ['الناتج الحقيقي', n(s.gdp.real)], ['النمو الشهري', pct(s.gdp.growth)],
      ['نصيب الفرد', n(s.gdp.nominal / (total || 1))], ['التضخم الشهري', pct(s.inflation)], ['البطالة', pct(unemploymentRate(s))]]} />
    <Stats title="الميزانية" rows={[['الإيرادات', n(s.revenue)], ['النفقات', n(s.expenditure)], ['الرصيد', n(s.revenue - s.expenditure)], ['الدين العام', n(s.debt)]]} />
    <Stats title="القطاعات" rows={Object.entries(s.params.sectors).map(([k, v]) => [({ agriculture: tr("الزراعة"), mining: tr("التعدين"), energy: tr("الطاقة"), industry: tr("الصناعة"), services: tr("الخدمات") } as Record<string, string>)[k] ?? k, n(v * s.gdp.nominal)])} /></div>
    {view === 'population' && <PopulationOverview state={s} />}
      <div hidden={view !== 'population'}><Stats title="السكان والعمل" rows={[['السكان', n(total)], ['حضر / ريف', `${n(total * s.params.urbanShare)} / ${n(total * (1 - s.params.urbanShare))}`], ['سن العمل', n(s.ages[1]!)], ['العاملون', n(s.employed)]]} /></div>
    <div hidden={view !== 'resources'}><Stats title="الطاقة والغذاء والموارد" rows={[[ 'توليد الطاقة', n(s.energy.generated)], ['عجز الطاقة', n(s.energy.shortage)], ['عجز الغذاء', n(s.food.shortage)],
      ['قيمة الإنتاج الخام للموارد هذا الشهر', n(s.resourceGrossValue ?? 0)], ['فائض المنتجين قبل التكاليف الأخرى', n(s.resourceProducerSurplus ?? 0)], ['إيرادات الإتاوات الحكومية هذا الشهر', n(s.resourceRevenueByType ? Object.values(s.resourceRevenueByType).reduce((a, b) => a + b, 0) : 0)],
      ...(s.deposits.length ? s.deposits.map((d): [string, string] => [tr(AR[d.type]) ?? d.type, `${tr("الاحتياطي")} ${d.reserves === null ? tr("غير معروف") : `${n(d.reserves)} ${tr(UNIT_AR[d.unit ?? 'tonne']) ?? tr("وحدة")}`} ${tr("· الإنتاج اليومي")} ${n(d.dailyCapacity)} ${tr(UNIT_AR[d.unit ?? 'tonne']) ?? tr("وحدة")}${tr("/يوم (")}${tr(STATUS_AR[d.productionStatus ?? 'UNKNOWN'])}${tr(") · الاحتياطي")} ${tr(STATUS_AR[d.reserveStatus ?? 'UNKNOWN'])} ${tr("· السعر")} ${tr(STATUS_AR[d.priceStatus ?? 'UNKNOWN'])} ${tr("· النظام المالي")} ${tr(STATUS_AR[d.fiscalStatus ?? 'UNKNOWN'])}`]) : [['الموارد', tr("لا توجد بيانات احتياطيات")] as [string, string]])]} />
    <details><summary>{tr("تغطية بيانات الموارد غير المتوفرة")}</summary>
      <p>{tr("الأرقام المصنفة «افتراض محاكاة» تقديرات لعب وليست إحصاءات رسمية. هذه الأنواع التي لا تملك سجلات احتياطي لا تملك بيانات مؤكدة في مجموعة البيانات الحالية. «غير معروف» لا تعني أن الدولة لا تمتلك المورد. المدخلات الصناعية التي لا تتوفر لها بيانات تعامل كمتاحة في خط أساس المحاكاة، ولا تمثل إثباتاً لوجود مخزون.")}</p>
      {Object.entries(RESOURCE_CATALOG).filter(([type]) => !s.deposits.some((deposit) => deposit.type === type)).map(([type, meta]) => <p key={type}>{tr(AR[type]) ?? type}{tr(": احتياطي غير معروف · وحدة القياس")} {tr(UNIT_AR[meta.unit])} {tr("· لا يُفترض وجود مخزون أو إنتاج.")}</p>)}
    </details>
    {s.deposits.length > 0 && <details><summary>{tr("إدارة الموارد وأسعار السوق")}</summary>
      <p>{tr("الاحتياطيات الوطنية لا تحدد موقع المنجم داخل الدولة. ولا تُحوّل قيمة الاحتياطي إلى دخل حكومي تلقائياً. الإيراد لا يظهر إلا عند ضبط سعر وإتاوة.")}</p>
      {s.deposits.map((deposit) => <ResourceTerms key={deposit.id} countryId={countryId} deposit={deposit} />)}
      <p>{tr("الإنتاج الشهري الفعلي حسب المورد:")}</p>
      {Object.entries(s.resourceProduction ?? {}).map(([type, amount]) => <p key={type}>{tr(AR[type]) ?? type}: {n(amount)} {tr(UNIT_AR[s.deposits.find((x) => x.type === type)?.unit ?? 'tonne']) ?? tr("وحدة")}</p>)}
    </details>}</div>
    <div hidden={view !== 'economy'}><Stats title="الصناعات (الإنتاج · العمال · التشغيل)" rows={d.industry.map((i) => [tr(AR[i.name])!, `${n(i.output)} · ${n(i.workforce)} · ${pct(i.utilization)} ${tr("· الأجر")} ${n(i.wage)} ${tr("· السعر")} ${n(i.price)}`])} /></div>
    <div hidden={view !== 'resources'}><Stats title="محطات الطاقة (القدرة · التوليد)" rows={d.energy.map((e) => [tr(AR[e.name]) ?? e.name, `${n(s.params.energyMix[e.name as keyof typeof s.params.energyMix])} ${tr("حصة ·")} ${n(e.installed)} · ${n(e.generated)}`])} /></div>
    <div hidden={view !== 'population'}><Stats title="السكان: تفاصيل" rows={[['الخصوبة', s.facts?.fertility === undefined ? tr("غير معروف") : n(s.facts.fertility)], ['العمر المتوقع', s.facts?.lifeExpectancy === undefined ? tr("غير معروف") : n(s.facts.lifeExpectancy)],
      ['الكثافة (نسمة/كم²)', s.facts?.areaKm2 ? n(total / s.facts.areaKm2) : tr("غير معروف")], ['وحدة الحساب', s.baseline ? 'USD' : 'SCU'], ['العملة المحلية', s.facts?.currency ?? tr("غير معروف")], ['سعر الصرف (عملة محلية/دولار)', s.facts?.exchangeRate === undefined ? tr("غير معروف") : n(s.facts.exchangeRate)], ['الأراضي الزراعية (كم²)', s.facts?.areaKm2 && s.facts.agriLandPct !== undefined ? n(s.facts.areaKm2 * s.facts.agriLandPct / 100) : tr("غير معروف")],
      ['الأراضي المروية', s.facts?.irrigatedPct === undefined ? tr("غير معروف") : pct(s.facts.irrigatedPct / 100)], ['سنة خليط الكهرباء', s.facts?.energyMixYear ? String(s.facts.energyMixYear) : tr("افتراضي")],
      ...Object.entries(s.facts?.fossilTWh ?? {}).map(([k, v]): [string, string] => [`${tr("إنتاج")} ${tr(AR[k])} ${tr("(تيراواط ساعة/سنة)")}`, n(v)]),
      ['مصادر البيانات', s.facts?.source ?? tr("لا يوجد")], ...((s.facts?.provenance ?? []).map((source, i): [string, string] => [`${tr("المصدر")} ${i + 1}`, `${source.source} · ${source.date} · ${source.url}`]))]} /></div>
    <div hidden={view !== 'resources'}><details><summary>{tr("تجارة الطاقة (0 إلى 1)")}</summary>
      {(['energyImportShare', 'energyExportShare'] as const).map((key) => <label key={`${countryId}-${key}`}> {key === 'energyImportShare' ? tr("استيراد العجز") : tr("تصدير الفائض")}
        <input type="number" min="0" max="1" step="0.1" defaultValue={s.params[key] ?? 0} onBlur={(e) => economy.setEnergyTrade(countryId,
          key === 'energyImportShare' ? Number(e.target.value) : s.params.energyImportShare ?? 0,
          key === 'energyExportShare' ? Number(e.target.value) : s.params.energyExportShare ?? 0)} /></label>)}
      <button onClick={() => economy.openEnergyMarket(1)}>{tr("فتح سوق الطاقة لكل الدول")}</button>
      <p>{tr("الصادرات العالمية تساوي الواردات. الاستيراد:")} {n(s.gdp.M)} {tr("· التصدير:")} {n(s.gdp.X)}</p>
    </details></div>
    <label>{tr("استيراد بيانات موثقة (JSON)")} <input type="file" accept=".json,application/json" onChange={async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try { setError(`${tr("تم التحديث:")} ${economy.importData(JSON.parse(await file.text()))} ${tr("دولة")}`); } catch { setError(tr("ملف غير صالح أو بلا مصدر")); }
    }} /></label><p role="status">{error}</p>
    <div hidden={view !== 'resources'}><Stats title="المحاصيل (الحصاد الشهري)" rows={d.crops.map((c) => [tr(AR[c.name])!, n(c.supply)])} /></div>
    <div hidden={view !== 'economy'}><Stats title="مؤشرات إضافية" rows={[['متوسط الأجر الشهري', n(d.wage)], ['دخل الأسر', n(d.householdIncome)], ['القوة الشرائية', n(d.purchasingPower)], ['نسبة الإعالة', pct(d.dependency)], ['الدين / الناتج', pct(d.debtToGdp)]]} />
    <Stats title="الناتج الربعي (المؤشر = 100 عند البداية)" rows={quarters(h).length
      ? quarters(h).slice(-4).map((q): [string, string] => [q.quarter, `${tr("اسمي")} ${n(q.gdp)} ${tr("· حقيقي")} ${n(q.real)}`]) : [[tr('الربع'), tr("لم يكتمل ربع بعد")]]} />
    <Chart title="الناتج الربعي الحقيقي (أسعار الأساس)" dates={dates} series={[{ label: 'الناتج الحقيقي', values: quarters(h).map((q) => q.real) }]} /></div>
    <div hidden={view !== 'population'}><Regions key={countryId} countryId={countryId} divisions={divisions} /></div>
    <div hidden={view !== 'economy'}><Customize key={`c-${countryId}`} countryId={countryId} />
    <World names={new Map(countries.map((c) => [c.id, c.name]))} codes={new Map(countries.map((c) => [c.id, c.code]))} /></div>
  </section>;
}
