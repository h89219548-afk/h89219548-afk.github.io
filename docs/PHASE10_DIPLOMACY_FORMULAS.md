# Phase 10 diplomatic formulas

All values are scenario mechanics, not empirical political-science measurements. They are deterministic and bounded.

## Bilateral relation dimensions

Each relationship stores separate values: relationship score, trust, cooperation, tension, strategic alignment, economic cooperation and political compatibility. The score is clamped to [-100, 100]; trust, cooperation, tension and economic cooperation are clamped to [0, 100]. Each change records a cause and the current simulation date.

Relationship label priority:

1. `severed` remains severed until relations are restored.
2. Hostile if tension ≥ 75 or score ≤ -70.
3. Tense if tension ≥ 55 or score ≤ -40.
4. Cautious if tension ≥ 35 or score ≤ -20.
5. Excellent if score ≥ 75.
6. Friendly if score ≥ 50.
7. Cooperative if cooperation ≥ 35.
8. Neutral otherwise.

## Negotiation evaluation

`score = 35 + 0.20 × trust + 0.20 × cooperation - 0.25 × tension + personality modifier + min(15, 3 × term count)`.

Cooperative and multilateralist personalities receive +10; isolationist personalities receive -15. Strategic priority contributes `0.10 × (priority - 50)`. Economic diplomacy receives +8 for economic/trade terms; multilateralism receives +6 for multi-term proposals; defensive diplomacy receives +8 for non-aggression/defense cooperation terms; isolationist orientation receives -10; regional cooperation/leadership receives +3. The final score is rounded and clamped to [0, 100]. AI acceptance begins at 55, rejection below 35, and intermediate results produce a counteroffer where another round is available. Player actions can explicitly accept, reject, counter or withdraw.

## Mediation evaluation

`score = 0.35 × mean(best available bilateral trust) + 0.35 × mediator credibility + 0.30 × concession - 0.25 × dispute severity`.

The result is clamped to [0, 100]. A score of at least 55 records a peaceful settlement and improves trust/cooperation while lowering tension. Otherwise the dispute remains open for further talks. It never creates military conflict.

## Influence indicators

The diplomatic, economic, institutional, development and reputation indicators are separate heuristic indices. They use relationship-network breadth, trust/tension, active treaties, missions, cooperation, organization membership and recorded active aid. They are not derived from GDP or armed forces. These are scenario indices pending calibrated data and additional subsystem integrations.

## Foreign aid and missions

Aid commitments are divided evenly across the configured installment count. At each scheduled delivery, the donor is charged the installment amount relative to the donor's current nominal GDP through `economy.charge`; only then is delivery recorded. Supported infrastructure and technical assistance effects are incremental and small. Mission operating costs are represented as an annual GDP share and charged monthly through the same adapter.
