import { describe, expect, it } from 'vitest';
import { allocateProportionalSeats, coalitionCompatibility, ideologyDistance } from '../src/systems/politics/model';
import { createPoliticalState, PoliticalSystem } from '../src/systems/politics/PoliticalSystem';
import { economy, SCENARIO } from '../src/systems/economy/EconomySystem';

describe('political simulation',()=>{
 it('creates deterministic political identities for every country id',()=>{
  const a=createPoliticalState('country:DZA'),b=createPoliticalState('country:DZA');
  expect(a).toEqual(b);expect(a.parties).toHaveLength(4);expect(a.legislature.totalSeats).toBe(100);expect(a.syntheticScenario).toBe(true);
 });
 it('uses multidimensional ideology distance',()=>{
  const a={economic:0,social:0,centralization:0,nationalism:0,authority:0,environment:0,religion:0,regulation:0,welfare:0};
  const b={...a,economic:100};
  expect(ideologyDistance(a,b)).toBeGreaterThan(0);expect(ideologyDistance(a,a)).toBe(0);
  const pa={id:'a',name:'a',shortName:'a',ideology:a,popularity:50,membership:1,seats:1,regionalSupport:{},funds:1,leader:'a',influence:1,publicTrust:1,activity:1,coalitionCompatibility:1};
  const pb={...pa,id:'b',ideology:b};expect(coalitionCompatibility(pa,pb)).toBeLessThan(100);
 });
 it('allocates all proportional seats deterministically',()=>{
  const s=createPoliticalState('x');const allocation=allocateProportionalSeats(s.parties,101);
  expect(Object.values(allocation).reduce((a,b)=>a+b,0)).toBe(101);
  expect(allocation).toEqual(allocateProportionalSeats(s.parties,101));
 });
 it('passes a bill through parliament and connects it to live economy parameters',()=>{
  economy.initialize(['politics-test'],SCENARIO);const before=economy.get('politics-test')!.params.spend.education;
  const p=new PoliticalSystem();p.ensureCountry('politics-test');p.configureGovernment('politics-test',{type:'parliamentary'});const law=p.proposeLaw('politics-test',1,5)!;
  expect(p.voteLaw('politics-test',law.id,5)).toBe(true);expect(economy.get('politics-test')!.params.spend.education).toBeGreaterThan(before);
 });

 it('supports party campaigning, coalition formation and confidence votes',()=>{
  const p=new PoliticalSystem();const state=p.ensureCountry('politics-governance');p.configureGovernment('politics-governance',{type:'parliamentary'});const party=state.parties[0]!;
  const before=party.funds;expect(p.campaign('politics-governance',party.id,3)).toBe(true);expect(party.funds).toBeLessThan(before);
  const majority=state.parties.slice(0,2).map(x=>x.id);expect(p.formCoalition('politics-governance',majority)).toBe(true);
  expect(p.confidenceVote('politics-governance',false,10)).toBe(false);expect(state.legislature.confidence).toBeLessThan(56);
 });
 it('runs elections and preserves seat totals',()=>{
  const p=new PoliticalSystem();const state=p.ensureCountry('politics-election');const result=p.holdElection('politics-election',1460,'2029-01-01');
  expect(result?.completed).toBe(true);expect(Object.values(result!.seats).reduce((a,b)=>a+b,0)).toBe(state.legislature.totalSeats);
 });
 it('supports referendum outcomes and policy reversal',()=>{
  economy.initialize(['politics-referendum'],SCENARIO);const p=new PoliticalSystem();p.ensureCountry('politics-referendum');p.configureGovernment('politics-referendum',{type:'parliamentary'});
  const law=p.proposeLaw('politics-referendum',1,1)!;const result=p.holdReferendum('politics-referendum',law.id,2,'2025-01-03');
  expect(result?.type).toBe('referendum');
  if(law.status==='active'){const after=economy.get('politics-referendum')!.params.spend.education;expect(p.repealLaw('politics-referendum',law.id)).toBe(true);expect(economy.get('politics-referendum')!.params.spend.education).toBeLessThan(after);}
 });

 it('initializes the whole world and makes deterministic AI decisions',()=>{
  const p=new PoliticalSystem();p.initializeCountries([{id:'world:a'},{id:'world:b'},{id:'world:c'}],0,'2025-01-01');
  expect(p.count).toBe(3);const state=p.get('world:a')!;state.government.approval=35;
  const time={day:90,date:'2025-04-01',speed:1,paused:false};p.update(time);
  expect(state.ai.decisions).toBe(1);expect(state.cabinet.some(m=>m.performance===58)).toBe(true);
 });
 it('runs reproducibly and persists its state',()=>{
  const a=new PoliticalSystem(),b=new PoliticalSystem();a.ensureCountry('same');b.ensureCountry('same');
  const time={day:30,date:'2025-01-31',speed:1,paused:false};
  a.update(time);b.update(time);expect(a.get('same')).toEqual(b.get('same'));
  const restored=new PoliticalSystem();restored.loadState(a.saveState());expect(restored.get('same')).toEqual(a.get('same'));
 });
});
