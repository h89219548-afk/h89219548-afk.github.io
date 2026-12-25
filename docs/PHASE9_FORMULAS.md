# Phase 9 — Simulation formulas

## Determinism

Initial political values are generated from a stable FNV-1a-style hash of the country ID and named field seed. AI decisions and event checks use the same hash-derived unit interval for `(countryId, simulationDay, decisionName)`. No `Math.random()` is used by political simulation. Given identical saved state and clock inputs, updates are deterministic.

## Ideology and coalitions

Each party has nine dimensions in `[-100, 100]`: economic, social, centralization, nationalism, authority, environment, religion, regulation and welfare. Ideology distance is the root mean square of each dimension's difference divided by 200. Pair compatibility is `clamp(100 - distance * 100, 0, 100)`. A coalition must command more than half of the lower chamber and have at least 28 average compatibility when multiple parties join.

## Seats

Proportional allocation uses largest remainders after a 3% eligibility threshold. First-past-the-post is represented by a deterministic district-weighted allocation using popularity raised to 1.35. Mixed systems allocate half the seats proportionally and half through the district-weighted method. These are transparent game abstractions, not legal implementations of a named country's electoral code.

## Elections

Party vote shares begin with current popularity. Government parties receive a bounded adjustment from GDP growth and government approval; opposition parties receive a smaller counter-adjustment. Public trust contributes a small additional adjustment. Shares are normalized to 100%, seats are allocated using the configured electoral system, and the largest seat bloc leads government formation. Turnout is estimated from satisfaction and polarization. These are simulated outcomes, not forecasts or claims about real elections.

## Public opinion and stability

Monthly economic confidence responds to GDP growth, inflation and unemployment. Service satisfaction responds to average minister performance and observed food/energy shortages. General satisfaction combines economic confidence, services and perceived corruption. Government approval converges toward satisfaction with a small budget-stress penalty. Social tension responds to unemployment, inflation, corruption and shortages. Unrest pressure combines social tension and low government approval. Crisis events are possible only above explicit pressure thresholds and use a deterministic event seed.

## Policy-to-economy bridge

Laws modify existing `CountryState.params` fields directly: income/corporate/consumption tax rates and education/health/social/infrastructure spending shares. The economy's existing monthly demand, tax revenue and expenditure calculations then apply those modifiers. Labor policy changes productivity, which feeds the existing production/employment calculation. Service-efficiency policy modestly changes productivity. Administrative cost is charged once against current nominal GDP and added to expenditure/debt. Repealing a law applies the inverse modifiers; one-time administrative costs are sunk and are not refunded.

## Limits

Current public-opinion groups are represented by regional aggregates, not detailed age/income/ethnic/religious cohorts. The current FPTP and mixed allocation methods are intentionally simplified. Presidential and local election interfaces share the generic election record and require dedicated candidate/district models for full fidelity.
