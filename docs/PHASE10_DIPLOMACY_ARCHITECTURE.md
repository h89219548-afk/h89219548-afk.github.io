# Phase 10 diplomacy architecture

## Runtime ownership

`DiplomacySystem` is registered through the existing `SystemRegistry` and receives the existing `ClockSnapshot` through `update`. It uses the game's existing country IDs and does not own a country database, clock, event bus, or separate economy/trade simulation.

The module owns diplomatic records only: bilateral relations, policy profiles, actions, negotiations, treaties, alliances, scenario organizations, sanctions, disputes, mediation history, missions, aid programs and AI decision logs. Country economy state remains owned by `EconomySystem`; bilateral trade deals remain owned by `TradeSystem`.

## Integration adapters

- Mission and aid costs use `economy.charge`.
- The limited supported aid effects use `economy.develop` after scheduled delivery.
- Trade-related sanctions cancel and block deals through `trade.cancel` and `trade.blocked`.
- A negotiated trade treaty does not invent route coordinates. It records that trade activation is pending until valid route endpoints exist.
- Unsupported tariff, finance, customs, research, cultural-media and population effects are not simulated by duplicating those systems.

## Scheduling and scale

- Routine relationship state is stored lazily by a stable sorted bilateral key.
- Diplomatic AI is evaluated every 30 simulation days.
- Each AI country evaluates one deterministic candidate relationship per strategic review, avoiding an all-pairs scan on every daily tick.
- Negotiation deadlines, aid installments, mission operating costs, sanctions reviews and treaty expiry use the same simulation day.
- Derived influence is calculated on demand from diplomatic records and modeled inputs.

## Save compatibility

Diplomacy save payload version 2 stores every owned subsystem. The loader accepts legacy version 1 relations and upgrades them into the expanded relationship model without mutating the supplied object. SystemRegistry and SaveManager remain responsible for the containing game save.
