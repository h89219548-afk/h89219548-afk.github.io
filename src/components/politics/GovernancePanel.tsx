import { translate, useLang } from '../../i18n';
import { politics } from '../../systems/politics/PoliticalSystem';
import { constitutionOf } from '../../systems/politics/constitution';
import { setRegionalBudget } from '../../systems/politics/regionalBudget';
import { appeal, governanceOf, grantRegion, investigate, judicialReview, negotiateAutonomy, reform, regionalElection, regionalPolicy, respond } from '../../systems/politics/governance';
import type { PoliticalState } from '../../systems/politics/model';

const CRISES = { general_strike: 'إضراب عام', public_demonstrations: 'مظاهرات', parliamentary_deadlock: 'انسداد برلماني', regional_conflict: 'نزاع إقليمي', electoral_dispute: 'نزاع انتخابي', constitutional_dispute: 'نزاع دستوري' };
const yn = (v: boolean) => v ? 'نعم' : 'لا';
const check = (ok: unknown) => { if (!ok) alert(translate("تعذّر الإجراء: الدستور أو الشروط لا تسمح، أو الاقتصاد غير مهيأ.")); };

export function GovernancePanel({ s }: { s: PoliticalState }) {
  const { tr } = useLang();
  const id = s.countryId, c = constitutionOf(s), g = governanceOf(s);
  const open = (s.crises ?? []).filter(x => x.status === 'open');
  return <>
    <details><summary>{tr("الدستور (سيناريو افتراضي)")}</summary>
      <p>{tr("حل البرلمان:")} {tr(yn(c.dissolution))} {tr("· الفيتو:")} {tr(yn(c.veto))} {tr("· الإجراء الاستعجالي:")} {tr(yn(c.emergencyDecrees))} {tr("· التعديل الدستوري:")} {tr(yn(c.constitutionalAmendment))} {tr("· حكومات إقليمية:")} {tr(yn(c.regionalGovernments))} {tr("(أو استقلالية 40+)")}</p>
      {c.constitutionalAmendment && ([['dissolution', tr("حل البرلمان")], ['veto', tr("الفيتو")], ['emergencyDecrees', tr("الاستعجال")], ['regionalGovernments', tr("الحكومات الإقليمية")]] as const).map(([k, label]) => <button key={k} onClick={() => check(politics.proposeRuleAmendment(id, k))}>{c[k] ? tr("إلغاء") : tr("منح")}: {label}</button>)}
      {c.constitutionalAmendment && <button onClick={() => check(politics.proposeAmendment(id, 1))}>{tr("اقتراح تعديل دستوري للتعليم (ثلثان)")}</button>}
    </details>
    <details><summary>{tr("الفساد والشفافية")}</summary>
      <p>{tr("الفساد المدرك")} {Math.round(s.opinion.corruption)}{tr("% · الشفافية")} {Math.round(g.transparency)}{tr("% · الإنفاذ")} {Math.round(g.enforcement)}%</p>
      <button onClick={() => check(politics.act(id, (x, d, t) => reform(x, 'transparency', d, t)))}>{tr("إصلاح الشفافية")}</button>
      <button onClick={() => check(politics.act(id, (x, d, t) => reform(x, 'enforcement', d, t)))}>{tr("تعزيز الإنفاذ")}</button>
      <button onClick={() => check(politics.act(id, (x, d, t) => reform(x, 'judiciary', d, t)))}>{tr("استقلال القضاء (")}{Math.round(g.judiciary ?? 50)}%)</button>
      <button onClick={() => check(politics.act(id, (x, d, t) => reform(x, 'procurement', d, t)))}>{tr("نزاهة الصفقات (")}{Math.round(g.procurement ?? 50)}%)</button>
      <label>{tr("فتح تحقيق")} <select value="" onChange={e => check(politics.act(id, (x, d) => investigate(x, e.target.value, d)))}><option value="" disabled>{tr("اختر وزارة")}</option>{s.cabinet.map(m => <option key={m.id} value={m.portfolio}>{tr(m.portfolio)}</option>)}</select></label>
      {g.cases.slice(-6).map(x => <p key={x.id}>{tr(x.portfolio)}: {x.status === 'open' ? tr("قيد التحقيق (90 يوماً)") : x.status === 'confirmed' ? tr("ثبتت المخالفة") : tr("لا مخالفة")}</p>)}
    </details>
    <details open={open.length > 0}><summary>{tr("الأزمات ·")} {open.length}</summary>
      {open.map(x => <div key={x.id}><b>{tr(CRISES[x.type])}</b> <small>{tr("الشدة")} {Math.round(x.severity)} · {tr(x.cause)}</small>
        {([['negotiate', tr("تفاوض")], ['concessions', tr("تنازلات مالية")], ['ignore', tr("تجاهل")]] as const).map(([k, label]) => <button key={k} onClick={() => check(politics.act(id, (st, d, t) => respond(st, x.id, k, d, t)))}>{label}</button>)}{(x.type === 'electoral_dispute' || x.type === 'constitutional_dispute') && <button onClick={() => check(politics.act(id, (st, d, t) => judicialReview(st, x.id, d, t)))}>{tr("الاحتكام للقضاء")}</button>}{(x.type === 'electoral_dispute' || x.type === 'constitutional_dispute') && x.lastResponseDay !== undefined && !x.appealed && <button onClick={() => check(politics.act(id, (st, d, t) => appeal(st, x.id, d, t)))}>{tr("استئناف (بعد 30 يوماً)")}</button>}</div>)}
      {!open.length && <p>{tr("لا توجد أزمات مفتوحة.")}</p>}
    </details>
    <details><summary>{tr("الحكومات الإقليمية")}</summary>
      {s.regions.map(r => <div key={r.id}><b>{r.name}</b>
        {r.government ? <small> · {tr(r.government.executive)} · {s.parties.find(p => p.id === r.government!.partyId)?.shortName} {tr("· العلاقة مع المركز")} {Math.round(r.government.relation)}{tr("% · سياسات")} {r.government.policies}</small> : <small> {tr("· بلا حكومة منتخبة")}</small>}
        <button onClick={() => check(politics.act(id, (x, d, t) => regionalElection(x, r.id, d, t)))}>{tr("انتخابات إقليمية")}</button>
        {r.government && <><button onClick={() => check(politics.act(id, x => grantRegion(x, r.id)))}>{tr("منحة مالية")}</button><button onClick={() => check(politics.act(id, x => negotiateAutonomy(x, r.id, 10)))}>{tr("توسيع الاستقلالية")}</button><button onClick={() => check(politics.act(id, x => negotiateAutonomy(x, r.id, -10)))}>{tr("تقليصها")}</button><button onClick={() => check(politics.act(id, x => regionalPolicy(x, r.id)))}>{tr("تشريع محلي")}</button>
          {r.government.budget && <div><small>{tr("ميزانية شهرية: إيراد محلي")} {Math.round(r.government.budget.revenue).toLocaleString('ar')} {tr("· تحويلات")} {Math.round(r.government.budget.transfer).toLocaleString('ar')} {tr("· إنفاق")} {Math.round(r.government.budget.spending).toLocaleString('ar')} {tr("· دين")} {Math.round(r.government.budget.debt).toLocaleString('ar')}</small></div>}
          {([[tr("رفع الضريبة المحلية"), 0.005, 0], [tr("خفضها"), -0.005, 0], [tr("زيادة الإنفاق"), 0, 0.1], [tr("تقشف"), 0, -0.1]] as const).map(([label, rate, spend]) => <button key={label} onClick={() => check(politics.act(id, x => { const b = x.regions.find(y => y.id === r.id)?.government?.budget; return setRegionalBudget(x, r.id, Math.round(((b?.localRate ?? 0.02) + rate) * 1000) / 1000, Math.round(((b?.spendingRate ?? 1) + spend) * 10) / 10); }))}>{label}</button>)}</>}
      </div>)}
      {!s.regions.length && <p>{tr("لا توجد أقاليم محمّلة.")}</p>}
    </details>
  </>;
}
