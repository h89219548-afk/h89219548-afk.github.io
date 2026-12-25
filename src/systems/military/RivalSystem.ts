import type { GameSystem } from '../../core/types/system';
import { territory } from '../territory/TerritorySystem';
import { military, type Point } from './MilitarySystem';

/** Every 30 days the nearest foreign country builds an army, marches on the player and tries to occupy. */
export class RivalSystem implements GameSystem {
  readonly id = 'rival';
  readonly interval = 30;
  constructor(private player: () => string | null | undefined, private countries: () => { id: string; center: Point }[], private peaceful: (a: string, b: string) => boolean = () => false) {}
  init() {}
  dispose() {}

  update() {
    const me = this.player();
    const all = this.countries();
    const home = all.find((c) => c.id === me);
    if (!me || !home || territory.ownerOf(me) !== me) return;
    const distance = (p: Point) => Math.hypot(p[0] - home.center[0], p[1] - home.center[1]);
    const rival = all.filter((c) => c.id !== me && territory.ownerOf(c.id) === c.id && !this.peaceful(c.id, me))
      .sort((a, b) => distance(a.center) - distance(b.center))[0];
    if (!rival) return;
    if (military.attack(rival.id, me, me)) { territory.annex(me, rival.id); return; }
    military.recruit(rival.id, rival.center);
    const needed = military.all().filter((u) => u.owner === me && u.at === me && !u.to).length + 2;
    const ready = military.all().filter((u) => u.owner === rival.id && u.at === rival.id && !u.to);
    if (ready.length >= needed) ready.forEach((u) => military.move(u.id, me, home.center));
  }
}
