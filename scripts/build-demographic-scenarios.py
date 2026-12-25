#!/usr/bin/env python3
"""Generate broad, explicitly non-authoritative demographic profiles for sandbox play."""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
baselines = json.loads((ROOT / 'public/data/baselines.json').read_text())
africa = set('DZA AGO BEN BWA BFA BDI CPV CMR CAF TCD COM COG COD CIV DJI EGY GNQ ERI SWZ ETH GAB GMB GHA GIN GNB KEN LSO LBR LBY MDG MWI MLI MRT MUS MAR MOZ NAM NER NGA RWA STP SEN SYC SLE SOM ZAF SSD SDN TZA TGO TUN UGA ZMB ZWE'.split())
latam = set('ATG ARG ABW BHS BRB BLZ BMU BOL BRA CAN CHL COL CRI CUB DMA DOM ECU SLV GRD GTM GUY HTI HND JAM MEX NIC PAN PRY PER PRI KNA LCA VCT SUR TTO USA URY VEN'.split())
mena = set('DZA EGY IRN IRQ ISR JOR KWT LBN LBY MAR OMN PSE QAT SAU SYR TUN TUR ARE YEM BHR'.split())
lowfert = set('JPN KOR SGP TWN HKG MAC ITA ESP PRT GRC DEU FRA AUT CHE NLD BEL DNK SWE NOR FIN ISL GBR IRL CAN USA AUS NZL'.split())
midasia = set('CHN IND IDN PAK BGD VNM THA MYS PHL LKA NPL KHM LAO MMR AFG KAZ UZB TJK KGZ TKM MNG'.split())
easteur = set('RUS UKR BLR MDA GEO ARM AZE SRB BIH ALB MKD MNE BGR ROU HRV HUN POL CZE SVK SVN EST LVA LTU'.split())
countries = {}
for cid in baselines['countries']:
    iso = cid[-3:]
    if iso in lowfert: profile = (1.55, 81.0, 82.0)
    elif iso in africa: profile = (4.1, 64.0, 48.0)
    elif iso in mena: profile = (2.7, 73.0, 68.0)
    elif iso in latam: profile = (2.0, 75.0, 79.0)
    elif iso in midasia: profile = (2.2, 72.0, 58.0)
    elif iso in easteur: profile = (1.75, 74.0, 68.0)
    else: profile = (2.25, 73.0, 62.0)
    countries[cid] = {'fertility': profile[0], 'lifeExpectancy': profile[1], 'urbanPct': profile[2]}
result = {
    'source': 'WORLD DOMINION demographic scenario profiles (coarse assumptions; not official country estimates)',
    'url': 'scenario://world-dominion/phase8-demographic-assumptions-v1', 'date': '2026-12-24',
    'quality': 'SCENARIO_ONLY',
    'methodology': 'Broad regional and low-fertility profiles used only to make the simulation playable until verified country-level indicators are supplied. Values are scenario inputs, not official observations.',
    'countries': countries,
}
(ROOT / 'public/data/demographics.json').write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')))
print(f'Generated scenario profiles for {len(countries)} countries')
