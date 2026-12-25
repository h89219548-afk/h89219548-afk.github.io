import type { GameSystem, SystemScope } from '../../core/types/system';
import type { ClockSnapshot } from '../../core/time/GameClock';
import { applyDataset, harvestCrops, industryFactor, powerPlants, sectorMonth, type Dataset, type Facts } from './sectors';

/** Scenario values, NOT real statistics. Money in SCU, energy and food in abstract units, flows per month. */
export const SCENARIO = {
  population: 1_000_000, ages: [0.25, 0.65, 0.10], urbanShare: 0.55,
  birthRate: 0.018, deathRate: 0.008, migrationRate: 0, participation: 0.65, unemployment: 0.08,
  output: 1e9, minUnemployment: 0.04, debt: 6e9, interest: 0.03,
  tax: { income: 0.12, corporate: 0.04, consumption: 0.08 },
  spend: { services: 0.05, infrastructure: 0.03, health: 0.04, education: 0.03, defense: 0.02, social: 0.08 },
  mpc: 0.75, investShare: 0.18, capitalRatio: 24, depreciation: 0.006,
  priceK: 0.1, maxPriceStep: 0.02,
  energyCapacity: 1.2e6, energyEfficiency: 0.95, energyIntensity: 0.001,
  foodPerCapita: 1, foodYield: 1.05e6,
  energyMix: { oil: 0.25, gas: 0.25, coal: 0.2, nuclear: 0.08, hydro: 0.12, solar: 0.04, wind: 0.05, other: 0.01 },
  sectors: { agriculture: 0.08, mining: 0.05, energy: 0.07, industry: 0.25, services: 0.55 },
};
export type DataStatus = 'VERIFIED' | 'SCENARIO' | 'UNKNOWN';
export type ResourceUnit = 'tonne' | 'barrel' | 'cubic_metre' | 'm3' | 'kg_U' | 'MWh';
export interface Deposit {
  id: string; type: string; regionId?: string; reserves: number | null; dailyCapacity: number; efficiency: number;
  /** Market price and extraction cost are SCU per resource unit; null means unavailable. */
  price: number; cost: number; royalty: number; source: string;
  unit?: ResourceUnit; reserveScope?: 'NATIONAL_AGGREGATE' | 'REGIONAL' | 'SITE' | 'UNKNOWN';
  reserveStatus?: DataStatus; productionStatus?: DataStatus; priceStatus?: DataStatus; fiscalStatus?: DataStatus;
  priceCurrency?: 'SCU' | 'USD'; locationStatus?: 'KNOWN' | 'UNKNOWN'; sourceUrl?: string; sourceDate?: string;
}
export type Scenario = typeof SCENARIO & { deposits?: Deposit[]; inputSupply?: Record<string, number>; irrigation?: number; energyImportShare?: number; energyExportShare?: number; energyPrice?: number };

/** Fields added in 1.1.0 are optional so that older saves still load. */
export interface HistoryPoint {
  date: string; real?: number; gdp: number; population: number; inflation: number; unemployment: number;
  revenue?: number; expenditure?: number; defense?: number; imports?: number; exports?: number;
  resources?: number; capacity?: number; debt?: number;
}

export interface CountryState {
  params: Scenario; ages: number[]; capacity: number; productivity: number; price: number; inflation: number;
  gdp: { C: number; I: number; G: number; X: number; M: number; real: number; nominal: number; growth: number };
  employed: number; labor: number; revenue: number; expenditure: number; debt: number; resourceRevenue: number;
  energy: { generated: number; demand: number; shortage: number }; food: { stock: number; shortage: number };
  inventory: number; deposits: Deposit[];
  /** Surplus kept once debt is repaid. Absent in saves made before 1.1.0. */
  treasury?: number;
  resourceProduction?: Record<string, number>; resourceGrossValue?: number; resourceProducerSurplus?: number; resourceRevenueByType?: Record<string, number>;
  baseline?: { year: number; population: number; gdp: number };
  regionWeights?: Record<string, number>;
  facts?: Facts; crops?: Record<string, number>;
  sectorState?: Record<string, { output: number; price: number; workers: number; wage: number }>;
  history: HistoryPoint[];
}

declare module '../../core/events/gameEvents' {
  interface GameEvents {
    'economy:gdp-changed': { countryId: string; value: number };
    'economy:inflation-changed': { countryId: string; value: number };
    'economy:unemployment-changed': { countryId: string; value: number };
    'economy:production-changed': { countryId: string; value: number };
    'economy:budget-updated': { countryId: string; value: number };
    'economy:updated': { date: string; countries: number };
    'economy:energy-shortage': { countryId: string };
    'economy:food-shortage': { countryId: string };
    'economy:resource-depleted': { countryId: string; depositId: string };
    'economy:population-changed': { date: string };
  }
}

export const population = (s: CountryState) => s.ages.reduce((a, b) => a + b, 0);
export const unemploymentRate = (s: CountryState) => (s.labor > 0 ? 1 - s.employed / s.labor : 0);
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ratio = (a: number, b: number) => (b > 0 ? a / b : 1);

export function createState(p: Scenario): CountryState {
  const nums = [p.population, p.output, p.capitalRatio, p.participation, p.debt];
  if (nums.some((n) => !Number.isFinite(n) || n < 0) || p.unemployment >= 1) throw new Error('Invalid scenario');
  const ages = p.ages.map((a) => a * p.population);
  const labor = ages[1]! * p.participation;
  const employed = labor * (1 - p.unemployment);
  return {
    params: structuredClone(p), ages, labor, employed, capacity: p.output * 1.1, productivity: ratio(p.output, employed),
    price: 100, inflation: 0, debt: p.debt, treasury: 0, revenue: 0, expenditure: 0, resourceRevenue: 0, inventory: 0,
    gdp: { C: 0, I: 0, G: 0, X: 0, M: 0, real: p.output, nominal: p.output, growth: 0 },
    energy: { generated: 0, demand: 0, shortage: 0 }, food: { stock: 0, shortage: 0 },
    deposits: (structuredClone(p.deposits ?? [])).map(normalizeDeposit), resourceProduction: {}, resourceGrossValue: 0, resourceProducerSurplus: 0, resourceRevenueByType: {}, history: [],
  };
}

export const RESOURCE_CATALOG: Record<string, { unit: ResourceUnit; reserveCoverage: DataStatus }> = {
  oil: { unit: 'barrel', reserveCoverage: 'UNKNOWN' }, gas: { unit: 'cubic_metre', reserveCoverage: 'UNKNOWN' }, uranium: { unit: 'kg_U', reserveCoverage: 'UNKNOWN' }, timber: { unit: 'm3', reserveCoverage: 'UNKNOWN' },
  coal: { unit: 'tonne', reserveCoverage: 'UNKNOWN' }, phosphate: { unit: 'tonne', reserveCoverage: 'VERIFIED' }, iron: { unit: 'tonne', reserveCoverage: 'VERIFIED' }, rare_earths: { unit: 'tonne', reserveCoverage: 'VERIFIED' }, bauxite: { unit: 'tonne', reserveCoverage: 'VERIFIED' }, copper: { unit: 'tonne', reserveCoverage: 'VERIFIED' }, gold: { unit: 'tonne', reserveCoverage: 'VERIFIED' }, cobalt: { unit: 'tonne', reserveCoverage: 'VERIFIED' }, lithium: { unit: 'tonne', reserveCoverage: 'VERIFIED' }, nickel: { unit: 'tonne', reserveCoverage: 'VERIFIED' },
};
export const RESOURCE_UNITS: Record<string, ResourceUnit> = {
  phosphate: 'tonne', iron: 'tonne', rare_earths: 'tonne', bauxite: 'tonne', copper: 'tonne', gold: 'tonne', cobalt: 'tonne', lithium: 'tonne', nickel: 'tonne',
  oil: 'barrel', gas: 'cubic_metre', uranium: 'kg_U', timber: 'm3', coal: 'tonne',
};

function normalizeDeposit(d: Deposit): Deposit {
  const reserves = d.reserves ?? null, dailyCapacity = Number.isFinite(d.dailyCapacity) ? d.dailyCapacity : 0;
  const price = Number.isFinite(d.price) ? d.price : 0, cost = Number.isFinite(d.cost) ? d.cost : 0;
  const royalty = Number.isFinite(d.royalty) ? d.royalty : 0;
  return { ...d, reserves, dailyCapacity, efficiency: Number.isFinite(d.efficiency) ? d.efficiency : 1, price, cost, royalty,
    source: d.source ?? 'unknown', unit: d.unit ?? RESOURCE_UNITS[d.type] ?? 'tonne', reserveScope: d.reserveScope ?? (d.regionId ? 'REGIONAL' : 'UNKNOWN'),
    reserveStatus: d.reserveStatus ?? (reserves === null ? 'UNKNOWN' : 'SCENARIO'), productionStatus: d.productionStatus ?? (dailyCapacity > 0 ? 'SCENARIO' : 'UNKNOWN'),
    priceStatus: d.priceStatus ?? (price > 0 ? 'SCENARIO' : 'UNKNOWN'), fiscalStatus: d.fiscalStatus ?? (price > 0 && royalty > 0 ? 'SCENARIO' : 'UNKNOWN'), priceCurrency: d.priceCurrency ?? 'SCU', locationStatus: d.locationStatus ?? (d.regionId ? 'KNOWN' : 'UNKNOWN') };
}

/** Applies a cash flow to the treasury first, then to debt. */
export function settle(s: CountryState, flow: number) {
  const net = (s.treasury ?? 0) - s.debt + flow;
  s.treasury = Math.max(0, net);
  s.debt = Math.max(0, -net);
}

/** Returns ids of deposits that ran out today. */
export function extractDay(s: CountryState): string[] {
  const done: string[] = [];
  for (const d of s.deposits) {
    if (d.dailyCapacity <= 0 || (d.reserves !== null && d.reserves <= 0)) continue; // unknown reserves do not mean zero reserves
    const amount = d.reserves === null ? d.dailyCapacity * d.efficiency : Math.min(d.dailyCapacity * d.efficiency, d.reserves);
    if (d.reserves !== null) d.reserves -= amount;
    s.resourceProduction ??= {}; s.resourceRevenueByType ??= {};
    s.resourceProduction[d.type] = (s.resourceProduction[d.type] ?? 0) + amount;
    // Royalties are charged on gross sales value, not on the producer's margin.
    if (d.priceStatus !== 'UNKNOWN' && d.price > 0) {
      const gross = amount * d.price;
      s.resourceGrossValue = (s.resourceGrossValue ?? 0) + gross;
      s.resourceProducerSurplus = (s.resourceProducerSurplus ?? 0) + amount * Math.max(0, d.price - d.cost);
      const royalty = d.fiscalStatus !== 'UNKNOWN' ? gross * d.royalty : 0;
      s.resourceRevenue += royalty;
      if (royalty > 0) s.resourceRevenueByType[d.type] = (s.resourceRevenueByType[d.type] ?? 0) + royalty;
    }
    if (d.reserves !== null && d.reserves <= 0) done.push(d.id);
  }
  return done;
}

/** Demand and generation for the coming month; depends only on the current state. */
function plan(s: CountryState) {
  const p = s.params, last = s.gdp.real;
  const disposable = last * (1 - p.tax.income - p.tax.corporate + p.spend.social);
  const C = p.mpc * disposable;
  const fixedI = p.investShare * last;
  const G = (sum(p.spend) - p.spend.social) * last;
  const demand = C + fixedI + G;

  const generated = Object.values(powerPlants(s)).reduce((t, x) => t + x.generated, 0);
  const need = demand * p.energyIntensity;
  return { last, C, fixedI, G, demand, generated, need };
}

/** Matches all wanted imports with all wanted exports: the short side limits the other. */
export function energyMarket(states: CountryState[]) {
  let wantIn = 0, wantOut = 0;
  for (const s of states) {
    const { need, generated } = plan(s);
    wantIn += Math.max(0, need - generated) * (s.params.energyImportShare ?? 0);
    wantOut += Math.max(0, generated - need) * (s.params.energyExportShare ?? 0);
  }
  const traded = Math.min(wantIn, wantOut);
  return { importFill: wantIn > 0 ? traded / wantIn : 0, exportFill: wantOut > 0 ? traded / wantOut : 0, traded };
}

export function stepMonth(s: CountryState, date: string, market = energyMarket([s])): void {
  const p = s.params;
  const { last, C, fixedI, G, demand, generated, need } = plan(s);
  // Energy trade: shares of the deficit/surplus; the price per unit is a scenario assumption.
  const imported = Math.max(0, need - generated) * (p.energyImportShare ?? 0) * market.importFill;
  const exported = Math.max(0, generated - need) * (p.energyExportShare ?? 0) * market.exportFill;
  const M = imported * (p.energyPrice ?? 100), X = exported * (p.energyPrice ?? 100);
  const energyFactor = Math.min(1, ratio(generated + imported, need));
  s.energy = { generated, demand: need, shortage: Math.max(0, need - generated - imported) };

  const supply = Math.min(s.capacity * energyFactor, s.labor * (1 - (p.minUnemployment ?? 0.04)) * s.productivity) * (1 - p.sectors.industry * (1 - industryFactor(s)));
  const output = Math.max(0, Math.min(supply, demand - s.inventory * 0.25));
  const sold = Math.min(demand, output + s.inventory);
  const inventory = s.inventory + output - sold;
  const scale = ratio(sold, demand); // rationed when supply is short
  // Y = C + I (fixed + inventory change) + G + X - M; closed economy until trade exists.
  s.gdp = { C: C * scale, I: fixedI * scale + inventory - s.inventory, G: G * scale, X, M, real: output + X - M, nominal: 0, growth: ratio(output, last) - 1 };
  s.inventory = inventory;

  const change = clamp(p.priceK * (ratio(demand, supply + s.inventory) - 1), -p.maxPriceStep, p.maxPriceStep);
  s.price *= 1 + change;
  s.inflation = change;
  s.gdp.nominal = s.gdp.real * s.price / 100;

  s.employed = Math.min(s.labor, ratio(output, s.productivity));
  s.capacity = Math.max(0, s.capacity * (1 - p.depreciation) + s.gdp.I / p.capitalRatio);

  const deflator = s.price / 100;
  const taxes = (output * (p.tax.income + p.tax.corporate) + s.gdp.C * p.tax.consumption) * deflator;
  s.revenue = taxes + s.resourceRevenue;
  s.expenditure = sum(p.spend) * output * deflator + s.debt * p.interest / 12;
  settle(s, s.revenue - s.expenditure);

  const month = Number(date.slice(5, 7));
  s.crops = harvestCrops(s, month, energyFactor);
  const harvest = sum(s.crops);
  sectorMonth(s);
  const eaten = population(s) * p.foodPerCapita;
  const food = s.food.stock + harvest - eaten;
  s.food = { stock: Math.max(0, food), shortage: Math.max(0, -food) };

  s.history = [...s.history, { date, real: s.gdp.real, gdp: s.gdp.nominal, population: population(s), inflation: s.inflation, unemployment: unemploymentRate(s),
    revenue: s.revenue, expenditure: s.expenditure, defense: p.spend.defense * output * deflator, imports: M, exports: X,
    resources: Object.values(s.resourceProduction ?? {}).reduce((a, b) => a + b, 0), capacity: s.capacity, debt: s.debt }].slice(-120);
}

export function stepYear(s: CountryState): void {
  const p = s.params, total = population(s);
  const [young, work, old] = s.ages as [number, number, number];
  // With an imported fertility rate: women 15-49 assumed to be 35% of the working-age group.
  const births = s.facts?.fertility !== undefined ? work * 0.35 * s.facts.fertility / 35 : total * p.birthRate, // With imported life expectancy: old-age deaths = cohort / years lived past 65, plus 0.2% of all (assumption).
    deaths = s.facts?.lifeExpectancy !== undefined ? old / Math.max(5, s.facts.lifeExpectancy - 65) + total * 0.002 : total * p.deathRate, migration = total * p.migrationRate;
  const toWork = young / 15, toOld = work / 50;
  // Deaths and migration are spread in proportion to cohort size (simplification).
  const net = (migration - deaths) / (total || 1);
  s.ages = [young + births - toWork + young * net, work + toWork - toOld + work * net, old + toOld + old * net].map((v) => Math.max(0, v));
  s.labor = s.ages[1]! * p.participation;
  s.employed = Math.min(s.employed, s.labor);
}

/** Splits a national value by explicit weights; without weights a region stays unknown. */
export function allocate(total: number, weights: Record<string, number>): Record<string, number> {
  const all = sum(weights);
  if (Object.values(weights).some((w) => !(w >= 0)) || !(all > 0)) throw new Error('Invalid weights');
  return Object.fromEntries(Object.entries(weights).map(([id, w]) => [id, total * w / all]));
}

/** Regional values exist only for divisions the player weighted; the rest stay unknown. */
export function regions(s: CountryState) {
  const w = s.regionWeights;
  if (!w || !Object.keys(w).length) return {};
  const people = allocate(population(s), w), output = allocate(s.gdp.nominal, w), jobs = allocate(s.employed, w);
  return Object.fromEntries(Object.keys(w).map((id) => [id, { population: people[id]!, output: output[id]!, employed: jobs[id]! }]));
}

/** Totals over initialised countries (one shared unit: SCU). Equal values are not a ranking. */
export function worldOverview(all: Record<string, CountryState>) {
  const real = Object.values(all).some((s) => s.baseline);
  const rows = Object.entries(all).filter(([, s]) => !!s.baseline === real).map(([id, s]) => ({ id, gdp: s.gdp.nominal, population: population(s) }));
  const rank = (key: 'gdp' | 'population') => (new Set(rows.map((r) => r[key])).size > 1 ? [...rows].sort((a, b) => b[key] - a[key] || a.id.localeCompare(b.id)) : []);
  return { countries: rows.length, gdp: rows.reduce((t, r) => t + r.gdp, 0), population: rows.reduce((t, r) => t + r.population, 0), byGdp: rank('gdp'), byPopulation: rank('population') };
}

export interface AppliedPolicy { tax: Record<string, number>; spend: Record<string, number>; productivity: number }
export class EconomySystem implements GameSystem {
  readonly id = 'economy';
  private countries: Record<string, CountryState> = {};
  private ctx?: SystemScope;
  private version = 0;
  private listeners = new Set<() => void>();

  init(ctx: SystemScope) { this.ctx = ctx; }
  dispose() { this.ctx = undefined; this.resetState(); }
  resetState() { this.countries = {}; this.changed(); }

  initialize(ids: string[], scenario: Scenario = SCENARIO) {
    for (const id of ids) this.countries[id] ??= createState(scenario);
    this.changed();
  }
  /** 0 removes a region's weight. */
  setRegionWeight(countryId: string, regionId: string, weight: number) {
    const s = this.countries[countryId];
    if (!s || !(weight >= 0) || !Number.isFinite(weight)) return;
    const next = { ...s.regionWeights, [regionId]: weight };
    if (!weight) delete next[regionId];
    s.regionWeights = next;
    this.changed();
  }
  /** Real population and GDP; everything else remains scenario assumption. Countries without data are skipped. */
  initializeReal(data: { year: number; countries: Record<string, { gdp: number; population: number }> }) {
    for (const [id, b] of Object.entries(data.countries)) {
      this.customize(id, b.population, b.gdp / 12, false);
      const s = this.countries[id];
      if (s) s.baseline = { year: data.year, ...b };
    }
    this.changed();
  }
  /** Restarts one country from player-chosen scenario size. */
  customize(countryId: string, people: number, output: number, notify = true) {
    if (!(people > 0 && output > 0) || !Number.isFinite(people + output)) return;
    const k = output / SCENARIO.output;
    this.countries[countryId] = createState({ ...SCENARIO, population: people, output, debt: 0, // unknown: not invented
     
      energyCapacity: SCENARIO.energyCapacity * k, foodYield: SCENARIO.foodYield * people / SCENARIO.population });
    if (notify) this.changed();
  }
  setResourceTerms(countryId: string, depositId: string, terms: { price: number; cost: number; royalty: number }) {
    const s = this.countries[countryId], d = s?.deposits.find((x) => x.id === depositId);
    if (!s || !d || ![terms.price, terms.cost, terms.royalty].every((v) => Number.isFinite(v) && v >= 0) || terms.royalty > 1) return false;
    d.price = terms.price; d.cost = terms.cost; d.royalty = terms.royalty; d.priceStatus = 'SCENARIO'; d.fiscalStatus = 'SCENARIO'; d.priceCurrency = s.baseline ? 'USD' : 'SCU';
    this.changed(); return true;
  }
  /** Applies bounded policy modifiers to the live economy model; values are additive rates/shares. */
  applyPolicyEffects(countryId: string, effects: { incomeTax?: number; corporateTax?: number; consumptionTax?: number; educationSpend?: number; healthSpend?: number; socialSpend?: number; infrastructureSpend?: number; defenseSpend?: number; unemploymentDelta?: number; serviceEfficiency?: number }, adminCost = 0) {
    const s = this.countries[countryId];
    if (!s) return false;
    const values = Object.values(effects);
    if (values.some(v => v !== undefined && !Number.isFinite(v)) || !Number.isFinite(adminCost) || adminCost < 0) return false;
    const add = (current: number, delta = 0) => clamp(current + delta, 0, 0.8);
    if (effects.incomeTax !== undefined) s.params.tax.income = add(s.params.tax.income, effects.incomeTax);
    if (effects.corporateTax !== undefined) s.params.tax.corporate = add(s.params.tax.corporate, effects.corporateTax);
    if (effects.consumptionTax !== undefined) s.params.tax.consumption = add(s.params.tax.consumption, effects.consumptionTax);
    if (effects.educationSpend !== undefined) s.params.spend.education = add(s.params.spend.education, effects.educationSpend);
    if (effects.healthSpend !== undefined) s.params.spend.health = add(s.params.spend.health, effects.healthSpend);
    if (effects.socialSpend !== undefined) s.params.spend.social = add(s.params.spend.social, effects.socialSpend);
    if (effects.infrastructureSpend !== undefined) s.params.spend.infrastructure = add(s.params.spend.infrastructure, effects.infrastructureSpend);
    if (effects.defenseSpend !== undefined) s.params.spend.defense = add(s.params.spend.defense, effects.defenseSpend);
    if (effects.unemploymentDelta !== undefined) s.productivity *= 1 - effects.unemploymentDelta;
    if (effects.serviceEfficiency !== undefined) s.productivity *= 1 + clamp(effects.serviceEfficiency, -0.25, 0.25) * 0.01;
    if (adminCost > 0) { const cost = s.gdp.nominal * adminCost; s.expenditure += cost; settle(s, -cost); }
    this.changed();
    return true;
  }
  /** Removes exactly what a policy added (after clamping). Admin costs already paid are not refunded. */
  revertPolicy(countryId: string, applied: AppliedPolicy) {
    const s = this.countries[countryId];
    if (!s || !(applied.productivity > 0)) return false;
    for (const [k, v] of Object.entries(applied.tax)) s.params.tax[k as keyof typeof s.params.tax] = clamp(s.params.tax[k as keyof typeof s.params.tax] - v, 0, 0.8);
    for (const [k, v] of Object.entries(applied.spend)) s.params.spend[k as keyof typeof s.params.spend] = clamp(s.params.spend[k as keyof typeof s.params.spend] - v, 0, 0.8);
    s.productivity /= applied.productivity;
    this.changed();
    return true;
  }
  /** One-off cost as a share of monthly GDP, paid from the treasury, then borrowed. */
  charge(countryId: string, share: number) {
    const s = this.countries[countryId];
    if (!s || !(share >= 0) || !Number.isFinite(share)) return false;
    const cost = s.gdp.nominal * share;
    settle(s, -cost);
    this.changed();
    return true;
  }
  /** Transfers an exact SCU amount between initialized national treasuries. */
  transfer(fromCountryId: string, toCountryId: string, amount: number) {
    const from = this.countries[fromCountryId], to = this.countries[toCountryId];
    if (!from || !to || fromCountryId === toCountryId || !(amount > 0) || !Number.isFinite(amount)) return false;
    settle(from, -amount);
    settle(to, amount);
    this.changed();
    return true;
  }

  /** Relative supply-side changes (0.01 = +1%) from infrastructure, research and sanctions. */
  develop(countryId: string, gain: { capacity?: number; productivity?: number; energy?: number; food?: number; urban?: number }) {
    const s = this.countries[countryId];
    if (!s || Object.values(gain).some((v) => !Number.isFinite(v))) return false;
    s.capacity *= 1 + (gain.capacity ?? 0);
    s.productivity *= 1 + (gain.productivity ?? 0);
    s.params.energyCapacity *= 1 + (gain.energy ?? 0);
    s.params.foodYield *= 1 + (gain.food ?? 0);
    s.params.urbanShare = clamp(s.params.urbanShare + (gain.urban ?? 0), 0, 0.98);
    this.changed();
    return true;
  }
  setEnergyTrade(countryId: string, imports: number, exports: number) {
    const s = this.countries[countryId];
    if (!s || ![imports, exports].every((v) => v >= 0 && v <= 1)) return;
    s.params.energyImportShare = imports; s.params.energyExportShare = exports;
    this.changed();
  }
  /** Same trade shares for every initialised country. */
  openEnergyMarket(share: number) {
    for (const id of Object.keys(this.countries)) this.setEnergyTrade(id, share, share);
  }
  importData(data: Dataset) { const count = applyDataset((id) => this.countries[id], data); this.changed(); return count; }
  entries() { return Object.entries(this.countries); }
  overview() { return worldOverview(this.countries); }
  get(id: string) { return this.countries[id]; }
  get count() { return Object.keys(this.countries).length; }

  update({ date }: ClockSnapshot) {
    const entries = Object.entries(this.countries);
    if (!entries.length) return;
    const events = this.ctx?.events;
    const market = date.endsWith('-01') ? energyMarket(entries.map(([, s]) => s)) : undefined;
    for (const [countryId, s] of entries) {
      if (date.endsWith('-01-01')) stepYear(s);
      if (date.endsWith('-01')) {
        // Settle the previous month's accumulated resource royalties before clearing its ledger.
        const before = { gdp: s.gdp.nominal, inflation: s.inflation, unemployment: unemploymentRate(s), production: s.gdp.real, budget: s.debt };
        const hadEnergy = s.energy.shortage > 0, hadFood = s.food.shortage > 0;
        stepMonth(s, date, market);
        const after = { gdp: s.gdp.nominal, inflation: s.inflation, unemployment: unemploymentRate(s), production: s.gdp.real, budget: s.debt };
      const names = { gdp: 'economy:gdp-changed', inflation: 'economy:inflation-changed', unemployment: 'economy:unemployment-changed', production: 'economy:production-changed', budget: 'economy:budget-updated' } as const;
      for (const key of Object.keys(names) as (keyof typeof names)[]) {
        // Only meaningful changes: more than one part in ten thousand (absolute for rates).
        const scale = key === 'inflation' || key === 'unemployment' ? 1 : Math.abs(before[key]) || 1;
        if (Math.abs(after[key] - before[key]) / scale > 1e-4) events?.emit(names[key], { countryId, value: after[key] });
      }
      if (!hadEnergy && s.energy.shortage > 0) events?.emit('economy:energy-shortage', { countryId });
        if (!hadFood && s.food.shortage > 0) events?.emit('economy:food-shortage', { countryId });
        // Start the new month's ledger only after the previous month was settled.
        s.resourceRevenue = 0; s.resourceGrossValue = 0; s.resourceProducerSurplus = 0;
        s.resourceProduction = {}; s.resourceRevenueByType = {};
      }
      for (const depositId of extractDay(s)) events?.emit('economy:resource-depleted', { countryId, depositId });
    }
    if (date.endsWith('-01-01')) events?.emit('economy:population-changed', { date });
    if (date.endsWith('-01')) events?.emit('economy:updated', { date, countries: entries.length });
    this.changed();
  }

  saveState() { return { version: 1, countries: this.countries }; }
  loadState(state: unknown) {
    const s = state as { version?: number; countries?: Record<string, CountryState> };
    if (s?.version !== 1 || !s.countries || Object.values(s.countries).some((c) => !c?.params || !Array.isArray(c.ages) || !Array.isArray(c.history))) {
      throw new Error('Invalid economy state');
    }
    this.countries = s.countries;
    // Backward-compatible defaults for saves created before the resource accounting schema.
    for (const country of Object.values(this.countries)) {
      country.deposits = (country.deposits ?? []).map(normalizeDeposit);
      country.resourceProduction ??= {}; country.resourceGrossValue ??= 0; country.resourceProducerSurplus ??= 0; country.resourceRevenueByType ??= {};
    }
    this.changed();
  }

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = () => this.version;
  private changed() { this.version += 1; this.listeners.forEach((fn) => fn()); }
}
export const economy = new EconomySystem();
