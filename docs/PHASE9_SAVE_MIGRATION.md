# Phase 9 — Save migration

Political state is persisted by the existing `SystemRegistry` under the system ID `politics`. The state envelope is `{ version: 1, day, date, states }`; each country state has `schema: 1` and is keyed by the existing geographic country/territory ID.

No global save schema bump is required because the existing save format already stores a versioned `systems` map. When loading an older save without `politics`, `SystemRegistry.loadStates` invokes `politics.resetState()`. The App reinitializes the world political records from the loaded `GeoRepository` after save restoration. Saves containing political state restore it before missing countries are initialized.

Invalid political state is rejected by `PoliticalSystem.loadState` before replacing the active in-memory map. Existing player, economy, geography and clock save structures are not rewritten by this phase.
