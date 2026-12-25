import { useEffect, useState } from 'react';
import { gameConfig } from '../core/config/gameConfig';
import { CountrySelectionManager } from '../core/player/CountryControl';
import { SaveManager } from '../core/save/SaveManager';
import { IndexedDbStorage } from '../core/save/storage';
import { GeoRepository } from '../geography';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useEngine } from '../hooks/useEngine';
import { loadElectoralData } from '../systems/politics/electoral';
import { GameShell } from '../ui/GameShell';

// Empty until a validated real dataset is loaded.
const geography = new GeoRepository();

export function App() {
  useEffect(() => { void loadElectoralData(); }, []);
  const { engine, active, clock, player } = useEngine(geography);
  const [selection] = useState(() => new CountrySelectionManager(geography));
  const [saves] = useState(() => new SaveManager(new IndexedDbStorage(), engine, active, gameConfig.version));
  saves.getSelected = () => selection.id;
  useDocumentTitle(`${gameConfig.title}: ${gameConfig.subtitle}`);
  return <GameShell geography={geography} engine={engine} active={active} selection={selection} saves={saves} clock={clock} player={player} />;
}
