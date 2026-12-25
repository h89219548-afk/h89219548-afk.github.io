import { useSyncExternalStore } from 'react';
import { chronicle } from '../systems/chronicle/ChronicleSystem';
import { development } from '../systems/development/DevelopmentSystem';
import { diplomacy } from '../systems/diplomacy/DiplomacySystem';
import { economy } from '../systems/economy/EconomySystem';
import { intelligence } from '../systems/intelligence/IntelligenceSystem';
import { military } from '../systems/military/MilitarySystem';
import { politics } from '../systems/politics/PoliticalSystem';
import { territory } from '../systems/territory/TerritorySystem';
import { trade } from '../systems/trade/TradeSystem';

const STORES = { chronicle, development, diplomacy, economy, intelligence, military, politics, territory, trade };
export type StoreName = keyof typeof STORES;

/** Re-renders the caller only when one of the named systems changes. */
export function useSystems(...names: StoreName[]): void {
  for (const name of names) {
    const s = STORES[name];
    // eslint-disable-next-line react-hooks/rules-of-hooks -- the list is constant per caller
    useSyncExternalStore(s.subscribe, s.getVersion, s.getVersion);
  }
}
