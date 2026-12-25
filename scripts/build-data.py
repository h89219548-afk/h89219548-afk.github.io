"""Builds reserves.json, energy.json, currencies.json.
usage: python3 scripts/build-data.py <mineral-statistics.csv> <owid-energy-data.csv>
Sources: github.com/datasets/world-mineral-production (USGS MCS 2026), github.com/owid/energy-data, CLDR via Babel."""
import csv, json, sys, datetime
from babel.numbers import get_territory_currencies

countries = [c for c in json.load(open('public/data/countries.json', encoding='utf-8')) if c.get('iso3')]
ids = {c['iso3']: c['id'] for c in countries}
names = {v.lower(): c['id'] for c in countries for v in c['names'].values()}
for alias, iso in {'United States': 'USA', 'Russia': 'RUS', 'Iran': 'IRN', 'Turkey': 'TUR', 'Turkiye': 'TUR', 'Vietnam': 'VNM',
                   'Bolivia': 'BOL', 'Venezuela': 'VEN', 'Tanzania': 'TZA', 'Congo (Kinshasa)': 'COD', 'Congo (Brazzaville)': 'COG',
                   'Burma': 'MMR', 'Korea, Republic of': 'KOR', 'Korea, North': 'PRK', 'Laos': 'LAO', "Côte d’Ivoire": 'CIV',
                   "Cote d'Ivoire": 'CIV', 'Syria': 'SYR'}.items():
    names[alias.lower()] = ids[iso]
today = datetime.date.today().isoformat()

def write(name, source, url, data):
    json.dump({'source': source, 'url': url, 'date': today, 'countries': data},
              open(f'public/data/{name}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(name, len(data))

# commodity -> (type, reserve detail, reserve factor to tonnes, production detail, production factor)
M = {'Iron Ore': ('iron', 'Reserves (million metric tons): Crude ore', 1e6, 'Mine production: Usable ore', 1e3),
     'Copper': ('copper', 'Reserves', 1e3, 'Mine production', 1e3),
     'Bauxite': ('bauxite', 'Bauxite reserves', 1e3, 'Bauxite, mine production', 1e3),
     'Phosphate Rock': ('phosphate', 'Reserves', 1e3, 'Mine production', 1e3),
     'Rare Earths': ('rare_earths', 'Reserves', 1, 'Mine production', 1),
     'Lithium': ('lithium', 'Reserves', 1, 'Mine production', 1),
     'Gold': ('gold', 'Reserves', 1, 'Mine production', 1),
     'Cobalt': ('cobalt', 'Reserves', 1, 'Mine production', 1),
     'Nickel': ('nickel', 'Reserves', 1, 'Mine production', 1)}
found, unmatched = {}, set()
for r in csv.DictReader(open(sys.argv[1], encoding='utf-8')):
    spec = M.get(r['commodity'])
    if not spec or not r['value']:
        continue
    kind, rd, rf, pd, pf = spec
    reserve = r['measure'] == 'Reserves' and r['detail'] == rd
    production = r['measure'] == 'Production' and r['detail'] == pd and r['year'] == '2025'
    if not (reserve or production):
        continue
    cid = names.get(r['country'].lower())
    if not cid:
        unmatched.add(r['country']); continue
    d = found.setdefault(cid, {}).setdefault(kind, {'id': f'{kind}-{cid[-3:]}', 'type': kind, 'reserves': None, 'dailyCapacity': 0})
    if reserve:
        d['reserves'] = float(r['value']) * rf
    else:
        d['dailyCapacity'] = round(float(r['value']) * pf / 365, 4)
write('reserves', 'USGS Mineral Commodity Summaries 2026 (national totals, tonnes; public domain)',
      'https://www.sciencebase.gov/catalog/item/69837e43b66b01367d7ec7c7', {c: {'deposits': list(v.values())} for c, v in sorted(found.items())})
print('unmatched:', sorted(unmatched))

SRC = {'oil': 'oil', 'gas': 'gas', 'coal': 'coal', 'nuclear': 'nuclear', 'hydro': 'hydro', 'solar': 'solar', 'wind': 'wind'}
energy = {}
num = lambda v: float(v) if v else None
for r in csv.DictReader(open(sys.argv[2], encoding='utf-8')):
    cid = ids.get(r['iso_code'])
    if not cid:
        continue
    e = energy.setdefault(cid, {})
    mix = {k: num(r[f'{v}_electricity']) for k, v in SRC.items()}
    other = [num(r[f'{v}_electricity']) for v in ('biofuel', 'other_renewable_exc_biofuel')]
    mix['other'] = sum(x for x in other if x) if any(x is not None for x in other) else 0
    total = sum(x for x in mix.values() if x is not None)
    if all(mix[k] is not None for k in ('coal', 'gas', 'oil', 'hydro')) and total > 0:
        e['energyMix'] = {k: round((x or 0) / total, 5) for k, x in mix.items()}
        e['energyMixYear'] = int(r['year'])
    for fuel in ('oil', 'gas', 'coal'):
        v = num(r[f'{fuel}_production'])
        if v is not None:
            e.setdefault('fossilTWh', {})[fuel] = v
write('energy', 'Our World in Data energy dataset (CC BY 4.0): electricity mix and fossil fuel production, latest year',
      'https://github.com/owid/energy-data', {c: v for c, v in sorted(energy.items()) if v})

cur = {}
for c in countries:
    codes = get_territory_currencies(c['iso2']) if c.get('iso2') else []
    if codes:
        cur[c['id']] = {'currency': codes[0]}
write('currencies', 'Unicode CLDR via Babel (Unicode licence)', 'https://cldr.unicode.org', cur)
