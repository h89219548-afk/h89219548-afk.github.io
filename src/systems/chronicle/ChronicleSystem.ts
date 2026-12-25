import type { GameSystem, SystemScope } from '../../core/types/system';
import type { ClockSnapshot } from '../../core/time/GameClock';
import { development, PROJECTS } from '../development/DevelopmentSystem';
import { diplomacy, type DiplomaticNotice } from '../diplomacy/DiplomacySystem';
import { intelligence } from '../intelligence/IntelligenceSystem';
import { politics } from '../politics/PoliticalSystem';
import { territory } from '../territory/TerritorySystem';

export const CATEGORIES = ['politics', 'economy', 'diplomacy', 'crisis', 'infrastructure', 'decision'] as const;
export type Category = (typeof CATEGORIES)[number];
export interface Entry {
  id: number; day: number; date: string; category: Category; read: boolean;
  /** Translation key; {a} and {b} are country ids, {x} is another translation key, {n} a number. */
  title: string; a?: string; b?: string; x?: string; n?: number;
  detail?: string; cause?: string;
}
type NewEntry = Omit<Entry, 'id' | 'day' | 'date' | 'read'>;

const POLITICAL: Record<string, [Category, string]> = {
  election: ['politics', 'انتخابات'], public_demonstration: ['crisis', 'مظاهرات'], government_crisis: ['crisis', 'أزمة حكومية'],
  confidence_crisis: ['crisis', 'أزمة ثقة'], government_collapse: ['crisis', 'سقوط الحكومة'], government_transition: ['politics', 'انتقال الحكومة'],
  budget_rejection: ['politics', 'رفض قانون المالية'], budget_change: ['decision', 'تغيير ميزانية'], cabinet_resignation: ['politics', 'استقالة وزارية'],
  dissolution: ['politics', 'حل البرلمان'], emergency_procedure: ['decision', 'إجراء استعجالي'], cabinet_reorganization: ['decision', 'إعادة هيكلة الحكومة'],
  coalition_agreement: ['politics', 'اتفاق ائتلافي'],
};
const DIPLOMATIC: Record<DiplomaticNotice['kind'], string> = { mission: 'بعثة دبلوماسية: {a} ← {b}', signed: '{a} و{b} وقّعتا: {x}', refused: '{b} رفضت عرض {a}: {x}', broken: '{a} نقضت مع {b}: {x}', sanction: '{a} فرضت عقوبات على {b}', lifted: '{a} رفعت العقوبات عن {b}', action: 'تطور دبلوماسي بين {a} و{b}', treaty: 'تحديث معاهدة بين {a} و{b}', alliance: 'تطور تحالفي بين {a} و{b}', organization: 'تطور داخل منظمة دولية: {a}', dispute: 'نزاع دولي بين {a} و{b}', mediation: 'وساطة دبلوماسية بين {a} و{b}', aid: 'برنامج مساعدات بين {a} و{b}', ai: 'قرار دبلوماسي من {a} تجاه {b}' };
export const PACT_LABEL = { nonAggression: 'ميثاق عدم اعتداء', alliance: 'تحالف' } as const;

/** Turns real state changes into a dated, readable log. It never invents events. */
export class ChronicleSystem implements GameSystem {
  readonly id = 'chronicle';
  private entries: Entry[] = [];
  private seen = new Set<string>();
  private day = 0;
  private date = '2026-01-01';
  private version = 0;
  private listeners = new Set<() => void>();
  private offs: (() => void)[] = [];
  /** The country whose domestic news is recorded. */
  player: () => string | null | undefined = () => null;

  init(ctx: SystemScope) {
    const mine = (id: string) => id === this.player();
    ctx.subscribe('clock:tick', ({ day, date }) => { this.day = day; this.date = date; });
    ctx.subscribe('economy:energy-shortage', ({ countryId }) => { if (mine(countryId)) this.add({ category: 'economy', title: 'نقص في الطاقة', a: countryId }); });
    ctx.subscribe('economy:food-shortage', ({ countryId }) => { if (mine(countryId)) this.add({ category: 'economy', title: 'نقص في الغذاء', a: countryId }); });
    ctx.subscribe('economy:resource-depleted', ({ countryId }) => { if (mine(countryId)) this.add({ category: 'economy', title: 'نفاد مورد', a: countryId }); });
    this.offs = [politics.subscribe(this.pull), territory.subscribe(this.pull), diplomacy.subscribe(this.pull), development.subscribe(this.pull), intelligence.subscribe(this.pull)];
  }
  dispose() { this.offs.splice(0).forEach((off) => off()); this.resetState(); }
  resetState() { this.entries = []; this.seen = new Set(); this.day = 0; this.date = '2026-01-01'; this.changed(); }
  update({ day, date }: ClockSnapshot) { this.day = day; this.date = date; }
  setTime(day: number, date: string) { this.day = day; this.date = date; }

  /** Newest first. */
  all(): readonly Entry[] { return this.entries; }
  get unread() { return this.entries.reduce((n, e) => n + (e.read ? 0 : 1), 0); }

  add(entry: NewEntry) {
    const id = (this.entries[0]?.id ?? 0) + 1;
    this.entries = [{ ...entry, id, day: this.day, date: this.date, read: false }, ...this.entries].slice(0, 200);
    this.changed();
  }
  markRead(id?: number) {
    this.entries = this.entries.map((e) => (id === undefined || e.id === id ? { ...e, read: true } : e));
    this.changed();
  }

  private once(key: string, entry: () => NewEntry) {
    if (this.seen.has(key)) return;
    this.seen.add(key);
    this.add(entry());
  }

  private pull = () => {
    const me = this.player();
    if (me) for (const e of politics.get(me)?.events ?? []) {
      const [category, title] = POLITICAL[e.type] ?? ['politics', 'حدث سياسي'];
      this.once(`p:${e.id}:${e.type}`, () => ({ category, title, a: me, detail: e.description, cause: e.cause }));
    }
    for (const e of [...territory.events()].reverse()) this.once(`t:${e.id}`, () => e.type === 'annexed'
      ? { category: 'crisis', title: '{a} ضمّت {b}', a: e.by, b: e.target }
      : { category: 'diplomacy', title: 'استقلال {a}', a: e.target });
    for (const n of diplomacy.log()) this.once(`d:${n.seq}`, () => ({ category: 'diplomacy', title: DIPLOMATIC[n.kind], a: n.a, b: n.b, x: n.pact && PACT_LABEL[n.pact] }));
    for (const c of development.completed()) if (c.countryId === me) this.once(`b:${c.seq}`, () => ({ category: 'infrastructure', title: 'اكتمل المشروع: {x} (المستوى {n})', x: PROJECTS.find((p) => p.id === c.type)!.label, n: c.level }));
    for (const r of intelligence.all()) if (r.by === me) this.once(`i:${r.seq}`, () => ({ category: 'diplomacy', title: 'وصل تقرير استخباراتي عن {a}', a: r.target }));
  };

  saveState() { return { version: 1, entries: this.entries, seen: [...this.seen].slice(-600), day: this.day, date: this.date }; }
  loadState(state: unknown) {
    const s = state as { version?: unknown; entries?: Entry[]; seen?: string[]; day?: number; date?: string } | null;
    if (s?.version !== 1 || !Array.isArray(s.entries) || !Array.isArray(s.seen) || s.entries.some((e) => !CATEGORIES.includes(e?.category) || typeof e.title !== 'string')) throw new Error('Invalid chronicle state');
    this.entries = structuredClone(s.entries); this.seen = new Set(s.seen); this.day = s.day ?? 0; this.date = s.date ?? '2026-01-01'; this.changed();
  }
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = () => this.version;
  private changed() { this.version++; this.listeners.forEach((fn) => fn()); }
}
export const chronicle = new ChronicleSystem();
