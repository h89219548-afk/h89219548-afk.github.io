# WORLD DOMINION — Phase 8 final implementation candidate

Date: 2026-12-24  
Version: 0.8.1  
Status: **Feature implementation complete for this candidate; full package build and Vitest certification remain blocked by dependency installation timeout.**

## Implemented in this completion pass

1. Added `public/data/resource-scenarios.json`: 325 explicitly marked scenario resource records across 125 countries.
2. Fossil fuel scenario production is derived from the bundled OWID annual fossil-energy output (`fossilTWh`) and converted with declared calorific assumptions: oil 1.7 MWh/barrel, gas 0.01055 MWh/m³, coal 6.7 MWh/tonne. Daily capacities are annual physical output divided by 365; illustrative reserve lives are set to 25 years. These are model estimates, not official reserve figures.
3. Added 14 illustrative uranium country records. Annual production assumptions are converted to kg U/day and scenario reserves use a 20-year assumed production life. They are not official reserve or mine-production data.
4. Added 51 illustrative timber harvest records. Timber has daily production capacity but `reserves: null` and `reserveStatus: UNKNOWN`; the game does not invent a fixed standing-stock reserve for a renewable resource.
5. Added scenario prices, extraction costs and generic royalty rates for resources. Prices are USD simulation assumptions per physical unit, not live quotations or country-specific fiscal laws. Every such record is tagged `SCENARIO`.
6. Added `public/data/demographics.json` with broad regional/low-fertility scenario profiles for fertility, life expectancy and urban share across the 199 baseline countries. The file is explicitly labelled as scenario data and can be superseded by verified World Bank data.
7. The economy loader now imports resource scenarios and scenario demographics automatically after the sourced datasets.
8. Dataset imports now merge deposits by ID instead of replacing unrelated resource records. Re-importing the same dataset is idempotent, and verified USGS mineral records coexist with scenario fossil-fuel/uranium/timber records.
9. Fixed monthly resource settlement: royalties accumulated during the previous month are now included in the budget before the ledger is reset. Previously, the monthly reset could discard most of the month's resource revenue.
10. Global production summaries now include resources with unknown reserves when a production flow is available, so renewable timber production and other known flows are not silently omitted. Resource units are displayed per resource rather than presenting every output as tonnes.
11. Added reproducible generators: `python3 scripts/build-resource-scenarios.py` and `python3 scripts/build-demographic-scenarios.py`.
12. Added methodology documentation at `docs/RESOURCE_SCENARIO_ASSUMPTIONS.md` and updated version metadata to 0.8.1.
13. Existing backward-compatible save normalization remains in place; resource records, reserve status, price/fiscal terms, and monthly accounting fields remain serializable.

## Data coverage in this candidate

- Baseline population/GDP: 199 countries from the bundled baseline file.
- Scenario demographics: 199 countries.
- Resource scenario file: 125 countries, 325 records total.
- Oil: 100 country records; gas: 95; coal: 65; uranium: 14; timber: 51. Counts overlap by country.
- Existing mineral reserve dataset remains separate and retains its source/status labels. Scenario records do not overwrite verified mineral records.
- No mine coordinates, regional allocations, country-specific fiscal contracts, or official reserve inventories are fabricated.

## Validation actually performed

- TypeScript/TSX syntax transpilation: 67 files checked, zero syntax diagnostics.
- Direct Node runtime smoke checks passed for importing all bundled datasets, retaining Algeria's verified phosphate record alongside scenario oil/gas records, keeping timber reserves unknown, including oil/timber in global production, monthly royalty settlement, and save/load persistence.
- Scenario data inspection: 325 resource records across 125 country keys; 199 demographic profiles.
- `npm ci --ignore-scripts --no-audit --no-fund` timed out in the execution environment.
- Global `tsc --noEmit` could not begin project typechecking because `@types/node` and `vite/client` were not installed.
- Vitest suite and Vite production build therefore remain **unverified**. Do not claim they passed.

## Remaining release gate

Run on a network-enabled development environment:

```bash
npm ci
npm test
npm run typecheck
npm run build
```

Then perform browser/mobile checks for loading, save/restore, date advancement, economy panels, and the world map. This ZIP is the most complete Phase 8 candidate produced here, but it is not certified production-ready until those commands and device checks pass.

## Important interpretation

Scenario values are deliberately playable estimates, not factual claims. Replace them with verified country-level data when available. Timber reserve stock remains unknown. Fossil reserve-life assumptions and uranium/timber production assumptions are configurable model scaffolding, not official inventories.
