# Phase 11 Performance Audit & Verification Report

**Deliverable:** WORLD DOMINION: GLOBAL SANDBOX — Phase 11.1.0  
**Application package version:** 1.3.0  
**In-game phase marker:** 11 / 12  
**Audit basis:** the complete root application from Phase 10.3 / v1.2.3.

## 1. Architecture inspected

- React 18 + TypeScript + Vite application; map UI is lazy-loaded from `GameShell`.
- MapLibre GL JS 4.7.1 owns the primary interactive map; a separate V17 strategic-map iframe remains an optional screen and is loaded only when opened.
- Geographic entities are stored in `GeoRepository`, loaded through `GeoDataLoader`, and rendered through `MapController` and `strategicLayer`.
- Simulation uses `Engine`, `SimulationLoop`, `GameClock`, and `SystemRegistry`; system update cadence is controlled by each system's `interval`.
- Saves use `SaveManager` with serialized writes, validation/migrations, backup copies, and IndexedDB storage.
- Existing tests use Vitest. Build script runs strict TypeScript checking before Vite production build.

## 2. Baseline findings (static audit)

- `GeoRepository.queryBounds()` recomputed every geometry bounding box on each viewport refresh. This repeatedly traversed all coordinates after every map pan/zoom end.
- The thematic map paint path sorted values and then called `Array#indexOf` once per country, producing quadratic rank lookup work for a full-country paint. Some modes also rescanned every unit or trade deal separately for each country.
- Diplomatic link redraws recalculated representative points by traversing country polygon rings on every diplomacy notification, although country geometry is static during a session.
- Country search rebuilt and filtered the complete country list on every React render.
- Exact duplicate world-map datasets and HTML were present in `public/strategic-map-v17`, `map/`, and a stale nested `game/` project mirror. The root project was authoritative (package version 1.2.3); nested mirror package version was 1.2.0.
- The application already had useful foundations: lazy map import, map instance lifecycle guard, event cleanup, `ResizeObserver` cleanup, simulation timer non-overlap, IndexedDB writes, and autosave interval cleanup.

## 3. Implemented optimizations

### Geographic query path

- Cache each inserted entity's geometry bounds in `GeoRepository`.
- `queryBounds()` now performs cheap bounding-box comparisons without walking polygon vertices on every map refresh.
- Remove cached bounds when entities are removed; preserve the existing viewport query semantics and returned entities.

### Thematic map rendering

- Replace per-country linear `indexOf` rank lookup with binary search over the sorted values. Equal values retain the prior first-equal rank behavior.
- Cache values once per paint pass rather than evaluating the selected mode twice for every country.
- Aggregate military unit counts and trade-deal counts once per paint pass rather than rescanning all units/deals for each country.
- Cache geometry-derived diplomatic anchor points for the map session and reuse them when diplomatic state changes.

### React and mobile presentation

- Memoize country search results so the complete country list is not filtered on unrelated component renders.
- Add player-selectable Automatic / Low / Medium / High map quality.
- Automatic mode uses conservative `deviceMemory` and `hardwareConcurrency` hints when available, with a safe Medium fallback when hints are absent.
- Low hides provincial boundary and label layers; Medium shows boundary lines; High also shows provincial labels. This changes presentation only, never simulation rules or geographic source data.
- Persist the selected quality preference when browser storage is available; private-browsing/storage failures are safely ignored.
- Existing 44px map controls, mobile portrait/landscape layouts, safe-area padding, and ResizeObserver map resizing are preserved.

### Package hygiene

- Removed the stale nested `game/` mirror (v1.2.0) because the authoritative application is the root project. Its project documentation is retained in the root `docs/` and top-level reports. The standalone map source under `map/` and the embedded runtime map under `public/strategic-map-v17/` remain present.
- Updated root package version to 1.3.0 and added this report to README documentation.

## 4. Before/after evidence

| Area | Before | After |
|---|---|---|
| Viewport geometry query | Recomputed bounds by traversing geometry vertices on each refresh | Cached bounds; refresh compares four numeric values per candidate |
| Thematic rank lookup | Sorted values + repeated linear `indexOf` | Sorted values + binary search |
| Military/trade thematic modes | Re-scan full units/deals list for each country | One aggregate pass per paint |
| Diplomatic link redraw | Recalculate polygon representative points on each redraw | Representative points calculated once per map session |
| Country search | Filter country list on every render | `useMemo` keyed by query and repository |
| Map quality | No explicit player quality selector | Automatic / Low / Medium / High presentation profiles |
| Stale nested project mirror | Duplicate old project tree present | Removed; root project remains authoritative |

No wall-clock FPS, startup-time, heap, or Android-device measurements are claimed. No reliable browser/device benchmark runner was available in this environment.

## 5. Verification executed

- `npm ci --no-audit --no-fund`: attempted; timed out at the 120-second command limit. No complete `node_modules` installation was produced.
- `npm test`: attempted; exited 127 because `vitest` was not installed (`vitest: not found`).
- `npm run build`: attempted; stopped during `tsc --noEmit` because type definition packages `node` and `vite/client` were unavailable. Vite build therefore did not start.
- `tsc --noEmit`: attempted; same missing type-definition errors.
- TypeScript `transpileModule` syntax pass: completed for 142 `.ts` / `.tsx` source and test files with 0 syntax diagnostics. This is a syntax check, not a substitute for strict project type checking.
- `package.json` and `package-lock.json`: parsed successfully as JSON.
- Geographic file integrity: 9 unique GeoJSON datasets were parsed successfully as JSON (airports 893, cities 7,342, countries 201, ports 1,081, power plants 34,936, provinces 54,158, fixed provinces 54,158, railroads 25,413, roads 56,600 features). This confirms JSON syntax only; it does not certify polygon topology or positional correctness.
- Playwright/browser console tests, Android Chrome tests, and long-session memory tests were not available in this environment.
- ZIP integrity is checked after packaging.

## 6. Known limitations / next validation steps

- `GeoRepository.queryBounds()` still scans entity bounding boxes linearly. A spatial index (for example an R-tree) may help only after realistic profiling proves this is a bottleneck; no extra dependency was added.
- Worker migration was intentionally not attempted: current simulation systems share mutable singleton state and synchronous ordering. Moving them without a measured workload and explicit state protocol risks determinism and save/load correctness.
- The V17 standalone map retains its existing data-loading/rendering implementation and is not replaced by the React MapLibre map.
- Adaptive quality controls provincial map detail only. It does not alter simulation frequency, country data, or geographic accuracy.
- Runtime performance, browser compatibility, and Android-device behavior remain unverified until the project can be installed and exercised on target browsers/devices.

## 7. Run instructions

Requires Node.js 20 or newer:

```bash
npm ci
npm run dev
```

Validation commands:

```bash
npm run typecheck
npm test
npm run build
npm run preview
```
