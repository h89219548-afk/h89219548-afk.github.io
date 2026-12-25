import { useLang } from '../../i18n';
import { useState } from 'react';
import { economy } from '../../systems/economy/EconomySystem';
import { politics } from '../../systems/politics/PoliticalSystem';
import { chamberOrg } from '../../systems/politics/chambers';
import { electoralData } from '../../systems/politics/electoral';
import { members, regionShares, segments } from '../../systems/politics/estimates';
import type { PoliticalState } from '../../systems/politics/model';

export function EstimatesPanel({ s }: { s: PoliticalState }) {
  const { tr } = useLang();
  const [show, setShow] = useState(false);
  const e = economy.get(s.countryId), shares = regionShares(s, e?.regionWeights);
  const budget = (key: 'educationSpend' | 'healthSpend' | 'socialSpend' | 'infrastructureSpend') => { if (!politics.proposeBudget(s.countryId, { [key]: 0.005 })) alert(tr("يوجد قانون مالية قيد الدراسة أو النظام لا يسمح.")); };
  return <>
    <details><summary>{tr("فئات السكان (تقدير مولّد)")}</summary>
      <p><small>{tr("أرقام تقريبية للمحاكاة وليست بيانات حقيقية. مزاج هذه الفئات ومصالحها يؤثر في نتائج الانتخابات.")}</small></p>
      {segments(s, e).map(x => <p key={x.id}>{tr(x.label)} · {Math.round(x.share * 100)}{tr("% من السكان · موافقة")} {Math.round(x.approval)}%</p>)}
      {s.regions.map(r => <p key={r.id}><small>{r.name}{tr(": حصة سكانية تقديرية")} {(shares[r.id]! * 100).toFixed(1)}%</small></p>)}
    </details>
    <details onToggle={ev => setShow(ev.currentTarget.open)}><summary>{tr("أعضاء البرلمان ولجانه (أسماء خيالية)")}</summary>
      {show && s.legislature.committees.map(c => { const list = members(s).filter(m => m.committee === c); return <details key={c}><summary>{tr(c)} · {list.length}</summary>{list.map(m => <p key={m.id}>{tr(m.name)} · {s.parties.find(p => p.id === m.partyId)?.shortName}</p>)}</details>; })}
    </details>
    <details><summary>{tr("رؤساء الغرف ولجانها (أسماء خيالية)")}</summary>
      {(s.legislature.chambers === 2 ? ['lower', 'upper'] as const : ['lower'] as const).map(c => {
        const seats = c === 'lower' ? Object.fromEntries(s.parties.map(p => [p.id, p.seats])) : s.legislature.upperSeatsByParty;
        if (!seats) return <p key={c}>{tr("الغرفة الثانية: تتشكل عند أول تصويت.")}</p>;
        const org = chamberOrg(s, c, seats), party = (pid: string) => s.parties.find(p => p.id === pid)?.shortName;
        return <div key={c}><h4>{c === 'lower' ? tr("الغرفة الأولى") : tr("الغرفة الثانية")}{tr(": الرئيس")} {tr(org.president)} ({party(org.presidentPartyId)})</h4>{org.committees.map(k => <p key={k.name}>{tr(k.name)}: {tr(k.chair)} ({party(k.partyId)})</p>)}</div>;
      })}
    </details>
    <p><small>{electoralData(s.countryId) ? `${tr("بيانات انتخابية مستوردة:")} ${electoralData(s.countryId)!.source} (${electoralData(s.countryId)!.date})` : tr("لا توجد بيانات دوائر وسكان أقاليم حقيقية: تُستعمل تقديرات مولدة.")}</small></p>
    <details><summary>{tr("قانون المالية")}</summary>
      <button onClick={() => budget('educationSpend')}>{tr("+0.5% تعليم")}</button><button onClick={() => budget('healthSpend')}>{tr("+0.5% صحة")}</button><button onClick={() => budget('socialSpend')}>{tr("+0.5% حماية اجتماعية")}</button><button onClick={() => budget('infrastructureSpend')}>{tr("+0.5% بنية تحتية")}</button>
      <p><small>{tr("يُطرح في «القوانين والسياسات» ويمر بمراحل البرلمان.")}</small></p>
    </details>
  </>;
}
