import type { GameSystem, SystemScope } from '../../core/types/system';

declare module '../../core/events/gameEvents' {
  interface GameEvents {
    'diplomacy:event': { id: string; a: string; b: string; kind: DiplomaticNotice['kind']; date: string; detail?: string };
  }
}
import type { ClockSnapshot } from '../../core/time/GameClock';
import { economy } from '../economy/EconomySystem';
import { trade } from '../trade/TradeSystem';

export type Pact = 'nonAggression' | 'alliance';
export type RelationStatus = 'excellent' | 'friendly' | 'cooperative' | 'neutral' | 'cautious' | 'tense' | 'hostile' | 'severed';
export type ForeignPolicyOrientation = 'neutralism' | 'nonAlignment' | 'regionalCooperation' | 'internationalCooperation' | 'economicDiplomacy' | 'strategicPartnerships' | 'defensiveDiplomacy' | 'influence' | 'isolationism' | 'multilateralism' | 'greatPowerCompetition' | 'regionalLeadership';
export type DiplomaticPersonality = 'cooperative' | 'neutral' | 'cautious' | 'pragmatic' | 'regionalist' | 'economic' | 'isolationist' | 'multilateralist' | 'competitive';
export type TreatyKind = 'trade' | 'economic' | 'nonAggression' | 'defenseCooperation' | 'security' | 'science' | 'environment' | 'infrastructure' | 'culture' | 'resourceSharing' | 'borderCooperation' | 'friendship';
export type TreatyStatus = 'proposal' | 'negotiation' | 'agreed' | 'signed' | 'ratification' | 'active' | 'amended' | 'suspended' | 'violated' | 'expired' | 'terminated';
export type SanctionKind = 'diplomatic' | 'trade' | 'import' | 'export' | 'financial' | 'travel' | 'armsEmbargoRecord' | 'targeted' | 'multilateral';
export type DisputeKind = 'territorial' | 'border' | 'maritime' | 'trade' | 'treatyViolation' | 'incident' | 'resource' | 'environmental' | 'recognition' | 'political';
export type AidKind = 'development' | 'humanitarian' | 'infrastructure' | 'technical' | 'education' | 'healthcare' | 'agriculture' | 'reconstruction';
export type NegotiationStatus = 'open' | 'counteroffer' | 'accepted' | 'rejected' | 'withdrawn' | 'expired';
export type DiplomaticActionType = 'relations' | 'meeting' | 'delegation' | 'recallAmbassador' | 'expelDiplomats' | 'protest' | 'warning' | 'requestExplanation' | 'offerMediation' | 'requestMediation' | 'cooperation' | 'economicAssistance' | 'requestAssistance' | 'resolutionSupport' | 'condemnation' | 'recognition' | 'suspendRelations' | 'restoreRelations';

export interface Relation {
  score: number; pacts: Pact[]; sanctionsBy: string[];
  trust: number; cooperation: number; tension: number; strategicAlignment: number;
  economicCooperation: number; politicalCompatibility: number; militaryCooperation: boolean;
  status: RelationStatus; representation: 'none' | 'chargé' | 'embassy' | 'severed';
  source: 'scenario' | 'simulation'; updatedAt: string;
}
export interface ForeignPolicy { orientation: ForeignPolicyOrientation; personality: DiplomaticPersonality; objectives: string[]; priority: number; lastReviewedDay: number }
export interface DiplomaticAction { id: string; initiator: string; target: string; type: DiplomaticActionType; date: string; cost: number; outcome: 'accepted' | 'rejected' | 'pending' | 'unavailable'; explanation: string; effects: string[] }
export interface NegotiationTerm { kind: TreatyKind | 'aid' | 'marketAccess' | 'tariff' | 'mediation'; value: number | string; description: string }
export interface Negotiation { id: string; proposer: string; recipient: string; awaitingCountry: string; title: string; terms: NegotiationTerm[]; status: NegotiationStatus; round: number; deadlineDay: number; createdDate: string; updatedDate: string; lastEvaluatedDay?: number; explanation: string; history: string[] }
export interface Treaty { id: string; name: string; description: string; kind: TreatyKind; signatories: string[]; ratifiedBy: string[]; ratificationRequired: boolean; terms: NegotiationTerm[]; obligations: string[]; benefits: string[]; status: TreatyStatus; proposedDate: string; effectiveDate?: string; expiryDay?: number; createdDay: number; history: string[] }
export interface Alliance { id: string; name: string; category: 'political' | 'economic' | 'strategic' | 'defensive' | 'regional' | 'mutualAssistance'; members: string[]; charter: string; objectives: string[]; leader: string; status: 'active' | 'suspended' | 'dissolved'; createdDate: string; }
export interface InternationalOrganization { id: string; name: string; category: 'global' | 'regional' | 'economic' | 'political' | 'environmental' | 'scientific' | 'security'; description: string; members: string[]; observers: string[]; leadership: string; charter: string; voting: 'consensus' | 'simpleMajority' | 'twoThirds'; resolutions: Array<{ id: string; title: string; votes: Record<string, boolean>; adopted: boolean; date: string }>; provenance: 'verified' | 'scenario'; }
export interface SanctionsPackage { id: string; issuer: string; target: string; kind: SanctionKind; scope: string; startDate: string; reviewDay: number; durationDays?: number; conditions: string[]; exemptions: string[]; status: 'proposed' | 'active' | 'review' | 'lifted'; economicEffect: 'pending' | 'tradeBlocked' | 'notApplicable'; }
export interface Dispute { id: string; countries: string[]; category: DisputeKind; description: string; originDate: string; severity: number; status: 'open' | 'negotiating' | 'mediation' | 'arbitration' | 'resolved' | 'unresolved'; positions: Record<string, string>; history: string[]; }
export interface AidDelivery { day: number; date: string; amount: number; installment: number }
export interface AidProgram { id: string; donor: string; recipient: string; category: AidKind; commitment: number; delivered: number; installments: number; deliveredInstallments: number; nextDeliveryDay: number; conditions: string[]; status: 'proposed' | 'active' | 'completed' | 'rejected' | 'cancelled'; results: string[]; deliveries?: AidDelivery[]; }
export interface DiplomaticMission { id: string; sender: string; host: string; type: 'embassy' | 'consulate' | 'mission'; head?: string; staff: number; annualCostShare: number; status: 'active' | 'recalled' | 'closed'; effectiveness: number; }
export interface AIDecision { id: string; country: string; target: string; type: string; factors: string[]; objective: string; outcome: string; explanation: string; date: string }
export interface DiplomaticNotice { seq: number; a: string; b: string; kind: 'mission' | 'signed' | 'refused' | 'broken' | 'sanction' | 'lifted' | 'action' | 'treaty' | 'alliance' | 'organization' | 'dispute' | 'mediation' | 'aid' | 'ai'; pact?: Pact; date?: string; detail?: string }

/** Scenario thresholds are tunable; all scenario baselines are explicitly labelled as such. */
export const THRESHOLD: Record<Pact, number> = { nonAggression: 10, alliance: 50 };
const MISSION_COST = 0.0005;
const clamp = (v: number, lo = -100, hi = 100) => Math.max(lo, Math.min(hi, v));
const key = (a: string, b: string) => [a, b].sort().join('|');
const uid = (prefix: string, n: number) => `${prefix}-${n.toString(36)}`;
const defaultRelation = (date = 'scenario-baseline'): Relation => ({ score: 0, pacts: [], sanctionsBy: [], trust: 50, cooperation: 0, tension: 0, strategicAlignment: 0, economicCooperation: 0, politicalCompatibility: 0, militaryCooperation: false, status: 'neutral', representation: 'none', source: 'scenario', updatedAt: date });
const statusFor = (r: Relation): RelationStatus => r.status === 'severed' ? 'severed' : r.tension >= 75 || r.score <= -70 ? 'hostile' : r.tension >= 55 || r.score <= -40 ? 'tense' : r.tension >= 35 || r.score <= -20 ? 'cautious' : r.score >= 75 ? 'excellent' : r.score >= 50 ? 'friendly' : r.cooperation >= 35 ? 'cooperative' : 'neutral';

interface DiplomacyStateV2 {
  version: 2; relations: Record<string, Relation>; notices: DiplomaticNotice[]; countries: string[]; policies: Record<string, ForeignPolicy>;
  actions: DiplomaticAction[]; negotiations: Negotiation[]; treaties: Treaty[]; alliances: Alliance[]; organizations: InternationalOrganization[];
  sanctions: SanctionsPackage[]; disputes: Dispute[]; aid: AidProgram[]; missions: DiplomaticMission[]; aiDecisions: AIDecision[];
  playerCountryId: string | null; day: number; date: string; sequence: number;
}

export class DiplomacySystem implements GameSystem {
  readonly id = 'diplomacy'; readonly interval = 1;
  private relations: Record<string, Relation> = {}; private notices: DiplomaticNotice[] = []; private countries: string[] = [];
  private policies: Record<string, ForeignPolicy> = {}; private actions: DiplomaticAction[] = []; private negotiations: Negotiation[] = [];
  private treaties: Treaty[] = []; private alliances: Alliance[] = []; private organizations: InternationalOrganization[] = [];
  private sanctions: SanctionsPackage[] = []; private disputes: Dispute[] = []; private aid: AidProgram[] = []; private missions: DiplomaticMission[] = [];
  private aiDecisions: AIDecision[] = []; private playerCountryId: string | null = null; private day = 0; private date = '0001-01-01'; private sequence = 0;
  private version = 0; private listeners = new Set<() => void>(); private events?: SystemScope['events'];

  init(ctx: SystemScope) { this.events = ctx.events; trade.blocked = (a, b) => this.sanctioned(a, b); }
  dispose() { this.events = undefined; this.resetState(); }
  resetState() { this.relations = {}; this.notices = []; this.countries = []; this.policies = {}; this.actions = []; this.negotiations = []; this.treaties = []; this.alliances = []; this.organizations = []; this.sanctions = []; this.disputes = []; this.aid = []; this.missions = []; this.aiDecisions = []; this.playerCountryId = null; this.day = 0; this.sequence = 0; this.changed(); }

  initializeCountries(ids: string[], date = 'scenario-baseline') {
    trade.blocked = (a, b) => this.sanctioned(a, b);
    this.countries = [...new Set(ids.filter(Boolean))].sort();
    for (const id of this.countries) this.policies[id] ??= this.makePolicy(id);
    // Relationships are materialized lazily to avoid a dense N² table at startup.
    for (const [pair] of Object.entries(this.relations)) if (!this.countries.includes(pair.split('|')[0]!) || !this.countries.includes(pair.split('|')[1]!)) delete this.relations[pair];
    if (date !== 'scenario-baseline') this.date = date;
    this.changed();
  }
  setPlayerCountry(id: string | null) { this.playerCountryId = id; }
  private makePolicy(id: string): ForeignPolicy {
    const n = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const orientations: ForeignPolicyOrientation[] = ['neutralism','nonAlignment','regionalCooperation','internationalCooperation','economicDiplomacy','strategicPartnerships','defensiveDiplomacy','influence','isolationism','multilateralism','greatPowerCompetition','regionalLeadership'];
    const personalities: DiplomaticPersonality[] = ['cooperative','neutral','cautious','pragmatic','regionalist','economic','isolationist','multilateralist','competitive'];
    return { orientation: orientations[n % orientations.length]!, personality: personalities[(n >>> 4) % personalities.length]!, objectives: ['maintain_stability','expand_partnerships'], priority: 50 + (n % 30), lastReviewedDay: 0 };
  }
  setForeignPolicy(id: string, policy: Partial<ForeignPolicy>) {
    if (!this.countries.includes(id)) return false;
    const current = this.policies[id] ?? this.makePolicy(id);
    const next = { ...current, ...policy, objectives: policy.objectives ? [...new Set(policy.objectives)] : current.objectives };
    if (!Number.isFinite(next.priority) || next.priority < 0 || next.priority > 100) return false;
    this.policies[id] = next; this.changed(); return true;
  }
  foreignPolicy(id: string) { return structuredClone(this.policies[id] ?? this.makePolicy(id)); }
  get(a: string, b: string): Relation { return structuredClone(this.relations[key(a, b)] ?? defaultRelation(this.date)); }
  partners(id: string) { return Object.entries(this.relations).filter(([k]) => k.split('|').includes(id)).map(([k, r]) => ({ other: k.split('|').find(x => x !== id)!, ...structuredClone(r) })); }
  log(): readonly DiplomaticNotice[] { return this.notices; }
  history(countryId?: string) { return this.notices.filter(n => !countryId || n.a === countryId || n.b === countryId); }
  allActions(countryId?: string) { return this.actions.filter(a => !countryId || a.initiator === countryId || a.target === countryId); }
  allNegotiations(countryId?: string) { return this.negotiations.filter(n => !countryId || n.proposer === countryId || n.recipient === countryId); }
  allTreaties(countryId?: string) { return this.treaties.filter(t => !countryId || t.signatories.includes(countryId)); }
  allAlliances(countryId?: string) { return this.alliances.filter(a => !countryId || a.members.includes(countryId)); }
  allOrganizations(countryId?: string) { return this.organizations.filter(o => !countryId || o.members.includes(countryId) || o.observers.includes(countryId)); }
  allSanctions(countryId?: string) { return this.sanctions.filter(s => !countryId || s.issuer === countryId || s.target === countryId); }
  allDisputes(countryId?: string) { return this.disputes.filter(d => !countryId || d.countries.includes(countryId)); }
  allAid(countryId?: string) { return this.aid.filter(a => !countryId || a.donor === countryId || a.recipient === countryId); }
  allMissions(countryId?: string) { return this.missions.filter(m => !countryId || m.sender === countryId || m.host === countryId); }
  decisions(countryId?: string) { return this.aiDecisions.filter(d => !countryId || d.country === countryId || d.target === countryId); }
  sanctioned(a: string, b: string) { const relation=this.get(a,b); return relation.sanctionsBy.length>0 || this.sanctions.some(s => s.status === 'active' && ((s.target===b&&s.issuer===a)||(s.target===a&&s.issuer===b)) && ['trade','import','export','financial','multilateral'].includes(s.kind)); }
  peaceful(a: string, b: string) { return this.get(a, b).pacts.length > 0 || this.treaties.some(t => t.status === 'active' && t.kind === 'nonAggression' && t.signatories.includes(a) && t.signatories.includes(b)); }
  private edit(a: string, b: string, change: (r: Relation) => void, cause: string) {
    if (a === b || !a || !b) return false;
    const r = this.get(a, b); change(r); r.score = clamp(r.score); r.trust = clamp(r.trust, 0, 100); r.cooperation = clamp(r.cooperation, 0, 100); r.tension = clamp(r.tension, 0, 100); r.strategicAlignment = clamp(r.strategicAlignment); r.economicCooperation = clamp(r.economicCooperation, 0, 100); r.politicalCompatibility = clamp(r.politicalCompatibility); r.status = statusFor(r); r.source = 'simulation'; r.updatedAt = this.date;
    this.relations[key(a, b)] = r; this.note(a, b, 'action', undefined, cause); return true;
  }
  private note(a: string, b: string, kind: DiplomaticNotice['kind'], pact?: Pact, detail?: string) {
    const seq=++this.sequence;this.notices = [...this.notices, { seq, a, b, kind, pact, date: this.date, detail }].slice(-2000);this.events?.emit('diplomacy:event',{id:uid('evt',seq),a,b,kind,date:this.date,detail});this.changed();
  }
  private action(a: string, b: string, type: DiplomaticActionType, outcome: DiplomaticAction['outcome'], explanation: string, cost = 0, effects: string[] = []) {
    const record: DiplomaticAction = { id: uid('act', ++this.sequence), initiator: a, target: b, type, date: this.date, cost, outcome, explanation, effects };
    this.actions = [...this.actions, record].slice(-3000); this.note(a, b, 'action', undefined, `${type}: ${explanation}`); return record;
  }
  mission(a: string, b: string): 'accepted' | 'rejected' | 'unavailable' {
    if (a === b || this.sanctioned(a, b) || !economy.charge(a, MISSION_COST)) return 'unavailable';
    this.edit(a, b, r => { r.score += 12; r.trust += 5; r.cooperation += 8; r.representation = 'chargé'; }, 'Goodwill mission improved trust and cooperation');
    this.action(a, b, 'delegation', 'accepted', 'A goodwill delegation was funded and delivered.', MISSION_COST, ['trust +5','cooperation +8']); return 'accepted';
  }
  propose(a: string, b: string, pact: Pact): 'accepted' | 'rejected' | 'unavailable' {
    const now = this.get(a, b);
    if (a === b || now.pacts.includes(pact) || now.sanctionsBy.length) return 'unavailable';
    if (now.score < THRESHOLD[pact]) { this.action(a,b,'cooperation','rejected',`Relationship score ${now.score} is below ${THRESHOLD[pact]}.`); return 'rejected'; }
    this.edit(a, b, r => { r.pacts = [...r.pacts, pact]; r.score += 5; r.trust += 4; r.cooperation += 12; if (pact === 'alliance') r.militaryCooperation = true; }, `Signed ${pact} pact`);
    this.action(a,b,'cooperation','accepted',`${pact} pact signed after the relationship threshold was met.`,0,[`${pact} active`]); this.note(a,b,'signed',pact); return 'accepted';
  }
  breakPact(a: string, b: string, pact: Pact) { if (!this.get(a,b).pacts.includes(pact)) return false; this.edit(a,b,r=>{r.pacts=r.pacts.filter(p=>p!==pact);r.score-=25;r.trust-=20;r.tension+=20;if(pact==='alliance')r.militaryCooperation=false;},`Treaty obligation broken: ${pact}`);this.note(a,b,'broken',pact);return true; }
  sanction(a: string, b: string) { if (a===b || this.get(a,b).sanctionsBy.includes(a)) return false; this.edit(a,b,r=>{r.sanctionsBy.push(a);r.pacts=[];r.score-=40;r.trust-=20;r.tension+=35;r.militaryCooperation=false;},'Unilateral scenario sanctions imposed');trade.cancel(a,b);trade.cancel(b,a);this.sanctions.push({id:uid('san',++this.sequence),issuer:a,target:b,kind:'diplomatic',scope:'Bilateral diplomatic restriction',startDate:this.date,reviewDay:this.day+90,conditions:['Review after 90 simulation days'],exemptions:[],status:'active',economicEffect:'pending'});this.note(a,b,'sanction');return true; }
  lift(a: string, b: string) { if (!this.get(a,b).sanctionsBy.includes(a)) return false;this.edit(a,b,r=>{r.sanctionsBy=r.sanctionsBy.filter(x=>x!==a);r.score+=10;r.trust+=5;r.tension-=10;},'Sanctions lifted');this.sanctions=this.sanctions.map(s=>s.issuer===a&&s.target===b&&s.status==='active'?{...s,status:'lifted'}:s);this.note(a,b,'lifted');return true; }
  establishRelations(a: string,b: string) { if(a===b||this.get(a,b).status==='severed')return false;this.edit(a,b,r=>{r.status='neutral';r.representation='chargé';r.trust+=3;r.tension-=5;},'Formal diplomatic relations established');this.action(a,b,'relations','accepted','Formal relations established.');return true; }
  setRepresentation(sender:string,host:string,type:DiplomaticMission['type'],staff=12,annualCostShare=0.0002) {
    if(sender===host||staff<1||staff>10000||annualCostShare<0||!Number.isFinite(annualCostShare))return false;
    const old=this.missions.find(m=>m.sender===sender&&m.host===host&&m.status==='active');if(old)return false;
    if(!economy.charge(sender,annualCostShare/12))return false;
    const mission: DiplomaticMission={id:uid('mis',++this.sequence),sender,host,type,staff,annualCostShare,status:'active',effectiveness:clamp(40+staff/100,0,100)};this.missions.push(mission);
    this.edit(sender,host,r=>{r.representation=type==='embassy'?'embassy':'chargé';r.trust+=3;r.cooperation+=5;},`${type} opened; annual budget cost recorded`);this.action(sender,host,'relations','accepted',`${type} opened; one-twelfth of the annual cost share was charged at establishment, with monthly charges scheduled.`,annualCostShare/12);return true;
  }
  closeMission(sender:string,host:string) { const m=this.missions.find(x=>x.sender===sender&&x.host===host&&x.status==='active');if(!m)return false;m.status='closed';this.edit(sender,host,r=>{r.representation='none';r.trust-=5;r.tension+=5;},'Diplomatic mission closed');return true; }
  performAction(a:string,b:string,type:DiplomaticActionType,detail='') {
    if(a===b||!this.countries.includes(a)||!this.countries.includes(b))return false;
    if(type==='relations')return this.establishRelations(a,b);
    if(type==='delegation')return this.mission(a,b)==='accepted';
    if(type==='recallAmbassador')return this.closeMission(a,b);
    if(type==='expelDiplomats'){this.closeMission(b,a);this.edit(a,b,r=>{r.trust-=10;r.tension+=15;r.representation='none';},'Diplomats expelled by host government');this.action(a,b,type,'accepted','Diplomatic personnel expelled.',0,['trust -10','tension +15']);return true;}
    if(type==='suspendRelations'){this.edit(a,b,r=>{r.status='severed';r.representation='severed';r.trust-=20;r.tension+=25;},'Diplomatic relations suspended');this.action(a,b,type,'accepted',detail||'Formal diplomatic relations suspended.');return true;}
    if(type==='restoreRelations')return this.establishRelations(a,b);
    const changes:Partial<Pick<Relation,'trust'|'cooperation'|'tension'|'politicalCompatibility'>>={};
    if(type==='meeting'){changes.trust=2;changes.cooperation=3;}
    else if(type==='protest'){changes.trust=-3;changes.tension=6;}
    else if(type==='warning'){changes.trust=-5;changes.tension=10;}
    else if(type==='requestExplanation'){changes.trust=1;changes.tension=-1;}
    else if(type==='recognition'){changes.trust=5;changes.politicalCompatibility=4;}
    else if(type==='condemnation'){changes.trust=-4;changes.tension=8;}
    else if(type==='resolutionSupport'){changes.cooperation=3;changes.trust=2;}
    else if(type==='cooperation'){return !!this.createNegotiation(a,b,detail||'Bilateral cooperation proposal',[{kind:'economic',value:'framework',description:'Explore structured cooperation'}]);}
    else if(type==='economicAssistance'){return !!this.proposeAid(a,b,'development',100000,4,[detail||'Development cooperation objectives']);}
    else if(type==='requestAssistance'){return !!this.proposeAid(b,a,'development',100000,4,[detail||'Requested development assistance']);}
    else if(type==='offerMediation'||type==='requestMediation') {const dispute=this.disputes.find(d=>d.countries.includes(a)&&d.countries.includes(b)&&d.status!=='resolved');if(!dispute)return false;return this.mediate(dispute.id,a,'mediation',20);}
    else {this.action(a,b,type,'pending',detail||'Action recorded for diplomatic review.');return true;}
    this.edit(a,b,r=>{if(changes.trust!==undefined)r.trust+=changes.trust;if(changes.cooperation!==undefined)r.cooperation+=changes.cooperation;if(changes.tension!==undefined)r.tension+=changes.tension;if(changes.politicalCompatibility!==undefined)r.politicalCompatibility+=changes.politicalCompatibility;},detail||`Diplomatic action: ${type}`);
    this.action(a,b,type,'accepted',detail||`Diplomatic action ${type} completed.`,0,Object.entries(changes).map(([k,v])=>`${k} ${v>0?'+':''}${v}`));return true;
  }

  createNegotiation(proposer:string,recipient:string,title:string,terms:NegotiationTerm[],deadlineDays=60) {
    if(proposer===recipient||!this.countries.includes(proposer)||!this.countries.includes(recipient)||!title.trim()||!terms.length||deadlineDays<1||deadlineDays>3650)return null;
    const n:Negotiation={id:uid('neg',++this.sequence),proposer,recipient,awaitingCountry:recipient,title,terms:structuredClone(terms),status:'open',round:1,deadlineDay:this.day+deadlineDays,createdDate:this.date,updatedDate:this.date,explanation:'Awaiting recipient evaluation.',history:[`${this.date}: proposal submitted`]};this.negotiations.push(n);this.note(proposer,recipient,'action',undefined,`Negotiation opened: ${title}`);return structuredClone(n);
  }
  respondNegotiation(id:string,actor:string,response:'accept'|'reject'|'counter'|'withdraw',counterTerms?:NegotiationTerm[]) {
    const n=this.negotiations.find(x=>x.id===id);if(!n||n.status!=='open'&&n.status!=='counteroffer'||(actor!==n.proposer&&actor!==n.recipient)||(response!=='withdraw'&&actor!==n.awaitingCountry))return false;
    if(response==='withdraw'){n.status='withdrawn';n.explanation='Proposal withdrawn by a participant.';}
    else if(response==='reject'){n.status='rejected';n.explanation='Recipient rejected the proposal.';}
    else if(response==='counter'){if(!counterTerms?.length)return false;n.terms=structuredClone(counterTerms);n.round++;n.awaitingCountry=actor===n.proposer?n.recipient:n.proposer;n.status='counteroffer';n.explanation='Counteroffer submitted; the other participant must review.';}
    else {
      const evaluator=actor===n.recipient?actor:n.proposer;const score=this.evaluateProposal(evaluator,actor===n.recipient?n.proposer:n.recipient,n.terms);
      if(score<35){n.status='rejected';n.explanation=`Rejected: national-interest evaluation score ${score}/100 was insufficient.`;}
      else {n.status='accepted';n.explanation=`Accepted: national-interest evaluation score ${score}/100.`;this.activateNegotiatedTerms(n);}
    }
    n.updatedDate=this.date;n.history.push(`${this.date}: ${actor} ${response}; ${n.explanation}`);this.note(n.proposer,n.recipient,'action',undefined,`Negotiation ${n.id}: ${n.status}`);this.changed();return true;
  }
  private evaluateProposal(country:string,other:string,terms:NegotiationTerm[]) {
    const r=this.get(country,other),policy=this.foreignPolicy(country);let score=35+r.trust*.2+r.cooperation*.2-r.tension*.25+(policy.priority-50)*.1;
    if(policy.personality==='cooperative'||policy.personality==='multilateralist')score+=10;
    if(policy.personality==='isolationist')score-=15;
    const kinds=new Set(terms.map(t=>t.kind));
    if(policy.orientation==='economicDiplomacy'&&(kinds.has('trade')||kinds.has('economic')||kinds.has('marketAccess')))score+=8;
    if(policy.orientation==='multilateralism'&&terms.length>1)score+=6;
    if(policy.orientation==='defensiveDiplomacy'&&(kinds.has('nonAggression')||kinds.has('defenseCooperation')))score+=8;
    if(policy.orientation==='isolationism')score-=10;
    if(policy.orientation==='regionalCooperation'||policy.orientation==='regionalLeadership')score+=3;
    score+=Math.min(15,terms.length*3);return Math.round(clamp(score,0,100));
  }
  private activateNegotiatedTerms(n:Negotiation) {
    const treatyTerm=n.terms.find(t=>['trade','economic','nonAggression','defenseCooperation','security','science','environment','infrastructure','culture','resourceSharing','borderCooperation','friendship'].includes(t.kind));
    if(!treatyTerm)return;
    const treaty:Treaty={id:uid('trt',++this.sequence),name:n.title,description:`Negotiated agreement ${n.id}`,kind:treatyTerm.kind as TreatyKind,signatories:[n.proposer,n.recipient],ratifiedBy:[],ratificationRequired:true,terms:structuredClone(n.terms),obligations:n.terms.map(t=>t.description),benefits:[],status:'ratification',proposedDate:n.createdDate,createdDay:this.day,history:[`${this.date}: negotiated terms accepted; awaiting signatory ratification`]};this.treaties.push(treaty);
    if(treaty.kind==='trade'){const a=n.proposer,b=n.recipient;/* trade requires verified geographic endpoints; no fabricated coordinates */if(!trade.all().some(d=>d.a===a&&d.b===b)&&!trade.all().some(d=>d.a===b&&d.b===a))treaty.history.push('Trade engine adapter pending: verified route coordinates unavailable.');}
  }
  ratifyTreaty(id:string,country:string) {const t=this.treaties.find(x=>x.id===id&&x.status==='ratification');if(!t||!t.signatories.includes(country)||t.ratifiedBy.includes(country))return false;t.ratifiedBy.push(country);t.history.push(`${this.date}: ${country} ratified`);if(t.ratifiedBy.length===t.signatories.length){t.status='active';t.effectiveDate=this.date;for(let i=1;i<t.signatories.length;i++)this.edit(t.signatories[0]!,t.signatories[i]!,r=>{r.cooperation+=10;r.trust+=5;if(t.kind==='trade'||t.kind==='economic')r.economicCooperation+=10;},`Treaty ${t.name} entered into force`);}this.note(country,t.signatories.find(x=>x!==country)??country,'treaty',undefined,`${t.name}: ${t.status}`);this.changed();return true;}
  changeTreatyStatus(id:string,country:string,status:'suspended'|'terminated'|'amended',reason:string) {const t=this.treaties.find(x=>x.id===id&&x.signatories.includes(country)&&['active','suspended','amended'].includes(x.status));if(!t||!reason.trim())return false;t.status=status;t.history.push(`${this.date}: ${country} set ${status}: ${reason}`);for(let i=1;i<t.signatories.length;i++)this.edit(t.signatories[0]!,t.signatories[i]!,r=>{r.trust-=status==='terminated'?12:status==='suspended'?5:0;r.cooperation-=status==='terminated'?8:0;},`Treaty ${t.name} ${status}`);this.changed();return true;}
  createAlliance(founder:string,name:string,category:Alliance['category'],charter:string,objectives:string[]) {
    if(!this.countries.includes(founder)||!name.trim()||!charter.trim()||this.alliances.some(a=>a.name.toLowerCase()===name.toLowerCase()&&a.status==='active'))return null;
    const a:Alliance={id:uid('all',++this.sequence),name,category,members:[founder],charter,objectives:[...objectives],leader:founder,status:'active',createdDate:this.date};this.alliances.push(a);this.note(founder,founder,'alliance',undefined,`Founded ${name}`);return structuredClone(a);
  }
  inviteAlliance(id:string,inviter:string,target:string,accept:boolean) {const a=this.alliances.find(x=>x.id===id&&x.status==='active');if(!a||!a.members.includes(inviter)||a.members.includes(target)||!this.countries.includes(target))return false;if(accept){a.members.push(target);a.members.sort();this.edit(inviter,target,r=>{r.cooperation+=8;r.trust+=5;},`Joined alliance ${a.name}`);}this.note(inviter,target,'alliance',undefined,accept?`Accepted invitation to ${a.name}`:`Declined invitation to ${a.name}`);this.changed();return true;}
  withdrawAlliance(id:string,country:string){const a=this.alliances.find(x=>x.id===id&&x.status==='active');if(!a||!a.members.includes(country))return false;a.members=a.members.filter(x=>x!==country);if(a.leader===country)a.leader=a.members[0]??'';if(a.members.length<2)a.status='dissolved';this.note(country,a.leader||country,'alliance',undefined,`Withdrew from ${a.name}`);this.changed();return true;}
  createOrganization(input:Omit<InternationalOrganization,'id'|'members'|'observers'|'resolutions'|'provenance'> & {founder:string}) {if(!this.countries.includes(input.founder)||!input.name.trim()||this.organizations.some(o=>o.name.toLowerCase()===input.name.toLowerCase()))return null;const o:InternationalOrganization={id:uid('org',++this.sequence),name:input.name,category:input.category,description:input.description,members:[input.founder],observers:[],leadership:input.founder,charter:input.charter,voting:input.voting,resolutions:[],provenance:'scenario'};this.organizations.push(o);this.note(input.founder,input.founder,'organization',undefined,`Created ${o.name} (${o.provenance})`);return structuredClone(o);}
  joinOrganization(id:string,country:string,observer=false) {const o=this.organizations.find(x=>x.id===id);if(!o||!this.countries.includes(country)||o.members.includes(country)||o.observers.includes(country))return false;(observer?o.observers:o.members).push(country);this.note(country,o.leadership,'organization',undefined,observer?`Observer status: ${o.name}`:`Joined organization ${o.name}`);this.changed();return true;}
  voteResolution(id:string,country:string,title:string,vote:boolean) {const o=this.organizations.find(x=>x.id===id&&x.members.includes(country));if(!o)return false;let r=o.resolutions.find(x=>x.title===title);if(!r){r={id:uid('res',++this.sequence),title,votes:{},adopted:false,date:this.date};o.resolutions.push(r);}r.votes[country]=vote;const votes=Object.values(r.votes),yes=votes.filter(Boolean).length,no=votes.length-yes,needed=o.voting==='consensus'?o.members.length:o.voting==='twoThirds'?Math.ceil(o.members.length*2/3):Math.floor(o.members.length/2)+1;r.adopted=yes>=needed&&no===0||o.voting!=='consensus'&&yes>=needed;this.changed();return true;}
  reviewSanctions(id:string,issuer:string,decision:'continue'|'lift') {const s=this.sanctions.find(x=>x.id===id&&x.issuer===issuer&&x.status==='review');if(!s)return false;if(decision==='lift'){s.status='lifted';this.edit(issuer,s.target,r=>{r.sanctionsBy=r.sanctionsBy.filter(x=>x!==issuer);r.tension-=8;r.trust+=4;},'Sanctions lifted after review');if(!this.sanctions.some(x=>x.id!==id&&x.issuer===issuer&&x.target===s.target&&x.status==='active')){trade.cancel(issuer,s.target);/* sanctions no longer block future deals */}}else{s.status='active';s.reviewDay=this.day+90;}this.changed();return true;}
  imposeSanctions(issuer:string,target:string,kind:SanctionKind,scope:string,reviewDays=90) {if(issuer===target||!this.countries.includes(issuer)||!this.countries.includes(target)||!scope.trim()||reviewDays<1)return null;const s:SanctionsPackage={id:uid('san',++this.sequence),issuer,target,kind,scope,startDate:this.date,reviewDay:this.day+reviewDays,conditions:['Periodic review required'],exemptions:[],status:'active',economicEffect:['trade','import','export','financial','multilateral'].includes(kind)?'pending':'notApplicable'};this.sanctions.push(s);if(kind==='trade'||kind==='import'||kind==='export'||kind==='financial'||kind==='multilateral'){trade.cancel(issuer,target);trade.cancel(target,issuer);s.economicEffect='tradeBlocked';}this.edit(issuer,target,r=>{r.tension+=20;r.trust-=12;r.sanctionsBy=[...new Set([...r.sanctionsBy,issuer])];},`Sanctions package ${s.id} adopted`);this.changed();return structuredClone(s);}
  createDispute(countries:string[],category:DisputeKind,description:string,severity=30,positions:Record<string,string>={}) {const members=[...new Set(countries)];if(members.length<2||members.some(id=>!this.countries.includes(id))||!description.trim()||severity<0||severity>100)return null;const d:Dispute={id:uid('dsp',++this.sequence),countries:members,category,description,originDate:this.date,severity,status:'open',positions:structuredClone(positions),history:[`${this.date}: dispute registered; no automatic military escalation.`]};this.disputes.push(d);for(let i=1;i<members.length;i++)this.edit(members[0]!,members[i]!,r=>{r.tension+=severity*.15;r.trust-=severity*.05;},`Dispute ${d.id} opened`);this.note(members[0]!,members[1]!,'dispute',undefined,description);return structuredClone(d);}
  mediate(id:string,mediator:string,method:'negotiation'|'mediation'|'arbitration'|'jointCommission',concession=0) {const d=this.disputes.find(x=>x.id===id&&x.status!=='resolved');if(!d||(!d.countries.includes(mediator)&&!this.countries.includes(mediator))||concession<0||concession>100)return false;const trust=d.countries.reduce((sum,c)=>sum+Math.max(...d.countries.filter(x=>x!==c).map(x=>this.get(c,x).trust),0),0)/d.countries.length;const credibility=mediator===d.countries[0]?35:60;const score=clamp(trust*.35+credibility*.35+concession*.3-d.severity*.25,0,100);d.status=method==='arbitration'?'arbitration':'mediation';if(score>=55){d.status='resolved';d.history.push(`${this.date}: ${method} succeeded (score ${Math.round(score)}); peaceful settlement recorded.`);for(let i=1;i<d.countries.length;i++)this.edit(d.countries[0]!,d.countries[i]!,r=>{r.tension-=20;r.trust+=12;r.cooperation+=8;},`Peaceful settlement of ${d.id}`);}else d.history.push(`${this.date}: ${method} did not reach agreement (score ${Math.round(score)}); further talks required.`);this.note(d.countries[0]!,d.countries[1]!,'mediation',undefined,`${method}: ${d.status}`);this.changed();return true;}
  proposeAid(donor:string,recipient:string,category:AidKind,commitment:number,installments=4,conditions:string[]=[]){if(donor===recipient||!this.countries.includes(donor)||!this.countries.includes(recipient)||!economy.get(donor)||!economy.get(recipient)||!(commitment>0)||!Number.isFinite(commitment)||!Number.isInteger(installments)||installments<1||installments>120)return null;const p:AidProgram={id:uid('aid',++this.sequence),donor,recipient,category,commitment,delivered:0,installments,deliveredInstallments:0,nextDeliveryDay:this.day+30,conditions:[...conditions],status:'proposed',results:[]};this.aid.push(p);this.note(donor,recipient,'aid',undefined,`Aid proposal ${p.id}`);return structuredClone(p);}
  acceptAid(id:string,recipient:string,accept:boolean){const p=this.aid.find(x=>x.id===id&&x.recipient===recipient&&x.status==='proposed');if(!p)return false;p.status=accept?'active':'rejected';this.changed();return true;}
  influence(country:string){const relations=this.partners(country);const activeTreaties=this.allTreaties(country).filter(t=>t.status==='active').length;const orgs=this.allOrganizations(country).filter(o=>o.members.includes(country)).length;const aid=this.aid.filter(a=>a.donor===country&&a.status==='active').length;const missions=this.allMissions(country).filter(m=>m.status==='active').length;const reputation=relations.length?relations.reduce((s,r)=>s+r.trust-r.tension*.35,0)/relations.length:50;return {diplomatic:Math.round(clamp(25+relations.length*2+activeTreaties*3+missions*2+reputation*.25,0,100)),economic:Math.round(clamp(20+relations.reduce((s,r)=>s+r.economicCooperation,0)*.08,0,100)),institutional:Math.round(clamp(orgs*12+activeTreaties*2,0,100)),development:Math.round(clamp(aid*15,0,100)),reputation:Math.round(clamp(reputation,0,100))};}

  update(time:ClockSnapshot) {this.day=time.day;this.date=time.date;let touched=false;
    for(const n of this.negotiations)if((n.status==='open'||n.status==='counteroffer')&&this.day>n.deadlineDay){n.status='expired';n.explanation='Negotiation deadline elapsed.';n.history.push(`${this.date}: proposal expired`);touched=true;}
    for(const s of this.sanctions)if(s.status==='active'&&this.day>=s.reviewDay){s.status='review';touched=true;}
    if(this.day>0&&this.day%30===0){for(const m of this.missions)if(m.status==='active'&&!economy.charge(m.sender,m.annualCostShare/12)){m.effectiveness=clamp(m.effectiveness-2,0,100);touched=true;}}
    if(this.day>0&&this.day%30===0){for(const [pair,r] of Object.entries(this.relations)){const [a,b]=pair.split('|');if(a&&b)for(const issuer of r.sanctionsBy)economy.develop(issuer===a?b:a,{capacity:-0.002});}}
    for(const t of this.treaties)if(t.status==='active'&&t.expiryDay!==undefined&&this.day>=t.expiryDay){t.status='expired';t.history.push(`${this.date}: treaty expired`);touched=true;}
    for (const p of this.aid) {
      if (p.status !== 'active' || this.day < p.nextDeliveryDay || p.deliveredInstallments >= p.installments) continue;
      const installment = p.commitment / p.installments;
      // A delivery is an exact inter-country transfer, not a GDP-share approximation.
      if (!economy.transfer(p.donor, p.recipient, installment)) continue;
      p.deliveries ??= [];
      p.deliveries.push({ day: this.day, date: this.date, amount: installment, installment: p.deliveredInstallments + 1 });
      p.delivered += installment;
      p.deliveredInstallments++;
      p.nextDeliveryDay = this.day + 30;
      // Apply only small, explicit effects supported by the existing economy model.
      if (p.category === 'infrastructure') economy.develop(p.recipient, { capacity: .001 });
      else if (p.category === 'technical') economy.develop(p.recipient, { productivity: .001 });
      else if (p.category === 'education') economy.develop(p.recipient, { productivity: .0005 });
      else if (p.category === 'healthcare') economy.develop(p.recipient, { productivity: .00025 });
      else if (p.category === 'agriculture') economy.develop(p.recipient, { food: .001 });
      else if (p.category === 'reconstruction') economy.develop(p.recipient, { capacity: .0005, productivity: .0005 });
      if (p.deliveredInstallments >= p.installments) {
        p.status = 'completed';
        p.results.push('All installments transferred between national treasuries. Small category-specific model effects were applied where supported; humanitarian outcomes are not independently simulated.');
      }
      touched = true;
    }
    // Scheduled, deterministic, bounded AI: one candidate per country every 30 days, not N² scans.
    if(this.day>0&&this.day%30===0)this.runDiplomaticAI();
    if(touched)this.changed();
  }
  private runDiplomaticAI(){
    for(const n of this.negotiations){if((n.status==='open'||n.status==='counteroffer')&&n.awaitingCountry!==this.playerCountryId&&n.lastEvaluatedDay!==this.day){const actor=n.awaitingCountry,other=actor===n.proposer?n.recipient:n.proposer,score=this.evaluateProposal(actor,other,n.terms);n.lastEvaluatedDay=this.day;if(score>=55){this.respondNegotiation(n.id,actor,'accept');this.aiRecord(actor,other,'negotiation-accepted',['bilateral trust','cooperation','foreign-policy personality'],'Reach a mutually beneficial agreement',`Accepted proposal ${n.id}; evaluation ${score}/100.`);}else if(score<35||n.round>=2){this.respondNegotiation(n.id,actor,'reject');this.aiRecord(actor,other,'negotiation-rejected',['domestic constraints','strategic compatibility'],'Avoid unfavorable commitments',`Rejected proposal ${n.id}; evaluation ${score}/100.`);}else{this.respondNegotiation(n.id,actor,'counter',[...n.terms,{kind:'economic',value:'review',description:'Add a scheduled review and implementation checkpoint'}]);this.aiRecord(actor,other,'negotiation-counteroffer',['implementation risk','national interest'],'Seek revised terms',`Counteroffered on proposal ${n.id}; evaluation ${score}/100.`);}}}
    const ids=this.countries.filter(id=>id!==this.playerCountryId);if(ids.length<2)return;for(let i=0;i<ids.length;i++){const a=ids[i]!,b=ids[(i+1+(this.day/30|0)%Math.max(1,ids.length-1))%ids.length]!;if(a===b||this.sanctioned(a,b))continue;const policy=this.foreignPolicy(a),r=this.get(a,b);if(policy.personality==='isolationist'||policy.orientation==='isolationism')continue;if(r.score<15&&policy.personality!=='cautious'){this.edit(a,b,x=>{x.score+=1;x.trust+=.5;x.cooperation+=.5;},'Scheduled AI relationship maintenance');this.aiRecord(a,b,'relationship-maintenance',['foreign-policy orientation','bilateral trust','strategic priority'],'Maintain stable diplomatic channels','Small routine contact improved trust.');}else if(r.cooperation>20&&r.pacts.length===0&&policy.personality!=='cautious'&&!this.negotiations.some(n=>(n.proposer===a&&n.recipient===b||n.proposer===b&&n.recipient===a)&&(n.status==='open'||n.status==='counteroffer'))){const n=this.createNegotiation(a,b,'AI cooperation framework',[{kind:'economic',value:'framework',description:'Explore mutually beneficial economic cooperation'}],45);if(n)this.aiRecord(a,b,'proposal',['cooperation level','foreign-policy orientation','national foreign-policy profile'],'Explore economic cooperation','AI opened a proposal for a limited cooperation framework.');}}
  }
  private aiRecord(country:string,target:string,type:string,factors:string[],objective:string,explanation:string){this.aiDecisions.push({id:uid('ai',++this.sequence),country,target,type,factors,objective,outcome:'recorded',explanation,date:this.date});this.aiDecisions=this.aiDecisions.slice(-2000);this.note(country,target,'ai',undefined,explanation);}
  saveState():DiplomacyStateV2{return structuredClone({version:2,relations:this.relations,notices:this.notices,countries:this.countries,policies:this.policies,actions:this.actions,negotiations:this.negotiations,treaties:this.treaties,alliances:this.alliances,organizations:this.organizations,sanctions:this.sanctions,disputes:this.disputes,aid:this.aid,missions:this.missions,aiDecisions:this.aiDecisions,playerCountryId:this.playerCountryId,day:this.day,date:this.date,sequence:this.sequence});}
  loadState(state:unknown){
    const legacy=state as {version?:number;relations?:Record<string,{score:number;pacts:Pact[];sanctionsBy:string[]}>;notices?:DiplomaticNotice[]}|null;
    if(legacy?.version===1&&legacy.relations&&Array.isArray(legacy.notices)){
      this.relations={};
      for(const [pair,old] of Object.entries(legacy.relations)){
        if(!Number.isFinite(old.score)||!Array.isArray(old.pacts)||!Array.isArray(old.sanctionsBy))throw new Error('Invalid legacy diplomacy state');
        const r=defaultRelation();
        Object.assign(r,old,{trust:old.score>=0?50+old.score*.25:50+old.score*.2,cooperation:Math.max(0,old.score),tension:Math.max(0,-old.score),status:old.score>=50?'friendly':old.score<=-40?'tense':'neutral'});
        this.relations[pair]=r;
      }
      this.notices=legacy.notices.map(n=>({...n,date:n.date??'legacy-save'}));this.changed();return;
    }
    const s=state as Partial<DiplomacyStateV2>|null;
    const required=['relations','notices','countries','policies','actions','negotiations','treaties','alliances','organizations','sanctions','disputes','aid','missions','aiDecisions'];
    if(s?.version!==2||required.some(k=>!(k in (s as object))))throw new Error('Invalid diplomacy state');
    if(!Array.isArray(s.notices)||!Array.isArray(s.countries)||!Array.isArray(s.actions)||!Array.isArray(s.negotiations)||!Array.isArray(s.treaties)||!Array.isArray(s.alliances)||!Array.isArray(s.organizations)||!Array.isArray(s.sanctions)||!Array.isArray(s.disputes)||!Array.isArray(s.aid)||!Array.isArray(s.missions)||!Array.isArray(s.aiDecisions)||!s.relations||!s.policies)throw new Error('Invalid diplomacy state');
    this.relations=structuredClone(s.relations);this.notices=structuredClone(s.notices);this.countries=structuredClone(s.countries);this.policies=structuredClone(s.policies);this.actions=structuredClone(s.actions);this.negotiations=structuredClone(s.negotiations);this.treaties=structuredClone(s.treaties);this.alliances=structuredClone(s.alliances);this.organizations=structuredClone(s.organizations);this.sanctions=structuredClone(s.sanctions);this.disputes=structuredClone(s.disputes);this.aid=structuredClone(s.aid).map(program => ({ ...program, deliveries: program.deliveries ?? [] }));this.missions=structuredClone(s.missions);this.aiDecisions=structuredClone(s.aiDecisions);this.playerCountryId=s.playerCountryId??null;this.day=s.day??0;this.date=s.date??'0001-01-01';this.sequence=s.sequence??0;this.changed();
  }
  subscribe=(fn:()=>void)=>{this.listeners.add(fn);return()=>{this.listeners.delete(fn);};};getVersion=()=>this.version;private changed(){this.version++;this.listeners.forEach(fn=>fn());}
}
export const diplomacy = new DiplomacySystem();
