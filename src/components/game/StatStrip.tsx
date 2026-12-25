import { useSyncExternalStore } from 'react';
import { economy, population } from '../../systems/economy/EconomySystem';
import { politics } from '../../systems/politics/PoliticalSystem';
import { useLang } from '../../i18n';

const n = (v: number) => Intl.NumberFormat('en', { notation: 'compact' }).format(v);

/** Existing national values only; unknown values show a dash. */
export function StatStrip({ countryId, speeds, speed, onSpeed }: { countryId: string; speeds: readonly number[]; speed: number; onSpeed(s: number): void }) {
  useSyncExternalStore(economy.subscribe, economy.getVersion);
  useSyncExternalStore(politics.subscribe, politics.getVersion);
  const { tr } = useLang();
  const e = economy.get(countryId), p = politics.get(countryId);
  const pct = (v?: number) => (v === undefined ? '—' : `${Math.round(v)}%`);
  const items: [string, string][] = [
    ['الناتج', e ? n(e.gdp.nominal) : '—'], ['السكان', e ? n(population(e)) : '—'], ['الدين', e ? n(e.debt) : '—'],
    ['الاستقرار', pct(p?.stability.political)], ['رضا الشعب', pct(p?.government.approval)],
  ];
  return (
    <div className="strip">
      {items.map(([k, v]) => <span key={k}><small>{tr(k)}</small> <b dir="ltr">{v}</b></span>)}
      <select aria-label={tr('سرعة اللعبة')} value={speed} onChange={(x) => onSpeed(Number(x.target.value))}>
        {speeds.map((s) => <option key={s} value={s}>×{s}</option>)}
      </select>
    </div>
  );
}
