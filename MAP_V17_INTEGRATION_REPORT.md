# WORLD DOMINION GAME + MAP V17 Integration Report

## Integration
- Source game archive: WORLD-DOMINION-FINAL-1_1_0.zip (version 1.1.0)
- Map archive: WORLD-DOMINION-MAP-V17(2).zip (audit-stage V17)
- Embedded map location: `public/strategic-map-v17/`
- Launch integration: a new strategic-map button in the game shell opens the full map in a full-screen iframe overlay.
- Closing the overlay returns to the original game screen.
- The map remains a self-contained local bundle, with its HTML, GeoJSON/JSON data, flags, docs and manifests copied into the game's public assets.
- Existing game source, components, game systems, save system, and original map code remain in place.

## Verification performed
- Inspected both ZIP archives and their contents.
- Confirmed game is a Vite + React + TypeScript app and V17 map is a self-contained HTML application with local data and flags.
- Confirmed all V17 map assets were copied into the game's public folder.
- Confirmed integration hook exists in `src/ui/GameShell.tsx` and overlay styles in `src/ui/shell.css`.
- Confirmed iframe URL points to the copied local map HTML.

## Build/test status
- `npm run build` attempted, but typecheck was blocked because npm dependencies were not fully installed in this environment (`@types/node` and `vite/client` missing).
- `npm ci` did not complete before environment timeout.
- Browser runtime, Android layout, gameplay-to-map data synchronization, save/load interaction, and iframe behavior remain untested here.

## Important limitation
This is an embedded standalone map screen. It does not yet synchronize the map's political ownership/editor state with the main game's simulation/save state. No claim of live gameplay data integration is made.
