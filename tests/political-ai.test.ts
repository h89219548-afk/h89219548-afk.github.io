import { describe, expect, it } from 'vitest';
import { PoliticalSystem } from '../src/systems/politics/PoliticalSystem';
import { economy } from '../src/systems/economy/EconomySystem';

const run = (id: string, controlled = false) => {
  const p = new PoliticalSystem(); const s = p.ensureCountry(id); p.configureGovernment(id, { type: 'parliamentary' });
  if (controlled) p.setPlayerControlled(id, true);
  s.opinion.services = 20; s.opinion.satisfaction = 20; s.government.approval = 30;
  p.update({ day: 90, date: '2025-04-01', speed: 1, paused: false });
  return { p, s };
};

describe('political AI', () => {
  it('explains decisions that have real effects, deterministically', () => {
    economy.initialize(['ai-a']);
    const a = run('ai-a'), b = run('ai-a');
    expect(a.s.ai.log).toEqual(b.s.ai.log);
    expect(a.s.ai.log!.every(d => d.explanation && d.effects && Object.keys(d.factors).length)).toBe(true);
    expect(a.s.laws.filter(l => l.source === 'ai')).toHaveLength(1);
    a.p.update({ day: 120, date: '2025-05-01', speed: 1, paused: false });
    expect(a.s.laws[0]!.stage).toBe('committee');
  });
  it('makes no government decisions for a player-controlled country', () => {
    economy.initialize(['ai-b']);
    const { s } = run('ai-b', true);
    expect(s.laws).toHaveLength(0); expect((s.ai.log ?? []).filter(d => d.type !== 'campaign')).toHaveLength(0);
  });
});
