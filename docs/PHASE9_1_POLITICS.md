# Political system (Phase 9.1)

All rules are scenario game rules, not real constitutional or political data.

## Modules
`politics/PoliticalSystem` (state, elections, bills, AI) · `parliament` (votes) · `constitution` · `governance` (corruption, crises, regions) · `ministries` · `opinion` · `economy/provenance`.

## Formulas
- Quorum: present >= 50% of seats. Simple: yes > no. Absolute: yes > half of seats. Two thirds: of seats.
- Corruption target: 80 - 0.35*transparency - 0.35*enforcement - 0.2*institutionalStrength; moves 5% per month.
- Case confirmation: hash(case) < corruption% * (0.5 + enforcement%).
- Ministry performance target: capacity + 500*(spend share - scenario baseline).
- Regional vote: party popularity * regional support; 25 seats, D'Hondt.

## Provenance
REAL_DATA: population and GDP loaded from the real baseline. SCENARIO_DATA: taxes, spending. UNKNOWN: initial debt of real-baseline countries, and everything for uninitialised ones.

## Estimates
Region population shares, population groups, districts and MPs are GENERATED_ESTIMATE (see `politics/estimates.ts`): computed, not saved, never real data.
