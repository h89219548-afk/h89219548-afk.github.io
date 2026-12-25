import { useState } from 'react';
import { number, percent, useLang } from '../i18n';

export interface Series { label: string; values: (number | undefined)[]; color?: string }
const COLORS = ['var(--brass)', '#6f93c9', '#7fae8a'];

/** Line chart of values recorded by the running simulation. Hover or tap to read one month. */
export function Chart({ title, dates, series, ratio }: { title: string; dates: string[]; series: Series[]; ratio?: boolean }) {
  const { tr } = useLang();
  const [at, setAt] = useState<number>();
  const rows = dates.map((date, i) => ({ date, v: series.map((s) => s.values[i]) })).filter((r) => r.v.every((x) => x !== undefined && Number.isFinite(x)));
  const fmt = (v: number) => (ratio ? percent(v) : number(v, 2));
  if (rows.length < 2) {
    return <figure className="chart"><figcaption><span>{tr(title)}</span>{rows.length === 1 && <b dir="ltr">{rows[0]!.v.map((v) => fmt(v!)).join(' · ')}</b>}</figcaption>
      <small>{tr('يظهر الرسم بعد شهرين من المحاكاة. لا توجد بيانات تاريخية كافية بعد')}</small></figure>;
  }
  const all = rows.flatMap((r) => r.v as number[]);
  const lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1;
  const x = (i: number) => (i / (rows.length - 1)) * 300, y = (v: number) => 75 - ((v - lo) / span) * 70;
  const shown = rows[at ?? rows.length - 1]!;
  return (
    <figure className="chart">
      <figcaption><span>{tr(title)}</span><bdi>{shown.date.slice(0, 7)}</bdi></figcaption>
      <div className="chart__legend">{series.map((s, k) => <span key={s.label} style={{ color: s.color ?? COLORS[k] }}>{tr(s.label)} <b dir="ltr">{fmt(shown.v[k] as number)}</b></span>)}</div>
      <svg viewBox="0 0 300 80" preserveAspectRatio="none" role="img" aria-label={tr(title)} {...{ dir: 'ltr' }}
        onPointerMove={(e) => { const box = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(rows.length - 1, Math.round(((e.clientX - box.left) / box.width) * (rows.length - 1))))); }}
        onPointerLeave={() => setAt(undefined)}>
        <path d="M0 5H300M0 40H300M0 75H300" stroke="var(--line)" vectorEffect="non-scaling-stroke" fill="none" />
        {series.map((s, k) => <polyline key={s.label} fill="none" stroke={s.color ?? COLORS[k]} strokeWidth="2" vectorEffect="non-scaling-stroke" points={rows.map((r, i) => `${x(i)},${y(r.v[k] as number)}`).join(' ')} />)}
        {at !== undefined && <line x1={x(at)} x2={x(at)} y1="0" y2="80" stroke="var(--muted)" vectorEffect="non-scaling-stroke" />}
      </svg>
      <small>{tr('الأدنى')} <bdi>{fmt(lo)}</bdi> · {tr('الأعلى')} <bdi>{fmt(hi)}</bdi> · {tr('قيم من المحاكاة')}</small>
    </figure>
  );
}

/** Horizontal share bars, used for the budget. */
export function Bars({ title, parts }: { title: string; parts: [string, number][] }) {
  const { tr } = useLang();
  const max = Math.max(...parts.map(([, v]) => v), 0);
  if (!(max > 0)) return null;
  return <figure className="chart"><figcaption><span>{tr(title)}</span></figcaption>
    {parts.map(([label, v]) => <div className="bar" key={label}><span>{tr(label)}</span><i><b style={{ width: `${(v / max) * 100}%` }} /></i><bdi>{percent(v)}</bdi></div>)}
  </figure>;
}
