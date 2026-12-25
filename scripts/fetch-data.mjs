// npm run data — downloads Natural Earth + GeoNames into data-raw/ and merges them into public/data.
import { inflateRawSync } from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
const GN = 'https://download.geonames.org/export/dump/';
mkdirSync('data-raw', { recursive: true });
mkdirSync('public/data/cities', { recursive: true });

async function get(base, name) {
  const path = `data-raw/${name}`;
  if (!existsSync(path)) {
    console.log('download', name);
    const res = await fetch(base + name);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  }
  return path;
}
/** Reads the first entry of a zip, so no system unzip tool is needed. */
function unzipFirst(zip) {
  const entry = zip.indexOf(Buffer.from([0x50, 0x4b, 1, 2]));
  const size = zip.readUInt32LE(entry + 20);
  const local = zip.readUInt32LE(entry + 42);
  const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
  const data = zip.subarray(start, start + size);
  return zip.readUInt16LE(entry + 10) === 8 ? inflateRawSync(data) : data;
}
const read = (p) => readFileSync(p, 'utf8');
const json = (p) => JSON.parse(read(p));
const save = (p, v) => writeFileSync(p, JSON.stringify(v));

const admin0 = json(await get(NE, 'ne_50m_admin_0_countries.geojson'));
const admin1 = json(await get(NE, 'ne_10m_admin_1_states_provinces.geojson'));
const info = read(await get(GN, 'countryInfo.txt'));
if (!existsSync('data-raw/cities15000.txt')) {
  writeFileSync('data-raw/cities15000.txt', unzipFirst(readFileSync(await get(GN, 'cities15000.zip'))));
}

const countries = json('public/data/countries.json');
const byIso3 = new Map(countries.map((c) => [c.iso3, c]));
const byIso2 = new Map(countries.map((c) => [c.iso2, c]));
const report = { unmatchedCountries: [], unmatchedDivisions: 0, rejectedCities: [] };

for (const { properties: p, geometry } of admin0.features) {
  const c = byIso3.get([p.ISO_A3, p.ISO_A3_EH, p.ADM0_A3].find((k) => byIso3.has(k)));
  if (!c || !geometry || (c.geometry && p.ISO_A3 !== c.iso3)) { report.unmatchedCountries.push(p.ADM0_A3); continue; }
  c.geometry = geometry;
  if (p.NAME_AR) c.names.ar = p.NAME_AR;
  Object.assign(c.metadata, { neType: p.TYPE, geometrySource: 'Natural Earth' });
  if (p.POP_EST > 0 && p.POP_YEAR > 0) Object.assign(c.metadata, { population: p.POP_EST, populationYear: p.POP_YEAR });
}

for (const row of info.split('\n')) {
  if (!row || row.startsWith('#')) continue;
  const f = row.split('\t');
  const c = byIso2.get(f[0]);
  if (!c) continue;
  for (const [key, value] of [['capital', f[5]], ['areaKm2', Number(f[6])], ['continent', f[8]], ['currency', f[10]], ['languages', f[15]]]) {
    if (value) c.metadata[key] = value;
  }
}

const shapes = new Map(admin1.features.map((f) => [f.properties.iso_3166_2, f]));
for (const c of countries) {
  const path = `public/data/divisions/${c.iso2}.json`;
  if (!existsSync(path)) continue;
  const divisions = json(path);
  for (const d of divisions) {
    const shape = shapes.get(d.iso3166_2);
    if (!shape?.geometry) { report.unmatchedDivisions++; continue; }
    d.geometry = shape.geometry;
    if (shape.properties.name_ar) d.names.ar = shape.properties.name_ar;
  }
  save(path, divisions);
}

const cities = {};
const provenance = { source: 'GeoNames', license: 'CC BY 4.0', importedAt: new Date().toISOString().slice(0, 10) };
const seen = new Set();
for (const row of read('data-raw/cities15000.txt').split('\n')) {
  if (!row.trim()) continue;
  const f = row.split('\t');
  const country = byIso2.get(f[8]);
  const lat = Number(f[4]), lng = Number(f[5]);
  if (f.length < 19 || !country || !f[4] || !f[5] || !(Math.abs(lat) <= 90 && Math.abs(lng) <= 180) || seen.has(f[0])) {
    report.rejectedCities.push(f[0]);
    continue;
  }
  seen.add(f[0]);
  (cities[f[8]] ??= []).push({
    id: `city:gn${f[0]}`, type: 'city', names: { und: f[1] }, countryId: country.id,
    geometry: { type: 'Point', coordinates: [lng, lat] },
    metadata: { population: Number(f[14]), capital: f[7] === 'PPLC', recordDate: f[18].trim() },
    provenance,
  });
}
for (const [iso2, list] of Object.entries(cities)) {
  save(`public/data/cities/${iso2}.json`, list.sort((a, b) => b.metadata.population - a.metadata.population));
}
save('public/data/countries.json', countries);
Object.assign(report, { countriesWithGeometry: countries.filter((c) => c.geometry).length, cities: seen.size });
save('public/data/import-report.json', report);
console.log({ ...report, unmatchedCountries: report.unmatchedCountries.length, rejectedCities: report.rejectedCities.length });
