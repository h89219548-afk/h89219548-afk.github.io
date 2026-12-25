# Phase 8 resource and demographic scenario assumptions

These values are intentionally **SCENARIO**, not verified national statistics. They make the sandbox playable while preserving a visible distinction between imported observations and temporary assumptions.

## Fossil fuels

The bundled OWID `fossilTWh` annual energy production values are converted to physical units using assumed energy contents:

- Oil: 1.7 MWh per barrel.
- Natural gas: 0.01055 MWh per cubic metre.
- Coal: 6.7 MWh per tonne.

Annual physical production is divided by 365 for daily capacity. Illustrative reserves are set to 25 years of that annual production. The result is a game estimate, not a reported reserve inventory. The OWID source describes energy production; it does not provide these physical reserve estimates.

## Uranium

A short country table of illustrative annual production assumptions is converted to kg U/day. Scenario reserves are set to 20 years of assumed production. These values are not official mine production or reserve statements.

## Timber

Illustrative annual industrial roundwood harvest assumptions are converted to m³/day. Standing-stock reserves remain `null`/`UNKNOWN`: renewable timber stock is not inferred from harvest flow. No specific forest location is claimed.

## Prices and government revenue

Prices and extraction costs are USD simulation inputs per physical unit. Royalty rates are generic scenario parameters. They are not live market prices, taxes, production-sharing contracts, or country-specific laws. The game applies the configured royalty to gross production value; it does not model the full fiscal regime.

## Demographics

The bundled demographic profiles use broad regional/low-fertility scenario clusters for fertility, life expectancy and urban share. They are not official country-level estimates. When verified World Bank data becomes available, import it to supersede the corresponding scenario facts.

## Regeneration

- Rebuild fossil scenario rows from the bundled energy dataset with `python3 scripts/build-resource-scenarios.py`.
- The script intentionally labels every generated row `SCENARIO` and keeps timber reserves unknown.
- Do not describe national aggregate figures as mine locations or allocate them to provinces without verified spatial data.
