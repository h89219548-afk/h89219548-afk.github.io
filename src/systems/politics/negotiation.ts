import { ideologyDistance, type PoliticalState } from './model';

/** Ministries a party asks for: its fair share by seats, scaled by ideological distance. null = refuses to join. */
export function demand(s: PoliticalState, partyId: string): number | null {
  const p = s.parties.find(x => x.id === partyId), lead = s.parties.find(x => s.government.coalition.includes(x.id));
  if (!p || !lead || s.government.coalition.includes(partyId) || s.government.type === 'one_party') return null;
  const distance = ideologyDistance(p.ideology, lead.ideology);
  if (distance > 0.5) return null;
  const seats = s.parties.filter(x => s.government.coalition.includes(x.id)).reduce((a, x) => a + x.seats, 0) + p.seats;
  const share = seats ? s.cabinet.length * p.seats / seats : 0;
  return Math.max(1, Math.min(Math.floor(s.cabinet.length / 2), Math.ceil(share * (0.5 + distance * 2))));
}
