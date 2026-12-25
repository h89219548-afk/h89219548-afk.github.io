import { useMemo, useState } from 'react';
import { CountrySelect } from '../../components/common/CountrySelect';
import { CountryFlag } from '../../components/common/CountryFlag';
import { TerritoryPanel } from '../../components/country/TerritoryPanel';
import { useLang } from '../../i18n';
import { diplomacy, THRESHOLD, type Pact, type TreatyKind, type ForeignPolicyOrientation, type DiplomaticPersonality } from '../../systems/diplomacy/DiplomacySystem';
import { PACT_LABEL } from '../../systems/chronicle/ChronicleSystem';
import { economy } from '../../systems/economy/EconomySystem';
import { trade } from '../../systems/trade/TradeSystem';
import { useSystems } from '../store';
import type { CountryRef } from '../countries';

export function Diplomacy({ countryId, countries, date }: { countryId: string; countries: CountryRef[]; date: string }) {
  useSystems('diplomacy', 'trade', 'economy');
  const { tr } = useLang();
  const [target, setTarget] = useState('');
  const [result, setResult] = useState('');
  const [proposalTitle, setProposalTitle] = useState('اتفاق تعاون اقتصادي');
  const [proposalKind, setProposalKind] = useState<TreatyKind>('economic');
  const [allianceName, setAllianceName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const r = target ? diplomacy.get(countryId, target) : undefined;
  const other = countries.find((c) => c.id === target);
  const policy = diplomacy.foreignPolicy(countryId);
  const say = (outcome: string) => setResult(outcome === 'accepted' ? 'تمت الموافقة' : outcome === 'rejected' ? 'رُفض العرض' : 'تعذّر الإجراء');
  const overview = useMemo(() => ({
    relations: diplomacy.partners(countryId), treaties: diplomacy.allTreaties(countryId).filter(t => t.status === 'active' || t.status === 'ratification'),
    alliances: diplomacy.allAlliances(countryId).filter(a => a.status === 'active'), organizations: diplomacy.allOrganizations(countryId),
    disputes: diplomacy.allDisputes(countryId).filter(d => d.status !== 'resolved'), sanctions: diplomacy.allSanctions(countryId).filter(s => s.status === 'active'),
    negotiations: diplomacy.allNegotiations(countryId).filter(n => n.status === 'open' || n.status === 'counteroffer'),
    decisions: diplomacy.decisions(countryId).slice(-12).reverse(),
  }), [countryId, diplomacy.getVersion()]);
  const name = (id: string) => countries.find(c => c.id === id)?.name ?? id;
  const agree = () => {
    const from = countries.find((c) => c.id === countryId)?.center, to = other?.center;
    say(from && to && economy.get(countryId) && economy.get(target) && trade.sign({ a: countryId, b: target, from, to }) ? 'accepted' : 'unavailable');
  };
  const submitProposal = () => {
    if (!target) return;
    const created = diplomacy.createNegotiation(countryId, target, proposalTitle, [{ kind: proposalKind, value: 'framework', description: `Proposed ${proposalKind} cooperation framework` }]);
    setResult(created ? 'أُرسل مقترح تفاوضي جديد' : 'تعذّر إنشاء المقترح');
  };
  const formOrganization = () => {
    if (!organizationName.trim()) return;
    const created = diplomacy.createOrganization({ founder: countryId, name: organizationName.trim(), category: 'political', description: 'Scenario-created multilateral cooperation framework.', leadership: countryId, charter: 'Voluntary cooperation; decisions follow the configured voting rule.', voting: 'simpleMajority' });
    setResult(created ? `أُنشئت منظمة سيناريو: ${created.name}` : 'تعذّر إنشاء المنظمة');
    if (created) setOrganizationName('');
  };
  const formAlliance = () => {
    if (!allianceName.trim()) return;
    const created = diplomacy.createAlliance(countryId, allianceName.trim(), 'strategic', 'Voluntary strategic cooperation charter. No automatic defense obligation.', ['التشاور الدبلوماسي', 'التعاون الاقتصادي']);
    setResult(created ? `تأسس إطار التعاون: ${created.name}` : 'تعذّر تأسيس الإطار');
    if (created) setAllianceName('');
  };
  return (
    <>
      <section className="card">
        <h2>{tr('مركز الشؤون الخارجية')}</h2>
        <p>{tr('ملخص دبلوماسي')} · {date}</p>
        <div className="stats-grid">
          <div className="stat"><b>{overview.relations.length}</b><small>{tr('علاقات مسجلة')}</small></div>
          <div className="stat"><b>{overview.treaties.filter(t => t.status === 'active').length}</b><small>{tr('اتفاقيات نشطة')}</small></div>
          <div className="stat"><b>{overview.alliances.length}</b><small>{tr('تحالفات وأطر')}</small></div>
          <div className="stat"><b>{overview.disputes.length}</b><small>{tr('نزاعات مفتوحة')}</small></div>
          <div className="stat"><b>{overview.sanctions.length}</b><small>{tr('حزم عقوبات')}</small></div>
          <div className="stat"><b>{overview.negotiations.length}</b><small>{tr('مفاوضات جارية')}</small></div>
        </div>
        <p>{tr('النفوذ الدبلوماسي:')} <bdi>{diplomacy.influence(countryId).diplomatic}</bdi>/100 · {tr('السمعة:')} <bdi>{diplomacy.influence(countryId).reputation}</bdi>/100</p>
        <div className="field-stack">
          <label>{tr('توجه السياسة الخارجية')}</label>
          <select value={policy.orientation} onChange={e => diplomacy.setForeignPolicy(countryId, { orientation: e.target.value as ForeignPolicyOrientation })}>
            {(['neutralism','nonAlignment','regionalCooperation','internationalCooperation','economicDiplomacy','strategicPartnerships','defensiveDiplomacy','influence','isolationism','multilateralism','greatPowerCompetition','regionalLeadership'] as ForeignPolicyOrientation[]).map(v => <option key={v} value={v}>{v}</option>)}
          </select>
          <label>{tr('الشخصية الدبلوماسية')}</label>
          <select value={policy.personality} onChange={e => diplomacy.setForeignPolicy(countryId, { personality: e.target.value as DiplomaticPersonality })}>
            {(['cooperative','neutral','cautious','pragmatic','regionalist','economic','isolationist','multilateralist','competitive'] as DiplomaticPersonality[]).map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
      </section>
      <section className="card">
        <h2>{tr('المفاوضات الدبلوماسية')}</h2>
        <CountrySelect value={target} placeholder={tr('اختر دولة')} onChange={(id) => { setTarget(id); setResult(''); }} options={countries.filter((c) => c.id !== countryId)} />
        {r && <>
          <p><b>{tr('العلاقة')}: <bdi>{r.score}</bdi></b> · {tr('الثقة')} <bdi>{r.trust}</bdi> · {tr('التعاون')} <bdi>{r.cooperation}</bdi> · {tr('التوتر')} <bdi>{r.tension}</bdi></p>
          <p>{tr('الحالة:')} {r.status} · {tr('التمثيل:')} {r.representation} · {tr('التوافق الاستراتيجي:')} <bdi>{r.strategicAlignment}</bdi></p>
          <div className="actions">
            <button disabled={!economy.get(countryId) || r.sanctionsBy.length > 0} onClick={() => say(diplomacy.mission(countryId, target))}>{tr('بعثة حسن نية')}</button>
            <button disabled={!economy.get(countryId)} onClick={() => setResult(diplomacy.setRepresentation(countryId, target, 'embassy') ? 'فُتحت السفارة وسُجلت كلفتها' : 'تعذّر فتح السفارة')}>{tr('فتح سفارة')}</button>
            <button onClick={agree}>{tr('اتفاقية تجارية')}</button>
            {(['nonAggression', 'alliance'] as Pact[]).map((p) => r.pacts.includes(p)
              ? <button key={p} onClick={() => { if (window.confirm(tr('نقض الاتفاق يضر بالعلاقة. متابعة؟'))) diplomacy.breakPact(countryId, target, p); }}>{tr('نقض')}: {tr(PACT_LABEL[p])}</button>
              : <button key={p} onClick={() => say(diplomacy.propose(countryId, target, p))}>{tr('اعرض')}: {tr(PACT_LABEL[p])} <small>(≥{THRESHOLD[p]})</small></button>)}
            {r.sanctionsBy.includes(countryId)
              ? <button onClick={() => diplomacy.lift(countryId, target)}>{tr('رفع العقوبات')}</button>
              : <button className="danger" onClick={() => { if (window.confirm(tr('العقوبات تلغي الاتفاقيات والتجارة مع هذه الدولة. متابعة؟'))) diplomacy.sanction(countryId, target); }}>{tr('فرض عقوبات')}</button>}
          </div>
          <div className="field-stack">
            <label>{tr('مقترح اتفاق جديد')}</label>
            <input value={proposalTitle} onChange={e => setProposalTitle(e.target.value)} maxLength={90} />
            <select value={proposalKind} onChange={e => setProposalKind(e.target.value as TreatyKind)}>
              {(['trade','economic','nonAggression','science','environment','infrastructure','culture','resourceSharing','borderCooperation','friendship'] as TreatyKind[]).map(k => <option key={k} value={k}>{k}</option>)}
            </select>
            <button disabled={!target || !proposalTitle.trim()} onClick={submitProposal}>{tr('إرسال المقترح للتفاوض')}</button>
          </div>
          {result && <p role="status">{tr(result)}</p>}
        </>}
      </section>
      <section className="card">
        <h2>{tr('المفاوضات الواردة والصادرة')}</h2>
        {!overview.negotiations.length && <p>{tr('لا توجد مفاوضات نشطة حالياً.')}</p>}
        {overview.negotiations.map(n => <div className="row-card" key={n.id}>
          <div><b>{n.title}</b><small>{name(n.proposer)} → {name(n.recipient)} · {tr('الجولة')} {n.round} · {n.status}</small><p>{n.explanation}</p></div>
          <div className="actions">
            {n.awaitingCountry === countryId && <button onClick={() => diplomacy.respondNegotiation(n.id, countryId, 'accept')}>{tr('قبول')}</button>}
            {n.awaitingCountry === countryId && <button onClick={() => diplomacy.respondNegotiation(n.id, countryId, 'reject')}>{tr('رفض')}</button>}
            {n.proposer === countryId && <button onClick={() => diplomacy.respondNegotiation(n.id, countryId, 'withdraw')}>{tr('سحب')}</button>}
          </div>
        </div>)}
      </section>
      <section className="card">
        <h2>{tr('المعاهدات والتحالفات والمنظمات')}</h2>
        {overview.treaties.map(t => <div className="row-card" key={t.id}><div><b>{t.name}</b><small>{t.kind} · {t.status} · {t.signatories.map(name).join('، ')}</small></div>{t.status === 'ratification' && t.signatories.includes(countryId) && <button onClick={() => diplomacy.ratifyTreaty(t.id, countryId)}>{tr('تصديق المعاهدة')}</button>}</div>)}
        {overview.alliances.map(a => <div className="row-card" key={a.id}><b>{a.name}</b><span>{a.category} · {a.members.length} {tr('أعضاء')} · {a.status}</span></div>)}
        {overview.organizations.map(o => <div className="row-card" key={o.id}><b>{o.name}</b><span>{o.category} · {o.members.length} {tr('أعضاء')} · {tr('بيانات')} {tr(o.provenance === 'scenario' ? 'سيناريو' : 'موثقة')}</span></div>)}
        <div className="field-stack"><label>{tr('تأسيس إطار تعاون')}</label><input value={allianceName} onChange={e => setAllianceName(e.target.value)} placeholder={tr('اسم الإطار')} maxLength={70} /><button disabled={!allianceName.trim()} onClick={formAlliance}>{tr('تأسيس إطار تعاون استراتيجي')}</button><label>{tr('تأسيس منظمة دولية سيناريوية')}</label><input value={organizationName} onChange={e => setOrganizationName(e.target.value)} placeholder={tr('اسم المنظمة')} maxLength={70} /><button disabled={!organizationName.trim()} onClick={formOrganization}>{tr('إنشاء منظمة')}</button></div>
      </section>
      <section className="card">
        <h2>{tr('النزاعات والعقوبات والمساعدات')}</h2>
        {overview.disputes.map(d => <div className="row-card" key={d.id}><div><b>{d.description}</b><span>{d.category} · {tr('الشدة')} {d.severity}/100 · {d.status}</span></div>{d.status !== 'resolved' && <button onClick={() => setResult(diplomacy.mediate(d.id, countryId, 'mediation', 50) ? 'سُجلت جلسة الوساطة. راجع نتيجة النزاع في السجل.' : 'تعذّر بدء الوساطة')}>{tr('عرض الوساطة')}</button>}</div>)}
        {overview.sanctions.map(s => <div className="row-card" key={s.id}><b>{name(s.issuer)} {tr('ضد')} {name(s.target)}</b><span>{s.kind} · {s.status} · {tr('الأثر الاقتصادي:')} {s.economicEffect}</span></div>)}
        {diplomacy.allAid(countryId).map(a => <div className="row-card" key={a.id}><div><b>{a.category}: {name(a.donor)} → {name(a.recipient)}</b><span>{tr('التسليم')} {a.deliveredInstallments}/{a.installments} · {a.delivered.toLocaleString()} / {a.commitment.toLocaleString()} SCU · {a.status}</span>{!!a.deliveries?.length && <small>{tr('آخر تحويل:')} {a.deliveries[a.deliveries.length - 1]!.date} · {a.deliveries[a.deliveries.length - 1]!.amount.toLocaleString()} SCU</small>}</div>{a.recipient === countryId && a.status === 'proposed' && <><button onClick={() => diplomacy.acceptAid(a.id, countryId, true)}>{tr('قبول المساعدة')}</button><button onClick={() => diplomacy.acceptAid(a.id, countryId, false)}>{tr('رفض')}</button></>}</div>)}
        <button onClick={() => setShowHistory(v => !v)}>{tr(showHistory ? 'إخفاء السجل' : 'عرض السجل الدبلوماسي')}</button>
        {showHistory && diplomacy.history(countryId).slice(-30).reverse().map(n => <div className="row-card" key={n.seq}><small>{n.date} · {n.detail ?? n.kind}</small></div>)}
      </section>
      <section className="card"><h2>{tr('قرارات الذكاء الاصطناعي الدبلوماسي')}</h2>{!overview.decisions.length && <p>{tr('لم تُسجل قرارات آلية بعد.')}</p>}{overview.decisions.map(d => <div className="row-card" key={d.id}><div><b>{name(d.country)} → {name(d.target)}</b><small>{d.type} · {d.date} · {tr('الهدف:')} {d.objective}</small><p>{d.explanation}</p><small>{tr('العوامل:')} {d.factors.join('، ')}</small></div></div>)}</section>
      <TerritoryPanel date={date} countryId={countryId} countries={countries} />
    </>
  );
}

export function ForeignRelations({ countryId, countries, onFocus }: { countryId: string; countries: CountryRef[]; onFocus(id: string): void }) {
  useSystems('diplomacy', 'trade');
  const { tr } = useLang();
  const partners = diplomacy.partners(countryId).sort((a, b) => b.score - a.score);
  const deals = trade.all().filter((d) => d.a === countryId || d.b === countryId);
  const find = (id: string) => countries.find((c) => c.id === id);
  const name = (id: string) => find(id)?.name ?? id;
  return (
    <section className="card">
      <h2>{tr('العلاقات الخارجية')}</h2>
      <p>{tr('التحالفات')}: {partners.filter((p) => p.pacts.includes('alliance')).length} · {tr('اتفاقيات تجارية')}: {deals.length} · {tr('عقوبات')}: {partners.filter((p) => p.sanctionsBy.length).length}</p>
      {!partners.length && !deals.length && <p>{tr('لا علاقات مسجلة بعد. ابدأ من قسم الدبلوماسية أو التجارة.')}</p>}
      {[...new Set([...partners.map((p) => p.other), ...deals.map((d) => (d.a === countryId ? d.b : d.a))])].map((id) => {
        const r = diplomacy.get(countryId, id);
        return <div className="row-card" key={id}>
          <button onClick={() => onFocus(id)}><CountryFlag code={find(id)?.code} name={name(id)} /> {name(id)}</button>
          <span>{tr('العلاقة')} <bdi>{r.score}</bdi>{r.pacts.map((p) => ` · ${tr(PACT_LABEL[p])}`)}{deals.some((d) => d.a === id || d.b === id) && ` · ${tr('تجارة')}`}{r.sanctionsBy.length > 0 && ` · ${tr('عقوبات')}`}</span>
        </div>;
      })}
    </section>
  );
}
