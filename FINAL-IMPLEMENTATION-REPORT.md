# WORLD DOMINION 1.1.0: implementation report (2026-12-25)

## Status
**Not yet verified as release-ready, and not deployed.** The environment that did this work could not install npm packages. The real `npm ci`, `npm test`, `npm run typecheck` and `npm run build` have **never been run**. The map and the flags have **never been seen**.

## Features added
- Map-first layout: collapsible navigation, country panel and event panel, fullscreen, camera controls, hover and selection highlight, capital and city layers (they need `npm run data`).
- Phone layout: bottom navigation and a draggable sheet (collapsed, half, full), portrait and landscape.
- Sections for all 15 navigation items.
- New systems: diplomacy (relations, pacts, sanctions), infrastructure and technology projects, intelligence reports, event log with filters and read state.
- Air force and navy counts, recruitment and upkeep costs, treasury, extra history series and charts.
- Arabic and English dictionaries with switching without reload.

## Improved
Existing economy, politics, trade, military, save/load and country screens were kept and fitted into the new shell. `CountryFlag` uses an explicit ISO alpha-2 list with a fallback. Menu-screen components that nothing used any more were deleted (`AppShell`, `StatusList`, `ClockControls`, `game.css`).

## Bugs fixed
- `flag-icons` was in `package.json` but missing from the lock file.
- Every governance button crashed (a React hook was called inside a click handler).
- Selecting a country froze the page (a callback recreated on each render caused an endless reload; found and fixed in the browser check).
- The deploy workflow never downloaded borders and cities, so a published game would have had no map geometry.
- Antimeridian country focus; confirm dialog hidden in fullscreen; phone landscape sheet shifting the page.

## Test results
| Check | Result | What it was |
|---|---|---|
| Tests | 133 passed, 0 failed | The project's test files on a **stand-in runner** (esbuild + Node test, React 19), not Vitest with React 18 |
| Type check | no errors | TypeScript 6 with **hand-written stand-in types** for React and MapLibre, `noImplicitAny` off; not `tsc` 5.6 with real types |
| Browser | 1920x1080, 1600x900, 1366x768, 1024x768, 768x1024, 430x932, 390x844, 360x800, 844x390 | Chromium, map replaced by a placeholder, flag styles removed |
| Browser checks | no page errors, no horizontal overflow, touch drag works, save/load restores the date | Same build |
| English mode | no Arabic left in the screens visited, except the button that switches to Arabic | Generated content that did not occur during the run was not seen |
| Lock file | `npm ci --dry-run --offline` accepts it (it rejected the original) | Installs nothing, checks no file contents |

One test file (`tests/player-ui.test.tsx`) was edited to drop props that no longer exist; its assertions are unchanged.

## Build and deployment
- Production build (`vite build`): **not run**.
- Deployment: **not done**. No site address has been verified.
- The workflows were edited but have not run.

## Remaining limitations
- The `flag-icons` lock entry was written by hand and has **no integrity hash**. Run `npm install --package-lock-only` and commit the result.
- Borders, capitals, cities and Arabic country names are not in the repository. `npm run data` fetches them; it was not run here.
- No international organisations. Navies have no combat role. The trade balance covers energy only. Province data is limited to what the data script provides.
- Political content and many resource and demographic values are generated scenarios. Project and diplomacy costs and effects are game assumptions.
- Some generated text may still be untranslated; party leader names are Latin.
- External runtime services: map tiles (OpenFreeMap), the right-to-left text plugin (unpkg), fonts.
- The flags integration kit named in the request was not attached.
- With both side panels and a section open, the map is narrow on mid-size screens (592 px at 1600 wide).

## Run
Node 20 or later:
```
npm ci
npm run data
npm run dev
```
Verify: `npm test`, `npm run typecheck`, `npm run build`.

## Deploy
1. Put the project in `h89219548-afk/WORLD-DOMINION` and push to `main`.
2. Settings → Pages → Source → GitHub Actions.
3. Wait for the `deploy` job, then open the address it shows.
4. Check on the site: borders are drawn, flags appear, choosing a country works, and it works on a phone.

## Before calling it a release
Run the four npm commands, look at the map and flags on desktop and phone, and confirm the deployed site.
