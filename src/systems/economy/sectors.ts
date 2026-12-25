import type { CountryState, Deposit } from './EconomySystem';
// Coefficients below are scenario assumptions, not statistics.
/** [share of industry, energy per unit of output, required inputs] */
export const INDUSTRIES: Record<string, [number, number, string[]]> = {
  manufacturing: [0.35, 0.0012, ['iron', 'timber']], construction: [0.2, 0.0006, ['iron', 'timber']],
  chemicals: [0.1, 0.0022, ['oil', 'gas', 'phosphate']], steel: [0.08, 0.003, ['iron', 'coal']],
  electronics: [0.08, 0.0008, ['copper', 'rare_earths', 'lithium']], automotive: [0.07, 0.001, ['iron', 'bauxite', 'lithium']],
  textiles: [0.05, 0.0007, ['oil']], food: [0.07, 0.0009, ['phosphate']],
};
/** [land share, relative yield, irrigated share, harvest peak month] */
export const CROPS: Record<string, [number, number, number, number]> = {
  wheat: [0.3, 1, 0.3, 6], rice: [0.25, 1, 0.8, 10], maize: [0.25, 1, 0.3, 9], vegetables: [0.12, 1, 0.7, 5], other: [0.08, 1, 0.2, 8],
};
/** [capacity factor, fuel] */
export const PLANTS: Record<string, [number, string?]> = {
  oil: [0.5, 'oil'], gas: [0.55, 'gas'], coal: [0.6, 'coal'], nuclear: [0.85, 'uranium'], hydro: [0.4], solar: [0.22], wind: [0.32], other: [0.5],
};
/** 0..1. Unknown inputs count as available; a country whose known deposits are all exhausted has none. */
export function supplyOf(s: CountryState, type: string) {
  const known = s.deposits.filter((d) => d.type === type && d.reserves !== null);
  if (known.length && known.every((d) => d.reserves! <= 0)) return 0;
  return Math.min(1, Math.max(0, s.params.inputSupply?.[type] ?? 1));
}
const access = (s: CountryState, inputs: string[]) => Math.min(...inputs.map((i) => supplyOf(s, i)));
export const industryFactor = (s: CountryState) => Object.values(INDUSTRIES).reduce((t, [share, , inputs]) => t + share * access(s, inputs), 0);
export function powerPlants(s: CountryState) {
  const p = s.params;
  return Object.fromEntries(Object.entries(p.energyMix).map(([name, share]) => {
    const [factor, fuel] = PLANTS[name]!;
    const installed = p.energyCapacity * share * p.energyEfficiency / factor;
    return [name, { installed, generated: installed * factor * (fuel ? supplyOf(s, fuel) : 1) }];
  }));
}
export function harvestCrops(s: CountryState, month: number, energyFactor: number) {
  // Fertilizer (phosphate) and farm labour relative to the starting workforce ratio; both assumptions.
  const people = s.ages.reduce((a, b) => a + b, 0);
  const startRatio = s.params.ages[1]! * s.params.participation;
  const labour = people > 0 && startRatio > 0 ? Math.min(1, s.labor / people / startRatio) : 0;
  const inputs = (0.7 + 0.3 * supplyOf(s, 'phosphate')) * labour;
  return Object.fromEntries(Object.entries(CROPS).map(([name, [land, yld, irrigated, peak]]) => {
    // A sourced irrigated share of farm land, when imported, replaces the per-crop assumption.
    const water = Math.min(1, s.facts?.irrigatedPct !== undefined ? s.facts.irrigatedPct / 100 : irrigated * (s.params.irrigation ?? 1));
    const season = 1 + 0.4 * Math.cos(((month - peak) / 12) * 2 * Math.PI);
    return [name, s.params.foodYield * land * yld * (water + (1 - water) * season) * energyFactor * inputs];
  }));
}
export function sectorMonth(s: CountryState) {
  const p = s.params, total = industryFactor(s);
  s.sectorState = Object.fromEntries(Object.entries(INDUSTRIES).map(([name, [share, , inputs]]) => {
    const a = access(s, inputs);
    const output = total > 0 ? s.gdp.real * p.sectors.industry * share * a / total : 0;
    const change = Math.min(p.maxPriceStep, Math.max(-p.maxPriceStep, s.inflation + p.priceK * (1 / Math.max(a, 0.05) - 1)));
    const price = (s.sectorState?.[name]?.price ?? 100) * (1 + change);
    const workers = s.employed * p.sectors.industry * share;
    return [name, { output, price, workers, wage: workers > 0 ? 0.55 * output * price / 100 / workers : 0 }];
  }));
}
export interface Facts { source: string; url: string; date: string; provenance?: { source: string; url: string; date: string }[]; areaKm2?: number; fertility?: number; lifeExpectancy?: number; currency?: string; exchangeRate?: number; years?: Record<string, number>; urbanPct?: number; agriLandPct?: number; irrigatedPct?: number; energyMixYear?: number; fossilTWh?: Record<string, number> }
export interface Dataset { source: string; url: string; date: string; countries: Record<string, Partial<Facts> & { deposits?: Partial<Deposit>[]; energyMix?: Record<string, number> }> }
/** Imports sourced data (e.g. prepared from USGS or the World Bank). Rejects unsourced files. */
export function applyDataset(get: (id: string) => CountryState | undefined, data: Dataset) {
  if (!data?.source || !data.url || !data.date || !data.countries) throw new Error('source, url, date and countries are required');
  const ok = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  let applied = 0;
  for (const [id, { deposits, energyMix, ...facts }] of Object.entries(data.countries)) {
    const s = get(id);
    if (!s) continue;
    for (const v of [facts.areaKm2, facts.fertility, facts.lifeExpectancy, facts.exchangeRate, facts.urbanPct, facts.agriLandPct, facts.irrigatedPct]) if (v !== undefined && !ok(v)) throw new Error(`Invalid value: ${id}`);
    if (energyMix && (Object.entries(energyMix).some(([k, v]) => !PLANTS[k] || !ok(v)) || Math.abs(Object.values(energyMix).reduce((a, b) => a + b, 0) - 1) > 0.01)) throw new Error(`Invalid energy mix: ${id}`);
    const list = deposits?.map((d): Deposit => {
      if (!d.id || !d.type || (d.reserves != null && !ok(d.reserves))) throw new Error(`Invalid deposit: ${id}`);
      const dailyCapacity = d.dailyCapacity ?? 0, efficiency = d.efficiency ?? 1, price = d.price ?? 0, cost = d.cost ?? 0, royalty = d.royalty ?? 0;
      if (![dailyCapacity, efficiency, price, cost, royalty].every(ok) || efficiency > 1 || royalty > 1) throw new Error(`Invalid resource terms: ${id}`);
      const units: Record<string, Deposit['unit']> = { oil: 'barrel', gas: 'cubic_metre', uranium: 'kg_U', timber: 'm3', coal: 'tonne', phosphate: 'tonne', iron: 'tonne', rare_earths: 'tonne', bauxite: 'tonne', copper: 'tonne', gold: 'tonne', cobalt: 'tonne', lithium: 'tonne', nickel: 'tonne' };
      return { id: d.id, type: d.type, regionId: d.regionId, reserves: d.reserves ?? null, dailyCapacity,
        efficiency, price, cost, royalty, source: d.source ?? data.source, unit: d.unit ?? units[d.type] ?? 'tonne',
        reserveScope: d.reserveScope ?? (d.regionId ? 'REGIONAL' : 'NATIONAL_AGGREGATE'), reserveStatus: d.reserveStatus ?? (d.reserves == null ? 'UNKNOWN' : 'VERIFIED'),
        productionStatus: d.productionStatus ?? (dailyCapacity > 0 ? 'VERIFIED' : 'UNKNOWN'), priceStatus: d.priceStatus ?? (price > 0 ? 'SCENARIO' : 'UNKNOWN'), fiscalStatus: d.fiscalStatus ?? 'UNKNOWN',
        priceCurrency: d.priceCurrency ?? 'SCU', sourceUrl: d.sourceUrl ?? data.url, sourceDate: d.sourceDate ?? data.date, locationStatus: d.locationStatus ?? (d.regionId ? 'KNOWN' : 'UNKNOWN') };
    });
    const sources = [...new Set([...(s.facts?.source.split(' | ') ?? []), data.source])].join(' | ');
    const provenance = [...(s.facts?.provenance ?? []), { source: data.source, url: data.url, date: data.date }]
      .filter((item, index, all) => all.findIndex((x) => x.source === item.source && x.url === item.url && x.date === item.date) === index);
    if (Object.keys(facts).length || energyMix || list) s.facts = { ...s.facts, ...facts, source: sources, url: data.url, date: data.date, provenance };
    if (energyMix) s.params.energyMix = { ...s.params.energyMix, ...energyMix };
    if (facts.urbanPct !== undefined) s.params.urbanShare = Math.min(1, facts.urbanPct / 100);
    if (list) {
      // Keep records from other datasets (e.g. verified minerals plus scenario fossil fuels).
      // A matching id is replaced so re-importing the same file is idempotent.
      const incomingIds = new Set(list.map((d) => d.id));
      s.deposits = [...s.deposits.filter((d) => !incomingIds.has(d.id)), ...list];
    }
    applied += 1;
  }
  return applied;
}
const CONTINENTS: Record<string, string> = {
  'أفريقيا': 'DZA AGO BEN BWA BFA BDI CPV CMR CAF TCD COM COG COD CIV DJI EGY GNQ ERI SWZ ETH GAB GMB GHA GIN GNB KEN LSO LBR LBY MDG MWI MLI MRT MUS MAR MOZ NAM NER NGA RWA STP SEN SYC SLE SOM ZAF SSD SDN TZA TGO TUN UGA ZMB ZWE',
  'آسيا': 'AFG ARM AZE BHR BGD BTN BRN KHM CHN CYP GEO HKG IND IDN IRN IRQ ISR JPN JOR KAZ KWT KGZ LAO LBN MAC MYS MDV MNG MMR NPL PRK OMN PAK PSE PHL QAT SAU SGP KOR LKA SYR TWN TJK THA TLS TUR TKM ARE UZB VNM YEM',
  'أوروبا': 'ALB AND AUT BLR BEL BIH BGR HRV CZE DNK EST FIN FRA DEU GRC HUN ISL IRL ITA LVA LIE LTU LUX MLT MDA MCO MNE NLD MKD NOR POL PRT ROU RUS SMR SRB SVK SVN ESP SWE CHE UKR GBR',
  'الأمريكتان': 'ATG ARG ABW BHS BRB BLZ BMU BOL BRA CAN CHL COL CRI CUB DMA DOM ECU SLV GRD GTM GUY HTI HND JAM MEX NIC PAN PRY PER PRI KNA LCA VCT SUR TTO USA URY VEN',
  'أوقيانوسيا': 'AUS FJI KIR MHL FSM NRU NZL PLW PNG WSM SLB TON TUV VUT',
};
export function continentSummaries(all: [string, CountryState][]) {
  const out: Record<string, { countries: number; gdp: number; population: number; extractionPerDay: Record<string, number> }> = {};
  const real = all.some(([, s]) => s.baseline);
  for (const [id, s] of all) {
    if (!!s.baseline !== real) continue; // never mix USD with scenario units
    const name = Object.keys(CONTINENTS).find((k) => CONTINENTS[k]!.includes(id.slice(-3))) ?? 'غير مصنف';
    const r = (out[name] ??= { countries: 0, gdp: 0, population: 0, extractionPerDay: {} });
    r.countries += 1; r.gdp += s.gdp.nominal; r.population += s.ages.reduce((a, b) => a + b, 0);
    for (const d of s.deposits) {
      if (d.dailyCapacity <= 0 || (d.reserves !== null && d.reserves <= 0)) continue;
      const amount = d.reserves === null ? d.dailyCapacity * d.efficiency : Math.min(d.reserves, d.dailyCapacity * d.efficiency);
      r.extractionPerDay[d.type] = (r.extractionPerDay[d.type] ?? 0) + amount;
    }
  }
  return out;
}

export function worldProduction(all: [string, CountryState][]) {
  const out: Record<string, number> = {};
  for (const summary of Object.values(continentSummaries(all))) {
    for (const [type, v] of Object.entries(summary.extractionPerDay)) out[type] = (out[type] ?? 0) + v;
  }
  return out;
}
