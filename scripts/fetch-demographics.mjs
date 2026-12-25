// World Bank (CC BY 4.0): latest non-empty value per country. Missing values stay missing.
import { writeFileSync } from 'node:fs';
const INDICATORS = { fertility: 'SP.DYN.TFRT.IN', lifeExpectancy: 'SP.DYN.LE00.IN', areaKm2: 'AG.LND.TOTL.K2', exchangeRate: 'PA.NUS.FCRF',
  urbanPct: 'SP.URB.TOTL.IN.ZS', agriLandPct: 'AG.LND.AGRI.ZS', irrigatedPct: 'AG.LND.IRIG.AG.ZS' };
const countries = {};
let failed = 0;
for (const [field, code] of Object.entries(INDICATORS)) {
  try {
    const res = await fetch(`https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&per_page=500&mrnev=1`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = (await res.json())[1];
    if (!Array.isArray(rows)) throw new Error('unexpected response');
    for (const r of rows) {
      if (r.value === null || !/^[A-Z]{3}$/.test(r.countryiso3code)) continue;
      const c = (countries[`country:${r.countryiso3code}`] ??= { years: {} });
      c[field] = r.value; c.years[field] = Number(r.date);
    }
  } catch (error) { failed += 1; console.warn(`${code}: ${error.message}`); }
}
if (failed === Object.keys(INDICATORS).length) throw new Error('No indicator could be fetched');
writeFileSync('public/data/demographics.json', JSON.stringify({ source: 'World Bank WDI (CC BY 4.0)', url: 'https://data.worldbank.org', date: new Date().toISOString().slice(0, 10), countries }));
console.log(`${Object.keys(countries).length} entries (includes regional aggregates, ignored on import)`);
