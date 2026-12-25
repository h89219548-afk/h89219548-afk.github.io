import { diplomacy } from '../systems/diplomacy/DiplomacySystem';
import { development } from '../systems/development/DevelopmentSystem';
import { intelligence } from '../systems/intelligence/IntelligenceSystem';
import { chronicle } from '../systems/chronicle/ChronicleSystem';
import { military } from '../systems/military/MilitarySystem';
import { RivalSystem } from '../systems/military/RivalSystem';
import { computeBounds } from '../geography';
import { trade } from '../systems/trade/TradeSystem';
import { territory } from '../systems/territory/TerritorySystem';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { ActiveCountryManager } from '../core/player/CountryControl';
import type { GeoRepository } from '../geography';
import { economy } from '../systems/economy/EconomySystem';
import { politics } from '../systems/politics/PoliticalSystem';
import { Engine } from '../core/engine/Engine';

export function useEngine(repository: GeoRepository) {
  const [{ engine, active }] = useState(() => {
    const engine = new Engine({ config: { logging: { level: import.meta.env.DEV ? 'info' : 'warn' } } });
    const active = new ActiveCountryManager(repository, engine.state, engine.events);
    engine.register(active);
    engine.register(economy);
    engine.register(politics);
    engine.register(territory);
    engine.register(military);
    engine.register(trade);
    engine.register(diplomacy);
    engine.register(development);
    engine.register(intelligence);
    military.upkeep = (owner, share) => { economy.charge(owner, share); };
    engine.register(new RivalSystem(() => engine.state.getState().player.activeCountryId, () => repository.view('country').all().flatMap((c) => {
      if (!c.geometry) return [];
      const [w, s, e, n] = computeBounds(c.geometry);
      return [{ id: c.id, center: [(w + e) / 2, (s + n) / 2] as [number, number] }];
    }), (a, b) => diplomacy.peaceful(a, b)));
    // Last, so it is restored after the systems whose changes it records.
    chronicle.player = () => engine.state.getState().player.activeCountryId;
    engine.register(chronicle);
    return { engine, active };
  });

  useEffect(() => {
    engine.start();
    const hide = () => { if (document.hidden) engine.pause(); };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); engine.stop(); };
  }, [engine]);

  const state = useSyncExternalStore(engine.state.subscribe, engine.state.getState);
  return { engine, active, clock: state.clock, player: state.player };
}
