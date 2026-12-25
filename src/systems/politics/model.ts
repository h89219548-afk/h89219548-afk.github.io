export type GovernmentType = 'presidential' | 'parliamentary' | 'semi_presidential' | 'constitutional_monarchy' | 'absolute_monarchy' | 'federal_republic' | 'military' | 'one_party' | 'parliamentary_monarchy' | 'transitional' | 'custom';
export type IdeologyProfile = { economic: number; social: number; centralization: number; nationalism: number; authority: number; environment: number; religion: number; regulation: number; welfare: number };
export type PolicyCategory = 'taxation' | 'education' | 'healthcare' | 'labor' | 'environment' | 'welfare' | 'business' | 'infrastructure' | 'energy' | 'civil_liberties';
export type PolicyEffects = { incomeTax?: number; corporateTax?: number; consumptionTax?: number; educationSpend?: number; healthSpend?: number; socialSpend?: number; infrastructureSpend?: number; unemploymentDelta?: number; serviceEfficiency?: number };
export interface PoliticalParty { id: string; name: string; shortName: string; ideology: IdeologyProfile; popularity: number; membership: number; seats: number; regionalSupport: Record<string, number>; funds: number; leader: string; influence: number; publicTrust: number; activity: number; coalitionCompatibility: number }
export interface Minister { id: string; portfolio: string; name: string; partyId: string | null; capacity: number; performance: number; budgetShare: number; publicRating: number }
export interface PoliticalRegion { government?: RegionalGovernment; id: string; name: string; autonomy: number; approval: number; tension: number; ideology: IdeologyProfile; seats: number }
export type MajorityRule = 'simple' | 'absolute' | 'two_thirds';
export type BillStage = 'registration' | 'committee' | 'debate' | 'lower_vote' | 'upper_vote' | 'executive' | 'publication' | 'enacted' | 'vetoed' | 'withdrawn' | 'defeated';
export type BillKind = 'ordinary' | 'constitutional' | 'budget';
/** rollCall: one char per seat, in party order: y, n, a (abstain), x (absent). */
export interface ChamberVote { seats?: Record<string, number>; rollCall?: string; chamber: 'lower' | 'upper'; rule: MajorityRule; yes: number; no: number; abstain: number; absent: number; total: number; quorum: boolean; passed: boolean }
export interface CommitteeReport { chamber: 'lower' | 'upper'; committee: string; chair: string; favourable: boolean }
export interface PoliticalLaw { reports?: CommitteeReport[]; applied?: { tax: Record<string, number>; spend: Record<string, number>; productivity: number }; amends?: { rule: AmendableRule; value: boolean }; stage?: BillStage; kind?: BillKind; votes?: ChamberVote[];  id: string; name: string; category: PolicyCategory; description: string; proposedDay: number; implementationDay: number | null; status: 'proposed' | 'passed' | 'rejected' | 'active' | 'repealed' | 'blocked'; blockedReason?: string; effects: PolicyEffects; support: number; votesFor: number; votesAgainst: number; adminCost: number; source: 'player' | 'ai' }
export interface ElectionRecord { id: string; type: 'parliamentary' | 'legislative' | 'presidential' | 'referendum' | 'regional' | 'local'; day: number; date: string; turnout: number; winnerPartyId: string | null; results: Record<string, number>; seats: Record<string, number>; system: 'proportional' | 'first_past_the_post' | 'mixed' | 'two_round'; completed: boolean; winnerName?: string; rounds?: Array<{ round: 1 | 2; results: Record<string, number>; turnout: number }>; method?: SeatMethod }
export type ProportionalMethod = 'largest_remainder' | 'dhondt' | 'sainte_lague';
export type SeatMethod = ProportionalMethod | 'popularity_weighted_fallback' | 'mixed_fallback' | 'estimated_districts' | 'mixed_estimated_districts';

/** Highest-averages allocation from vote totals. D'Hondt divisors 1,2,3…; Sainte-Laguë 1,3,5… */
export function allocateHighestAverages(votes: Record<string, number>, totalSeats: number, method: 'dhondt' | 'sainte_lague'): Record<string, number> {
  const ids = Object.keys(votes).filter(id => votes[id]! > 0).sort();
  const seats: Record<string, number> = Object.fromEntries(Object.keys(votes).map(id => [id, 0]));
  const quotient = (id: string) => votes[id]! / (method === 'dhondt' ? seats[id]! + 1 : 2 * seats[id]! + 1);
  for (let i = 0; i < totalSeats && ids.length; i++) {
    const best = ids.reduce((a, b) => quotient(b) > quotient(a) ? b : a);
    seats[best] = seats[best]! + 1;
  }
  return seats;
}

/** True first-past-the-post: one seat per district, most votes wins (ties: lowest id). Districts with no votes elect nobody. */
export function allocateDistrictFptp(districts: Array<{ id: string; votes: Record<string, number> }>): Record<string, number> {
  const seats: Record<string, number> = {};
  for (const d of districts) {
    const winner = Object.entries(d.votes).filter(([, v]) => v > 0).sort(([a, x], [b, y]) => y - x || a.localeCompare(b))[0];
    if (winner) seats[winner[0]] = (seats[winner[0]] ?? 0) + 1;
  }
  return seats;
}

export interface AiDecision { id: string; type: 'replace_minister' | 'propose_law' | 'coalition_expansion' | 'campaign' | 'crisis_response' | 'negotiation'; countryId: string; day: number; date: string; factors: Record<string, number>; outcome: string; explanation: string; effects: string }
export interface Constitution { source: 'scenario'; dissolution: boolean; veto: boolean; emergencyDecrees: boolean; constitutionalAmendment: boolean; regionalGovernments: boolean }
export interface CorruptionCase { id: string; openedDay: number; portfolio: string; status: 'open' | 'confirmed' | 'cleared' }
export interface Governance { judiciary?: number; procurement?: number; transparency: number; enforcement: number; cases: CorruptionCase[] }
export type CrisisType = 'general_strike' | 'public_demonstrations' | 'parliamentary_deadlock' | 'regional_conflict' | 'electoral_dispute' | 'constitutional_dispute';
export type CrisisResponse = 'negotiate' | 'concessions' | 'ignore';
export interface Crisis { ruling?: 'upheld' | 'recount' | 'new_election' | 'annulled'; appealed?: boolean; id: string; type: CrisisType; day: number; severity: number; cause: string; regionId?: string; status: 'open' | 'resolved'; resolution?: string; lastResponseDay?: number }
export interface RegionalBudget { localRate: number; spendingRate: number; revenue: number; transfer: number; spending: number; balance: number; debt: number }
export interface RegionalGovernment { budget?: RegionalBudget; partyId: string; executive: string; seats: Record<string, number>; relation: number; policies: number; lastElectionDay: number }
export type AmendableRule = 'dissolution' | 'veto' | 'emergencyDecrees' | 'regionalGovernments';
export interface IndependentCandidate { id: string; name: string; popularity: number }
export interface PoliticalEvent { id: string; day: number; date: string; type: string; severity: number; cause: string; description: string }
export interface PoliticalState { presidentRecord?: { name: string; terms: number }; candidates?: IndependentCandidate[]; constitution?: Partial<Constitution>; governance?: Governance; crises?: Crisis[];
  schema: 1; countryId: string; createdDate: string; syntheticScenario: true; government: { type: GovernmentType; headOfState: string; headOfGovernment: string; formedDay: number; approval: number; coalition: string[]; opposition: string[]; termDays: number; nextElectionDay: number; legitimacy: number; institutionalStrength: number; effectiveness: number; electionSystem: 'proportional' | 'first_past_the_post' | 'mixed' | 'two_round' ; proportionalMethod?: ProportionalMethod};
  parties: PoliticalParty[]; legislature: { upperSeatsByParty?: Record<string, number>; presidentPartyId?: string; caretaker?: boolean; chambers: 1 | 2; totalSeats: number; upperSeats: number; speaker: string; session: number; confidence: number; committees: string[]; lastVoteDay: number };
  cabinet: Minister[]; laws: PoliticalLaw[]; opinion: { satisfaction: number; institutionalTrust: number; partyTrust: number; services: number; corruption: number; economicConfidence: number; polarization: number; leadershipConfidence: number; regional: Record<string, { approval: number; satisfaction: number; tension: number }> };
  stability: { political: number; legitimacy: number; institutional: number; socialTension: number; polarization: number; oppositionStrength: number; unrestPressure: number; effectiveness: number };
  regions: PoliticalRegion[]; elections: ElectionRecord[]; events: PoliticalEvent[]; history: Array<{day:number;approval:number;satisfaction:number;stability:number}>; ai: { playerControlled?: boolean; log?: AiDecision[]; lastDecisionDay: number; policyPriority: PolicyCategory; decisions: number };
}
export const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, n));
export function hashText(value: string): number { let h = 2166136261; for (let i = 0; i < value.length; i++) { h ^= value.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function seededUnit(seed: string): number { return hashText(seed) / 0xffffffff; }
export function ideologyDistance(a: IdeologyProfile, b: IdeologyProfile): number {
  const keys = Object.keys(a) as (keyof IdeologyProfile)[];
  const squared = keys.reduce((sum, key) => sum + ((a[key] - b[key]) / 200) ** 2, 0);
  return Math.sqrt(squared / keys.length);
}
export function coalitionCompatibility(a: PoliticalParty, b: PoliticalParty): number { return clamp(100 - ideologyDistance(a.ideology, b.ideology) * 100); }
export function allocateProportionalSeats(parties: PoliticalParty[], totalSeats: number): Record<string, number> {
  const eligible = parties.filter(p => p.popularity >= 3);
  const total = eligible.reduce((s, p) => s + p.popularity, 0);
  const result: Record<string, number> = Object.fromEntries(parties.map(p => [p.id, 0]));
  if (!total || totalSeats <= 0) return result;
  const quotas = eligible.map(p => ({ id: p.id, exact: p.popularity / total * totalSeats }));
  let assigned = 0;
  for (const q of quotas) { result[q.id] = Math.floor(q.exact); assigned += result[q.id] ?? 0; }
  quotas.sort((a, b) => (b.exact - Math.floor(b.exact)) - (a.exact - Math.floor(a.exact)) || a.id.localeCompare(b.id));
  for (let i = 0; i < totalSeats - assigned; i++) result[quotas[i % quotas.length]!.id] = (result[quotas[i % quotas.length]!.id] ?? 0) + 1;
  return result;
}
export function allocateFptpSeats(parties: PoliticalParty[], totalSeats: number): Record<string, number> {
  const sorted = [...parties].sort((a, b) => b.popularity - a.popularity || a.id.localeCompare(b.id));
  const result: Record<string, number> = Object.fromEntries(parties.map(p => [p.id, 0]));
  if (!sorted.length) return result;
  const weights = sorted.map(p => Math.max(0, p.popularity) ** 1.35), sum = weights.reduce((a, b) => a + b, 0) || 1;
  let left = totalSeats;
  sorted.forEach((p, i) => { const seats = i === sorted.length - 1 ? left : Math.floor(totalSeats * weights[i]! / sum); result[p.id] = seats; left -= seats; });
  return result;
}
