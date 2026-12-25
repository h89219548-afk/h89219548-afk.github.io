> **Update:** This earlier limited-repair audit is superseded by `PHASE8_FINAL_IMPLEMENTATION.md` (version 0.8.1), which adds scenario resource/demographic datasets and fixes monthly royalty settlement. The validation limitations in the newer report still apply.

# PHASE 8C Audit and Limited Repairs

Audit target: WORLD-DOMINION-PHASE08c.zip
Audit date: 2026-12-24
Project version in supplied archive: 0.7.0
Project phase in supplied archive: 7/12

## Scope and integrity

- ZIP entries: 303
- Uncompressed archive size: 2,088,349 bytes
- Existing package-lock.json: present
- Existing test files: 9
- Test cases found by static scan: 56
- The project was extracted and source/data files were inspected.
- This is an audit and limited repair snapshot, NOT an accepted or completed Phase 8 release.

## Confirmed data coverage

- Country/territory records: 249
- Administrative divisions: 5,046
- Countries with divisions: 200
- Country GDP/population baselines: 199 country records in baselines.json
- Currency records: 248
- Energy records: 215
- Resource/reserve records: 53 countries
- Existing reserve resource types: phosphate, iron, rare_earths, bauxite, copper, gold, cobalt, lithium, nickel
- Priority resources absent from reserves.json: oil, natural gas, uranium, timber
- DZA reserve record: phosphate only (2.2 billion tonnes in the supplied file)
- DZA energy record includes oil and gas production in TWh and electricity mix; this is not an oil/gas reserve dataset.
- demographics.json: absent from the archive. A fetch-demographics script exists, but no generated data file is bundled.
- Geography report: 0 geometries and 0 cities.

## Confirmed implementation gaps against the supplied Phase 8 Final specification

1. Resource records are represented as generic deposits. National aggregate scope and explicit location status are not modeled.
2. Oil, gas, uranium, and timber reserve records are absent.
3. Resource reserve units are not represented per resource in the UI; EconomyPanel displays all reserves as tonnes.
4. Existing reserve data has no benchmark prices. The deposit loader defaults price, cost, and royalty to zero.
5. extractDay() computes resourceRevenue from (price - cost) * royalty. With the bundled reserve data this produces no resource revenue.
6. No explicit price provenance, price unit, benchmark type, fiscal configuration provenance, or UNKNOWN/SCENARIO status is modeled for resource prices.
7. Annual production and reserve quantities are not cleanly separated in the data model.
8. Existing agriculture, industrial, crop, wage, and energy coefficients are scenario assumptions, as documented in sectors.ts and PHASE8.md. The interface partially discloses this, but provenance is not consistently attached to each parameter.
9. Demographic data is not bundled. The UI attempts to load demographics.json and reports it missing; a fetch script exists but its output is not in this ZIP.
10. The SavePanel country-name bug is confirmed: serialized player data is {version, player}, but App.tsx read activeCountryId from the outer object.
11. The post-load view selection has the same nested-player bug.
12. package.json/package-lock.json and gameConfig identify version 0.7.0 and phase 7, not Phase 8.
13. README.md still starts with Phase 04/12 and includes stale setup instructions.
14. No evidence of actual Android-device performance testing is included.

## Limited repairs applied in this snapshot

- Added activeCountryIdFromSerialized(), which reads the current nested {version, player} envelope and a legacy flat shape safely.
- Fixed save-list country name resolution to use the nested player identifier.
- Fixed post-load navigation to return to the country screen when a controlled country is present.
- Added regression tests for the serialized-player helper.
- Updated package.json and package-lock.json to 0.8.0.
- Updated gameConfig to version 0.8.0 and phase 8.
- Updated the README title and basic project upload instructions.

## Execution results

Environment:
- Node.js: v22.16.0
- npm: 10.9.2

Commands:
- npm ci --ignore-scripts --no-audit --no-fund: timed out after 120 seconds.
- npm ci --offline --ignore-scripts --no-audit --no-fund: failed with ENOTCACHED because a required package tarball was not in the local npm cache.
- npm test -- --reporter=dot: not executed; failed because vitest was not installed (vitest: not found).
- tsc --noEmit: failed before project checking because @types/node and vite/client type definitions were unavailable.
- Production build: not verified; dependencies could not be installed.

Therefore no test pass or production build success is claimed.

## Acceptance status

NOT ACCEPTED as Phase 8 Final.

The limited repairs above do not implement the missing natural-resource model, price market, resource revenue integration, full provenance model, or verified demographic dataset. Those remain required before Phase 8 can be considered complete.

## Addendum: resource implementation work after the limited-repair snapshot

The follow-up implementation is documented in `PHASE8_FINAL_IMPLEMENTATION.md`. It adds resource units/status/provenance, national aggregate classification, production tracking when reserves are unknown, gross-value royalty accounting, editable scenario terms, monthly budget integration, and backward-compatible save normalization. It also adds regression tests. The execution limitations above still apply: the complete Vitest suite and production build have not been verified.
