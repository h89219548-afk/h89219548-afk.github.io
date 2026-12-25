# Phase 9 — Internal Politics Architecture

## Runtime integration

`PoliticalSystem` is registered in the existing `SystemRegistry` after `EconomySystem`. It consumes the existing `ClockSnapshot`; it does not create another clock. It advances political country records on the first day of each simulation month and retains a deterministic per-country seed for initial synthetic scenarios and rule-based AI decisions.

The App initializes political records for every loaded country and territory from the existing `GeoRepository`. Detailed regional records are added lazily from the existing administrative-division repository when a country is opened. No duplicate geographic country database is created.

The system participates in the existing `SystemRegistry.saveStates/loadStates` path. Its save envelope is version 1 and validates required structures before applying state. Existing saves without a politics entry use the registry's existing `resetState` path; the App then initializes political records for the loaded world.

## Modules

- `src/systems/politics/model.ts`: strongly typed government, ideology, party, legislature, cabinet, law, election, regional and event records; deterministic hashing; ideology distance; seat allocation.
- `src/systems/politics/PoliticalSystem.ts`: country state lifecycle, government configuration, parties, coalition negotiation, campaigns, legislation, referenda, elections, cabinet appointments, regional autonomy, monthly opinion/stability updates, AI and persistence.
- `src/components/politics/PoliticsPanel.tsx`: player-facing government dashboard and controls.
- `src/hooks/useEngine.ts`: registers politics in the existing engine.
- `src/app/App.tsx`: initializes political records for the loaded global country set and restores older saves safely.
- `src/components/country/CountryHome.tsx`: connects the Government tab to the political dashboard and existing administrative geography.
- `src/systems/economy/EconomySystem.ts`: exposes bounded policy-effect application to the actual economy state.

## Data provenance

The base political parties, leaders and government types are synthetic gameplay scenario data. They are deterministic by country identifier, but they are not asserted to represent actual governments, parties, officeholders, electoral systems or current public opinion. Regional records use actual administrative IDs and names from the geographic dataset, while political values remain synthetic scenario values.

## Performance

The system stores compact per-country aggregates, updates monthly, and only creates detailed regional political records for divisions that have been loaded for a country. It does not run a daily election or campaign calculation. The AI uses deterministic rules at 90-day intervals.
