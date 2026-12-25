import { economy, unemploymentRate } from '../economy/EconomySystem';
import { constitutionOf } from './constitution';
import { allocateHighestAverages, clamp, ideologyDistance, seededUnit, type Crisis, type CrisisResponse, type CrisisType, type Governance, type PoliticalRegion, type PoliticalState } from './model';

export const governanceOf = (s: PoliticalState): Governance => s.governance ?? { transparency: 50, enforcement: 50, cases: [] };
const ensure = (s: PoliticalState) => (s.governance ??= governanceOf(s));
const note = (s: PoliticalState, day: number, date: string, type: string, severity: number, cause: string, description: string) => {
  s.events.push({ id: `${s.countryId}:gov:${day}:${type}:${s.events.length}`, day, date, type, severity, cause, description });
  s.events = s.events.slice(-100);
};
/** Charges a real cost (share of monthly GDP) to the economy. False, with no change, if there is no economy. */
const pay = (s: PoliticalState, share: number, effects: { socialSpend?: number } = {}) => economy.applyPolicyEffects(s.countryId, effects, share);

// ---- Corruption ----
export function reform(s: PoliticalState, kind: 'transparency' | 'enforcement' | 'judiciary' | 'procurement', day: number, date: string): boolean {
  if ((governanceOf(s)[kind] ?? 50) >= 100 || !pay(s, 0.001)) return false;
  const g = ensure(s); g[kind] = clamp((g[kind] ?? 50) + 8);
  note(s, day, date, 'anti_corruption_reform', 10, 'قرار حكومي', { transparency: 'إصلاح للشفافية.', enforcement: 'تعزيز إنفاذ مكافحة الفساد.', judiciary: 'تعزيز استقلال القضاء.', procurement: 'إصلاح الصفقات العمومية.' }[kind]);
  return true;
}
/** One open case per ministry. It is decided after 90 days. */
export function investigate(s: PoliticalState, portfolio: string, day: number): boolean {
  const g = ensure(s);
  if (!s.cabinet.some(m => m.portfolio === portfolio) || g.cases.some(c => c.portfolio === portfolio && c.status === 'open')) return false;
  g.cases = [...g.cases, { id: `${s.countryId}:case:${day}:${portfolio}`, openedDay: day, portfolio, status: 'open' as const }].slice(-30);
  return true;
}
function corruptionMonth(s: PoliticalState, day: number, date: string) {
  const g = governanceOf(s);
  // Perceived corruption drifts 5% a month towards a target set by institutions.
  const target = clamp(80 - g.transparency * 0.25 - g.enforcement * 0.25 - (g.judiciary ?? 50) * 0.1 - (g.procurement ?? 50) * 0.1 - s.government.institutionalStrength * 0.2);
  s.opinion.corruption = clamp(s.opinion.corruption + (target - s.opinion.corruption) * 0.05);
  s.opinion.institutionalTrust = clamp(s.opinion.institutionalTrust + (100 - s.opinion.corruption - s.opinion.institutionalTrust) * 0.02);
  s.government.effectiveness = clamp(s.government.effectiveness - (s.opinion.corruption - 35) * 0.005);
  for (const c of s.governance?.cases ?? []) {
    if (c.status !== 'open' || day - c.openedDay < 90) continue;
    // Chance of confirmation rises with perceived corruption and enforcement; deterministic per case.
    c.status = seededUnit(c.id) < (s.opinion.corruption / 100) * (0.5 + g.enforcement / 100) ? 'confirmed' : 'cleared';
    if (c.status !== 'confirmed') continue;
    const minister = s.cabinet.find(m => m.portfolio === c.portfolio);
    const party = s.parties.find(p => p.id === minister?.partyId);
    if (party) party.publicTrust = clamp(party.publicTrust - 8);
    if (minister) { minister.name = ''; minister.partyId = null; minister.capacity = 25; minister.publicRating = 30; }
    s.government.approval = clamp(s.government.approval - 3);
    note(s, day, date, 'corruption_scandal', 55, `تحقيق في وزارة ${c.portfolio}`, 'ثبتت المخالفة وغادر الوزير منصبه.');
  }
}

// ---- Crises ----
const RESPONSES: Record<CrisisResponse, { relief: number; cost: number; social?: number }> = { negotiate: { relief: 20, cost: 0.0005 }, concessions: { relief: 45, cost: 0, social: 0.005 }, ignore: { relief: 0, cost: 0 } };
/** At most one response per crisis per day. */
export function respond(s: PoliticalState, crisisId: string, response: CrisisResponse, day: number, date: string): boolean {
  const c = s.crises?.find(x => x.id === crisisId && x.status === 'open');
  if (!c || c.lastResponseDay === day) return false;
  const r = RESPONSES[response];
  if (response === 'ignore') { c.severity = clamp(c.severity + 10); s.government.approval = clamp(s.government.approval - 2); }
  else {
    if (!pay(s, r.cost, r.social ? { socialSpend: r.social } : {})) return false;
    c.severity = clamp(c.severity - r.relief);
    s.stability.socialTension = clamp(s.stability.socialTension - r.relief * 0.2);
    const region = s.regions.find(x => x.id === c.regionId);
    if (region) { region.tension = clamp(region.tension - r.relief * 0.5); if (region.government) region.government.relation = clamp(region.government.relation + r.relief * 0.5); }
    if (c.severity <= 20) { c.status = 'resolved'; c.resolution = response; }
  }
  c.lastResponseDay = day;
  note(s, day, date, 'crisis_response', c.severity, c.cause, `رد الحكومة: ${response}`);
  return true;
}
function conditions(s: PoliticalState, day: number): Array<{ type: CrisisType; severity: number; cause: string; regionId?: string }> {
  const e = economy.get(s.countryId), found: Array<{ type: CrisisType; severity: number; cause: string; regionId?: string }> = [];
  if (e && unemploymentRate(e) > 0.12 && s.stability.socialTension > 55) found.push({ type: 'general_strike', severity: 60, cause: 'بطالة فوق 12% وتوتر اجتماعي' });
  if (s.stability.unrestPressure > 55) found.push({ type: 'public_demonstrations', severity: clamp(s.stability.unrestPressure), cause: 'ضغط اضطراب مرتفع' });
  const seats = s.parties.filter(p => s.government.coalition.includes(p.id)).reduce((a, p) => a + p.seats, 0);
  if (!['military', 'absolute_monarchy', 'one_party'].includes(s.government.type) && seats <= s.legislature.totalSeats / 2) found.push({ type: 'parliamentary_deadlock', severity: 45, cause: 'الحكومة بلا أغلبية' });
  const region = s.regions.find(r => r.tension > 60 || (r.government?.relation ?? 100) < 35);
  if (region) found.push({ type: 'regional_conflict', severity: 50, cause: `توتر مع ${region.name}`, regionId: region.id });
  const vote = [...s.elections].reverse().find(x => x.type === 'parliamentary' || x.type === 'presidential');
  if (vote && day - vote.day <= 90 && s.opinion.institutionalTrust < 60) {
    const [first = 0, second = 0] = Object.values((vote.rounds?.[1] ?? vote).results).sort((a, b) => b - a);
    if (first - second < 3) found.push({ type: 'electoral_dispute', severity: 55, cause: `فارق ${(first - second).toFixed(1)} نقطة وثقة ضعيفة بالمؤسسات` });
  }
  const amended = s.laws.some(l => l.amends && l.status === 'active' && day - (l.implementationDay ?? 0) <= 90);
  const decreed = s.events.some(x => x.type === 'emergency_procedure' && day - x.day <= 90);
  const opposition = s.parties.filter(p => s.government.opposition.includes(p.id)).reduce((a, p) => a + p.seats, 0);
  if ((amended && opposition >= s.legislature.totalSeats / 3) || (decreed && s.government.institutionalStrength < 60)) found.push({ type: 'constitutional_dispute', severity: 50, cause: amended ? 'تعديل دستوري ترفضه معارضة قوية' : 'إجراء استعجالي مع مؤسسات ضعيفة' });
  return found;
}
/** Opens a crisis only from a real condition (one per type, no new one within 180 days) and closes it when the condition ends. */
function crisisMonth(s: PoliticalState, day: number, date: string) {
  const now = conditions(s, day), list: Crisis[] = s.crises ?? [];
  for (const c of list) {
    if (c.status !== 'open') continue;
    if (!now.some(x => x.type === c.type)) { c.status = 'resolved'; c.resolution = 'conditions_ended'; }
    else s.government.approval = clamp(s.government.approval - c.severity * 0.005);
  }
  for (const x of now) {
    if (list.some(c => c.type === x.type && (c.status === 'open' || day - c.day < 180))) continue;
    list.push({ id: `${s.countryId}:crisis:${day}:${x.type}`, day, status: 'open', ...x });
    note(s, day, date, x.type, x.severity, x.cause, 'بدأت أزمة تتطلب رداً.');
  }
  if (list.length) s.crises = list.slice(-40);
}
/** Court or recount ruling for a dispute. Independent courts (60+) always settle it; otherwise it may fail, deterministically. */
export function judicialReview(s: PoliticalState, crisisId: string, day: number, date: string): boolean {
  const c = s.crises?.find(x => x.id === crisisId && x.status === 'open' && (x.type === 'electoral_dispute' || x.type === 'constitutional_dispute'));
  if (!c || c.lastResponseDay === day) return false;
  const independence = governanceOf(s).judiciary ?? 50;
  c.lastResponseDay = day;
  if (independence >= 60 || seededUnit(c.id) < independence / 100) {
    c.status = 'resolved'; c.resolution = 'court_ruling';
    s.government.legitimacy = clamp(s.government.legitimacy + 2);
    c.ruling = c.type === 'electoral_dispute' ? electoralRuling(s, c, day) : constitutionalRuling(s, day);
    note(s, day, date, 'court_ruling', 20, c.cause, `حكم القضاء: ${RULINGS[c.ruling]}`);
  } else {
    s.government.legitimacy = clamp(s.government.legitimacy - 4);
    s.opinion.institutionalTrust = clamp(s.opinion.institutionalTrust - 4);
    note(s, day, date, 'court_ruling', 55, c.cause, 'رُفض الحكم وبقي النزاع مفتوحاً.');
  }
  return true;
}
export const RULINGS = { upheld: 'تثبيت النتيجة', recount: 'إعادة فرز وتثبيت', new_election: 'إلغاء وانتخابات جديدة خلال 90 يوماً', annulled: 'إلغاء التعديل المطعون فيه' };
/** Under 1 point: new election. Under 2 points: recount. Otherwise the result stands. */
function electoralRuling(s: PoliticalState, c: Crisis, day: number): NonNullable<Crisis['ruling']> {
  const vote = [...s.elections].reverse().find(x => (x.type === 'parliamentary' || x.type === 'presidential') && x.day <= c.day);
  const [first = 0, second = 0] = vote ? Object.values((vote.rounds?.[1] ?? vote).results).sort((a, b) => b - a) : [];
  if (vote && first - second < 1) { s.government.nextElectionDay = Math.min(s.government.nextElectionDay, day + 90); return 'new_election'; }
  return first - second < 2 ? 'recount' : 'upheld';
}
/** An amendment to a rule is annulled when institutions are weak enough that its safeguards are in doubt. */
function constitutionalRuling(s: PoliticalState, day: number): NonNullable<Crisis['ruling']> {
  const law = [...s.laws].reverse().find(l => l.amends && l.status === 'active' && day - (l.implementationDay ?? 0) <= 180);
  if (!law?.amends || s.government.institutionalStrength >= 70 || (governanceOf(s).judiciary ?? 50) < 55) return 'upheld';
  s.constitution = { ...s.constitution, [law.amends.rule]: !law.amends.value };
  law.status = 'repealed';
  return 'annulled';
}
/** One appeal against a rejected ruling, after 30 days, with stronger odds. */
export function appeal(s: PoliticalState, crisisId: string, day: number, date: string): boolean {
  const c = s.crises?.find(x => x.id === crisisId && x.status === 'open' && (x.type === 'electoral_dispute' || x.type === 'constitutional_dispute'));
  if (!c || c.appealed || c.lastResponseDay === undefined || day - c.lastResponseDay < 30) return false;
  c.appealed = true; c.lastResponseDay = day;
  if (seededUnit(`${c.id}:appeal`) >= (governanceOf(s).judiciary ?? 50) / 100 + 0.2) { note(s, day, date, 'appeal', 45, c.cause, 'رُفض الاستئناف.'); return true; }
  c.status = 'resolved'; c.resolution = 'appeal';
  c.ruling = c.type === 'electoral_dispute' ? electoralRuling(s, c, day) : constitutionalRuling(s, day);
  note(s, day, date, 'appeal', 20, c.cause, `حكم الاستئناف: ${RULINGS[c.ruling]}`);
  return true;
}
export function governanceMonth(s: PoliticalState, day: number, date: string) { corruptionMonth(s, day, date); crisisMonth(s, day, date); }

// ---- Regional governments ----
const allowed = (s: PoliticalState, r: PoliticalRegion) => !['military', 'absolute_monarchy'].includes(s.government.type) && (constitutionOf(s).regionalGovernments || r.autonomy >= 40);
export function regionalElection(s: PoliticalState, regionId: string, day: number, date: string): boolean {
  const r = s.regions.find(x => x.id === regionId);
  if (!r || !allowed(s, r) || r.government?.lastElectionDay === day) return false;
  const votes = Object.fromEntries(s.parties.map(p => [p.id, p.popularity * (p.regionalSupport[r.id] ?? 50)]));
  const seats = allocateHighestAverages(votes, 25, 'dhondt');
  const winner = [...s.parties].sort((a, b) => seats[b.id]! - seats[a.id]! || a.id.localeCompare(b.id))[0]!;
  const lead = s.parties.find(p => s.government.coalition.includes(p.id));
  const relation = s.government.coalition.includes(winner.id) ? 80 : clamp(70 - (lead ? ideologyDistance(winner.ideology, lead.ideology) : 0.5) * 100);
  r.government = { partyId: winner.id, executive: winner.leader, seats, relation, policies: r.government?.policies ?? 0, lastElectionDay: day };
  const total = Object.values(votes).reduce((a, b) => a + b, 0) || 1;
  s.elections.push({ id: `${s.countryId}:regional:${day}:${regionId}`, type: 'regional', day, date, turnout: clamp(45 + r.approval * 0.2), winnerPartyId: winner.id, results: Object.fromEntries(Object.entries(votes).map(([k, v]) => [k, v / total * 100])), seats, system: 'proportional', method: 'dhondt', completed: true });
  return true;
}
export function grantRegion(s: PoliticalState, regionId: string): boolean {
  const r = s.regions.find(x => x.id === regionId);
  if (!r?.government || !pay(s, 0.001)) return false;
  r.approval = clamp(r.approval + 4); r.tension = clamp(r.tension - 5); r.government.relation = clamp(r.government.relation + 8);
  return true;
}
export function negotiateAutonomy(s: PoliticalState, regionId: string, delta: number): boolean {
  const r = s.regions.find(x => x.id === regionId);
  if (!r?.government || !Number.isFinite(delta) || !delta || Math.abs(delta) > 20) return false;
  r.autonomy = clamp(r.autonomy + delta);
  r.government.relation = clamp(r.government.relation + delta); r.tension = clamp(r.tension - delta * 0.5);
  return true;
}
/** Needs autonomy 40+ and a regional majority for the executive's party. */
export function regionalPolicy(s: PoliticalState, regionId: string): boolean {
  const r = s.regions.find(x => x.id === regionId), g = r?.government;
  if (!r || !g || r.autonomy < 40 || (g.seats[g.partyId] ?? 0) <= 12 || !pay(s, 0.0005)) return false;
  g.policies++; r.approval = clamp(r.approval + 3);
  return true;
}
