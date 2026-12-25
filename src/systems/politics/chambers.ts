import { allocateHighestAverages, hashText, ideologyDistance, type PoliticalState } from './model';
import { memberName } from './estimates';

export type Chamber = 'lower' | 'upper';
export interface Committee { name: string; partyId: string; chair: string }
export interface ChamberOrg { chamber: Chamber; presidentPartyId: string; president: string; committees: Committee[] }

/** Each chamber elects its own president (largest party there) and shares committee chairs by D'Hondt. Names are fictional. */
export function chamberOrg(s: PoliticalState, chamber: Chamber, seats: Record<string, number>): ChamberOrg {
  const ranked = Object.entries(seats).filter(([, n]) => n > 0).sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
  const lead = ranked[0]?.[0] ?? '';
  const names = s.legislature.committees;
  const chairs = allocateHighestAverages(seats, names.length, 'dhondt');
  const queue = ranked.flatMap(([id]) => Array.from({ length: chairs[id] ?? 0 }, () => id));
  const person = (party: string, role: string) => memberName(hashText(`${s.countryId}:${chamber}:${party}:${role}`));
  return { chamber, presidentPartyId: lead, president: person(lead, 'president'), committees: names.map((name, i) => ({ name, partyId: queue[i] ?? lead, chair: person(queue[i] ?? lead, name) })) };
}

/** Advisory committee report on a bill: the chair's party view of the government that tabled it. */
export function committeeReport(s: PoliticalState, chamber: Chamber, seats: Record<string, number>, lawId: string) {
  const org = chamberOrg(s, chamber, seats);
  const committee = org.committees[hashText(lawId) % org.committees.length]!;
  const chairParty = s.parties.find(p => p.id === committee.partyId);
  const lead = s.parties.find(p => s.government.coalition.includes(p.id));
  const favourable = s.government.coalition.includes(committee.partyId) || (!!chairParty && !!lead && ideologyDistance(chairParty.ideology, lead.ideology) < 0.2);
  return { chamber, committee: committee.name, chair: committee.chair, favourable };
}
