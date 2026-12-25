import { writeFile } from 'node:fs/promises';
const YEAR = '2024';
const load = async (name) => {
  const res = await fetch(`https://raw.githubusercontent.com/datasets/${name}/main/data/${name}.csv`);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  const out = {};
  for (const line of (await res.text()).trim().split(/\r?\n/).slice(1)) {
    const [value, year, code] = line.split(',').reverse();
    if (year === YEAR && Number(value) > 0) out[code] = Number(value);
  }
  return out;
};
const [gdp, population] = await Promise.all([load('gdp'), load('population')]);
const ids = JSON.parse(await (await import('node:fs/promises')).readFile('public/data/countries.json', 'utf8')).map((c) => c.id);
const countries = {};
for (const id of ids) {
  const code = id.split(':')[1];
  if (gdp[code] && population[code]) countries[id] = { gdp: gdp[code], population: population[code] };
}
await writeFile('public/data/baselines.json', JSON.stringify({
  year: Number(YEAR), currency: 'USD (current)', units: { gdp: 'USD per year', population: 'persons' }, quality: 'third-party mirror of World Bank WDI', retrieved: new Date().toISOString().slice(0, 10),
  sources: [
    { field: 'gdp', name: 'World Bank NY.GDP.MKTP.CD', url: 'https://github.com/datasets/gdp', license: 'CC-BY-4.0' },
    { field: 'population', name: 'World Bank SP.POP.TOTL', url: 'https://github.com/datasets/population', license: 'ODC-PDDL-1.0' },
  ],
  countries,
}));
console.log('countries with GDP+population:', Object.keys(countries).length, 'of', ids.length);
