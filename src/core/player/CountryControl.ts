import type { GeoRepository } from '../../geography';
import type { EventBus } from '../events/EventBus';
import type { GameEvents } from '../events/gameEvents';
import type { StateManager } from '../state/StateManager';
import type { GameState, PlayerState } from '../state/gameState';


/** Reads the controlled country from the serialized player envelope.
 * Supports the current { version, player } shape and legacy flat snapshots.
 */
export function activeCountryIdFromSerialized(serialized: string): string | null {
  try {
    const parsed = JSON.parse(serialized) as {
      player?: { activeCountryId?: unknown };
      activeCountryId?: unknown;
    };
    const value = parsed?.player?.activeCountryId ?? parsed?.activeCountryId;
    return typeof value === 'string' && value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

function requireCountry(repo: GeoRepository, id: string) {
  const entity = repo.getById(id);
  if (entity?.type !== 'country' && entity?.type !== 'territory') throw new Error(`Unknown country: ${id}`);
  return entity;
}

/** The inspected country. Never changes who the player controls. */
export class CountrySelectionManager {
  private selected: string | null = null;
  constructor(private readonly repo: GeoRepository) {}
  /** Accepts a country, or a division or city inside one; anything else clears. */
  inspect(id: string | undefined): void {
    const e = id ? this.repo.getById(id) : undefined;
    if (e?.type === 'division' || e?.type === 'city') this.selected = e.countryId;
    else this.selected = e?.type === 'country' || e?.type === 'territory' ? e.id : null;
  }
  select(id: string) { this.selected = requireCountry(this.repo, id).id; }
  clear() { this.selected = null; }
  get id() { return this.selected; }
}

/** The only writer of the controlled country, stored in GameState. */
export class ActiveCountryManager {
  /** GameSystem contract, so other systems can reach it through the SystemRegistry. */
  init(): void {}
  dispose(): void {}
  constructor(private readonly repo: GeoRepository, private readonly state: StateManager<GameState>, private readonly events: EventBus<GameEvents>) {}

  readonly id = 'player-control';
  get countryId() { return this.state.getState().player.activeCountryId; }
  get country() { return this.countryId ? requireCountry(this.repo, this.countryId) : undefined; }

  take(id: string): void {
    const countryId = requireCountry(this.repo, id).id;
    const previousId = this.countryId;
    if (previousId === countryId) return;
    this.state.update('player', (p) => ({ ...p, activeCountryId: countryId, selectionStatus: 'controlling' }));
    if (previousId) this.events.emit('player:country-changed', { countryId, previousId });
    else this.events.emit('player:country-selected', { countryId });
  }

  clear(): void {
    const previousId = this.countryId;
    if (!previousId) return;
    this.state.update('player', (p) => ({ ...p, activeCountryId: null, selectionStatus: 'none' }));
    this.events.emit('player:country-cleared', { previousId });
  }

  setName(name: string): void {
    const clean = name.trim().slice(0, 30);
    if (clean) this.state.update('player', (p) => ({ ...p, name: clean }));
  }

  serialize(): string { return JSON.stringify({ version: 1, player: this.state.getState().player }); }

  /** Validates everything before applying; bad data changes nothing. */
  restore(text: string): void {
    const { version, player } = JSON.parse(text) as { version?: number; player?: PlayerState };
    if (version !== 1 || !player || [player.playerId, player.name, player.sessionId, player.createdAt].some((v) => typeof v !== 'string')) {
      throw new Error('Invalid saved player state');
    }
    if (player.activeCountryId !== null) requireCountry(this.repo, player.activeCountryId);
    const { playerId, name, sessionId, createdAt, activeCountryId } = player;
    this.state.update('player', () => ({ playerId, name, sessionId, createdAt, activeCountryId, selectionStatus: activeCountryId ? 'controlling' : 'none' }));
  }
}
