# V17 Map ↔ Simulation broad synchronization

## Implemented in this build
- On map open, game sends versioned `WD_GAME_SYNC` data: country/territory identifiers, ISO2, ownership, player country and date; per-entity economy states; complete military save snapshot (units and air/navy forces); diplomacy relation state; trade agreements; development/infrastructure project state and levels; plus a compact strategic snapshot.
- The embedded map receives and stores these values in its V17 map state, preserving its existing strategic markers and map-edit state. Existing ownership sync remains active.
- Map `WD_MAP_SYNC` now sends the current map economy/diplomacy/strategic data fields alongside province ownership, colors, military markers, and infrastructure markers.
- Game validates message source is its map iframe, then applies valid ownership changes to the existing TerritorySystem save path and logs receipt of additional strategic category updates.
- Base geographic geometry remains read-only; ownership and strategic state are separate.

## Important limits / data semantics
- Economy values are the game simulation's current scenario values, not necessarily verified real-world statistics.
- This is a complete data exchange snapshot for economy, military, diplomacy, trade and development/infrastructure, but the map-to-game direction currently logs/retains strategic overlays; it does **not** automatically overwrite authoritative economy, military, trade or diplomacy system state from map-side edits. Avoid treating that as full two-way gameplay editing until dedicated validated import adapters are completed.
- Map display layers continue to show their existing verified/static map data and gameplay overlays; not every simulation field is presently rendered as a choropleth or interactive inspector.
- Build/typecheck and browser runtime tests are blocked because package dependencies are absent in this environment (`@types/node` and `vite/client` missing). No browser execution, save/reload, or mobile test is claimed.
