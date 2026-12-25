#!/usr/bin/env python3
"""Build explicitly non-authoritative Phase 8 resource scenario data from bundled OWID energy data."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
energy = json.loads((ROOT / 'public/data/energy.json').read_text())
conv = {
    'oil': {'unit': 'barrel', 'mwh_per_unit': 1.7, 'price': 70.0, 'cost': 32.0, 'royalty': 0.08},
    'gas': {'unit': 'cubic_metre', 'mwh_per_unit': 0.01055, 'price': 0.28, 'cost': 0.10, 'royalty': 0.06},
    'coal': {'unit': 'tonne', 'mwh_per_unit': 6.7, 'price': 95.0, 'cost': 42.0, 'royalty': 0.07},
}
countries = {}
for country_id, row in energy.get('countries', {}).items():
    deposits = []
    for resource, assumptions in conv.items():
        twh = float((row.get('fossilTWh') or {}).get(resource, 0) or 0)
        if twh <= 0:
            continue
        annual_units = twh * 1_000_000 / assumptions['mwh_per_unit']
        deposits.append({
            'id': f"scenario-{resource}-{country_id[-3:]}", 'type': resource,
            'reserves': annual_units * 25, 'dailyCapacity': annual_units / 365,
            'efficiency': 0.85, 'unit': assumptions['unit'],
            'reserveScope': 'NATIONAL_AGGREGATE', 'reserveStatus': 'SCENARIO',
            'productionStatus': 'SCENARIO', 'price': assumptions['price'],
            'cost': assumptions['cost'], 'royalty': assumptions['royalty'],
            'priceCurrency': 'USD', 'priceStatus': 'SCENARIO', 'fiscalStatus': 'SCENARIO',
            'locationStatus': 'UNKNOWN',
            'source': 'WORLD DOMINION scenario conversion of OWID annual fossil energy output; reserve life assumed at 25 years',
            'sourceUrl': 'https://github.com/owid/energy-data', 'sourceDate': energy.get('date', '2026-12-24'),
        })
    if deposits:
        countries[country_id] = {'deposits': deposits}

uranium_tonnes_year = {
    'KAZ': 21000, 'CAN': 7000, 'NAM': 8000, 'UZB': 3500, 'RUS': 2500, 'NER': 2000,
    'CHN': 1700, 'UKR': 500, 'USA': 500, 'ZAF': 200, 'IND': 600, 'AUS': 1200,
    'PAK': 50, 'IRN': 100,
}
for iso, annual_tonnes in uranium_tonnes_year.items():
    annual_kg = annual_tonnes * 1000
    countries.setdefault(f'country:{iso}', {'deposits': []})['deposits'].append({
        'id': f'scenario-uranium-{iso}', 'type': 'uranium', 'reserves': annual_kg * 20,
        'dailyCapacity': annual_kg / 365, 'efficiency': 0.8, 'unit': 'kg_U',
        'reserveScope': 'NATIONAL_AGGREGATE', 'reserveStatus': 'SCENARIO', 'productionStatus': 'SCENARIO',
        'price': 85.0, 'cost': 48.0, 'royalty': 0.05, 'priceCurrency': 'USD',
        'priceStatus': 'SCENARIO', 'fiscalStatus': 'SCENARIO', 'locationStatus': 'UNKNOWN',
        'source': 'WORLD DOMINION illustrative uranium scenario; not an official reserve or production estimate',
        'sourceUrl': 'scenario://world-dominion/phase8-resource-assumptions-v1', 'sourceDate': '2026-12-24',
    })

timber_million_m3 = {
    'USA':350,'CHN':330,'RUS':200,'CAN':150,'BRA':150,'IND':55,'IDN':65,'SWE':75,'FIN':60,'DEU':55,
    'FRA':50,'NOR':12,'POL':45,'AUT':19,'JPN':18,'AUS':30,'CHL':45,'NZL':35,'MYS':25,'VNM':25,
    'THA':20,'MEX':20,'ARG':15,'ZAF':17,'COD':12,'COG':8,'GAB':4,'CMR':8,'GHA':4,'CIV':5,
    'NGA':10,'TZA':5,'MOZ':5,'PNG':4,'PER':8,'COL':10,'ECU':5,'URY':10,'PRY':12,'ESP':18,'ITA':9,
    'TUR':22,'ROU':18,'UKR':15,'BLR':17,'KOR':4,'PRK':3,'KHM':3,'LAO':4,'MMR':8,'PHL':7,
}
for iso, annual_million_m3 in timber_million_m3.items():
    countries.setdefault(f'country:{iso}', {'deposits': []})['deposits'].append({
        'id': f'scenario-timber-{iso}', 'type': 'timber', 'reserves': None,
        'dailyCapacity': annual_million_m3 * 1_000_000 / 365, 'efficiency': 0.75, 'unit': 'm3',
        'reserveScope': 'UNKNOWN', 'reserveStatus': 'UNKNOWN', 'productionStatus': 'SCENARIO',
        'price': 65.0, 'cost': 38.0, 'royalty': 0.04, 'priceCurrency': 'USD',
        'priceStatus': 'SCENARIO', 'fiscalStatus': 'SCENARIO', 'locationStatus': 'UNKNOWN',
        'source': 'WORLD DOMINION illustrative renewable timber harvest scenario; standing-stock reserve is not estimated',
        'sourceUrl': 'scenario://world-dominion/phase8-resource-assumptions-v1', 'sourceDate': '2026-12-24',
    })

result = {
    'source': 'WORLD DOMINION Phase 8 scenario estimates (not verified statistics)',
    'url': 'scenario://world-dominion/phase8-resource-assumptions-v1', 'date': '2026-12-24',
    'quality': 'SCENARIO_ONLY',
    'methodology': {
        'fossil': 'OWID annual fossil-energy production TWh converted to physical units using assumed calorific values; reserves estimated at 25 years of production.',
        'uranium': 'Illustrative annual country production assumptions and reserve life of 20 years; not official estimates.',
        'timber': 'Illustrative annual industrial roundwood harvest assumptions; reserves remain UNKNOWN because timber is renewable and standing stock is not estimated.',
        'prices': 'USD simulation prices, extraction costs and generic royalty rates; not market quotations or country fiscal agreements.',
    },
    'countries': countries,
}
(ROOT / 'public/data/resource-scenarios.json').write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')))
print(f"Generated {len(countries)} country records and {sum(len(v['deposits']) for v in countries.values())} resource records")
