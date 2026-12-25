import { SCENARIO, type CountryState } from '../economy/EconomySystem';
import { unemploymentRate } from '../economy/EconomySystem';
import { electoralData } from './electoral';
import { clamp, hashText, seededUnit, type PoliticalState } from './model';

/** Everything in this file is GENERATED_ESTIMATE: deterministic placeholders, never real data, never saved. */
export const ESTIMATE = 'GENERATED_ESTIMATE' as const;

/** Population share per region. Player weights win when they cover every region. */
export function regionShares(s: PoliticalState, weights?: Record<string, number>): Record<string, number> {
  const real = electoralData(s.countryId)?.regions;
  const people = real && Object.fromEntries(real.map(r => [r.id, r.population]));
  if (people && s.regions.length && s.regions.every(r => (people[r.id] ?? 0) > 0)) weights = people;
  const useWeights = !!weights && s.regions.every(r => (weights[r.id] ?? 0) > 0);
  const raw = s.regions.map(r => [r.id, useWeights ? weights![r.id]! : 0.3 + seededUnit(`${s.countryId}:${r.id}:people`)] as const);
  const total = raw.reduce((a, [, v]) => a + v, 0) || 1;
  return Object.fromEntries(raw.map(([id, v]) => [id, v / total]));
}

export interface Segment { id: string; group: 'age' | 'work' | 'income' | 'place'; label: string; share: number; approval: number }
/** Fixed illustrative shares; approval = government approval shifted by the conditions each group feels most. */
export function segments(s: PoliticalState, e: CountryState | undefined): Segment[] {
  const u = e ? unemploymentRate(e) : 0.06, a = s.government.approval;
  const spend = (k: keyof typeof SCENARIO.spend) => e ? (e.params.spend[k] - SCENARIO.spend[k]) * 300 : 0;
  const tax = e ? (e.params.tax.income - SCENARIO.tax.income) * 100 : 0;
  const make = (id: string, group: Segment['group'], label: string, share: number, shift: number): Segment => ({ id, group, label, share, approval: clamp(a + shift) });
  return [
    make('youth', 'age', 'الشباب', 0.3, spend('education') - (u - 0.06) * 80),
    make('adults', 'age', 'البالغون', 0.55, -tax * 0.3),
    make('seniors', 'age', 'كبار السن', 0.15, spend('health')),
    make('employed', 'work', 'العاملون', 1 - u, -tax * 0.4),
    make('unemployed', 'work', 'العاطلون', u, -12 + spend('social')),
    make('low', 'income', 'دخل منخفض', 0.4, spend('social') - (e?.inflation ?? 0.02) * 60 + 1.2),
    make('middle', 'income', 'دخل متوسط', 0.45, -tax * 0.4),
    make('high', 'income', 'دخل مرتفع', 0.15, -tax),
    make('urban', 'place', 'حضر', 0.6, spend('infrastructure')),
    make('rural', 'place', 'ريف', 0.4, -2 + spend('infrastructure') * 1.5),
  ];
}

/** Election swing in points for one party from the population groups. Positive helps the party. */
export function segmentSwing(s: PoliticalState, e: CountryState | undefined, partyId: string): number {
  const p = s.parties.find(x => x.id === partyId);
  if (!p) return 0;
  const list = segments(s, e), gov = s.government.coalition.includes(partyId);
  // Four groupings each sum to 1, so divide by 4.
  const mood = list.reduce((a, x) => a + x.share * (x.approval - 50), 0) / 4;
  const share = (id: string) => list.find(x => x.id === id)!.share;
  const interest = (p.ideology.welfare * (share('low') + share('unemployed')) - p.ideology.welfare * share('high')) * 0.03;
  return (gov ? mood : -mood) * 0.25 + interest;
}

const districtVotes = (s: PoliticalState, popularity: Record<string, number>, regionId: string, salt: string, key: string) =>
  Object.fromEntries(Object.entries(popularity).map(([p, v]) => [p, v * ((s.parties.find(x => x.id === p)?.regionalSupport[regionId] ?? 50) + 10) * (0.6 + seededUnit(`${salt}:${key}:${p}`) * 0.8)]));

/** Vote share (percent) and turnout implied by the population groups: each group weighs ideology fit and its view of the government. */
export function segmentVote(s: PoliticalState, e: CountryState | undefined): { shares: Record<string, number>; turnout: number } {
  const appeal: Record<string, (p: PoliticalState['parties'][number]) => number> = {
    youth: p => p.ideology.environment - p.ideology.religion, adults: p => -p.ideology.regulation * 0.5, seniors: p => p.ideology.authority + p.ideology.religion,
    employed: p => -p.ideology.regulation, unemployed: p => p.ideology.welfare * 2, low: p => p.ideology.welfare * 2, middle: () => 0,
    high: p => p.ideology.economic - p.ideology.welfare, urban: p => -p.ideology.nationalism, rural: p => p.ideology.nationalism + p.ideology.religion,
  };
  const turnoutRate: Record<string, number> = { youth: 0.48, adults: 0.65, seniors: 0.75, employed: 0.66, unemployed: 0.5, low: 0.55, middle: 0.66, high: 0.72, urban: 0.6, rural: 0.68 };
  const shares: Record<string, number> = Object.fromEntries(s.parties.map(p => [p.id, 0]));
  let weight = 0;
  for (const g of segments(s, e)) {
    const scores = s.parties.map(p => Math.max(0.01, p.popularity * Math.exp((appeal[g.id]!(p)) / 200 + (s.government.coalition.includes(p.id) ? 1 : -1) * (g.approval - 50) / 40)));
    const total = scores.reduce((a, b) => a + b, 0);
    const w = g.share * turnoutRate[g.id]!;
    weight += w;
    s.parties.forEach((p, i) => { shares[p.id]! += (scores[i]! / total) * w * 100; });
  }
  s.parties.forEach(p => { shares[p.id]! /= weight || 1; });
  // Four independent groupings each cover the whole population.
  return { shares, turnout: (weight / 4) * 100 };
}

/** Single-member districts split over regions by population share, with estimated party votes. */
export function estimatedDistricts(s: PoliticalState, popularity: Record<string, number>, seats: number, salt: string): Array<{ id: string; votes: Record<string, number> }> {
  if (!s.regions.length || seats <= 0) return [];
  const imported = electoralData(s.countryId)?.districts;
  // Imported districts are used only when their seats match the chamber being filled.
  if (imported && imported.reduce((a, d) => a + d.seats, 0) === seats && imported.every(d => s.regions.some(r => r.id === d.regionId))) {
    return imported.flatMap(d => Array.from({ length: d.seats }, (_, i) => ({ id: `${d.id}:${i + 1}`, votes: districtVotes(s, popularity, d.regionId, salt, `${d.id}:${i}`) })));
  }
  const shares = regionShares(s);
  const exact = s.regions.map(r => ({ r, n: Math.floor(shares[r.id]! * seats), rest: shares[r.id]! * seats % 1 }));
  let left = seats - exact.reduce((a, x) => a + x.n, 0);
  for (const x of [...exact].sort((a, b) => b.rest - a.rest || a.r.id.localeCompare(b.r.id))) if (left > 0) { x.n++; left--; }
  return exact.flatMap(({ r, n }) => Array.from({ length: n }, (_, i) => ({
    id: `${r.id}:district:${i + 1}`,
    votes: districtVotes(s, popularity, r.id, salt, `${r.id}:${i}`),
  })));
}

const FIRST = ['أمين', 'سارة', 'كريم', 'ليلى', 'ياسين', 'نور', 'رامي', 'هدى', 'سمير', 'مريم'];
const LAST = ['بن علي', 'حداد', 'منصور', 'سعدي', 'خليل', 'فاروق', 'درويش', 'ناصر', 'رحماني', 'بن سعيد'];
export const memberName = (h: number) => `${FIRST[h % FIRST.length]} ${LAST[(h >>> 8) % LAST.length]}`;
export interface Member { id: string; name: string; partyId: string; committee: string }
/** Individual votes of one recorded chamber vote, in seat order. Names are fictional. */
export function rollCall(s: PoliticalState, seats: Record<string, number>, calls: string): Array<{ name: string; partyId: string; vote: string }> {
  let i = 0;
  return s.parties.flatMap(p => Array.from({ length: seats[p.id] ?? 0 }, (_, n) => {
    const h = hashText(`${s.countryId}:${p.id}:${n}`);
    return { name: `${FIRST[h % FIRST.length]} ${LAST[(h >>> 8) % LAST.length]}`, partyId: p.id, vote: calls[i++] ?? 'x' };
  }));
}

/** Fictional members matching the current party seat totals. */
export function members(s: PoliticalState): Member[] {
  let n = 0;
  return s.parties.flatMap(p => Array.from({ length: p.seats }, (_, i) => {
    const h = hashText(`${s.countryId}:${p.id}:${i}`), committee = s.legislature.committees[n++ % s.legislature.committees.length]!;
    return { id: `${p.id}:mp:${i}`, name: `${FIRST[h % FIRST.length]} ${LAST[(h >>> 8) % LAST.length]}`, partyId: p.id, committee };
  }));
}
