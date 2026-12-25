# WORLD DOMINION V17.1 — Bidirectional Map/Simulation Sync

## Work performed
- Upgraded the game-to-map snapshot to send versioned economy, military, diplomacy, trade, development/infrastructure, political and territory data from the live simulation save-state APIs.
- Upgraded map-to-game `WD_MAP_SYNC` payload to return complete subsystem snapshots separately from visual map markers.
- Added game-side import adapters for economy, military, diplomacy, trade and development. Each import calls that subsystem's existing `loadState` validator; malformed category data is rejected without aborting other categories.
- Kept geographic geometry read-only; ownership edits remain in the TerritorySystem layer.
- Added a user-facing sync result notice and Chronicle entry for accepted categories.
- Kept map-only military/infrastructure marker overlays distinct from authoritative simulation units/projects. Those visual marker counters are not falsely translated into unit formations or development projects.

## Validation performed
- Original 134 MB ZIP was tested before editing: archive integrity passed.
- Source changes were applied to the extracted existing project, not rebuilt from scratch.
- `npm ci --ignore-scripts --no-audit --no-fund` was attempted but timed out in the environment.
- `npm run build` was attempted and blocked at TypeScript setup: missing `@types/node` and `vite/client` because dependencies could not be installed.
- Browser runtime, in-game map edits, save/reload, Android and desktop interaction tests were not executed. No claim that those tests passed.

## Remaining behavior/limits
- Bidirectional transfer is implemented for valid full subsystem save snapshots. The map UI's individual military/infrastructure markers are map overlays and do not themselves become simulation unit/project records.
- Economy data is game scenario data; it is not automatically real-world verified statistics.
- This build requires runtime testing with dependencies installed before being treated as production-ready.
