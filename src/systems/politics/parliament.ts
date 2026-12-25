import { hashText, ideologyDistance, type ChamberVote, type MajorityRule, type PoliticalState } from './model';

export const QUORUM_SHARE = 0.5;

/** Deterministic chamber vote. Coalition votes yes; others vote by ideological distance to the lead government party:
 * <0.2 yes, <0.35 abstain, otherwise no. Every seat votes individually (absences and rebels derived from a hash). */
export function chamberVote(s: PoliticalState, chamber: 'lower' | 'upper', seats: Record<string, number>, rule: MajorityRule, key: string): ChamberVote {
  const lead = s.parties.find(p => s.government.coalition.includes(p.id));
  let rollCall = '';
  for (const p of s.parties) {
    const n = seats[p.id] ?? 0;
    const distance = lead ? ideologyDistance(p.ideology, lead.ideology) : 1;
    const line = s.government.coalition.includes(p.id) || distance < 0.2 ? 'y' : distance < 0.35 ? 'a' : 'n';
    for (let i = 0; i < n; i++) {
      const h = hashText(`${key}:${chamber}:${p.id}:${i}`);
      // About 5% absent; about 4% of members break with the party line (deterministic per member and bill).
      rollCall += h % 100 < 5 ? 'x' : (h >>> 8) % 100 < 4 ? (line === 'y' ? 'n' : line === 'n' ? 'y' : 'n') : line;
    }
  }
  const count = (c: string) => rollCall.split(c).length - 1;
  const yes = count('y'), no = count('n'), abstain = count('a'), absent = count('x'), total = rollCall.length;
  return { chamber, rule, yes, no, abstain, absent, total, rollCall, ...decide(yes, no, abstain, total, rule) };
}

/** Ties and missing quorum fail. Simple: yes > no. Absolute: yes > half of all seats. Two thirds: of all seats. */
export function decide(yes: number, no: number, abstain: number, total: number, rule: MajorityRule): { quorum: boolean; passed: boolean } {
  const quorum = total > 0 && yes + no + abstain >= Math.ceil(total * QUORUM_SHARE);
  const enough = rule === 'simple' ? yes > no : rule === 'absolute' ? yes > total / 2 : yes >= Math.ceil(total * 2 / 3);
  return { quorum, passed: quorum && enough };
}
