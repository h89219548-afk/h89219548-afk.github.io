import { useLang } from '../../i18n';
import { population, unemploymentRate, type CountryState } from '../../systems/economy/EconomySystem';

const n = (v: number) => Intl.NumberFormat('en', { notation: 'compact' }).format(v);
const COLORS = ['var(--brass)', '#5f7fb8', '#7b8496'];

function Split({ title, parts }: { title: string; parts: [string, number][] }) {
  const total = parts.reduce((a, [, v]) => a + v, 0);
  if (!(total > 0)) return null;
  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      <div className="seats" aria-hidden="true">{parts.map(([label, v], i) => <i key={label} style={{ flexGrow: v / total, background: COLORS[i] }} />)}</div>
      {parts.map(([label, v], i) => <div key={label}><span style={{ color: COLORS[i] }}>{label}</span>: <span dir="ltr">{n(v)} ({((v / total) * 100).toFixed(1)}%)</span></div>)}
    </figure>
  );
}

/** Reads existing simulation state only. */
export function PopulationOverview({ state }: { state: CountryState }) {
  const { tr } = useLang();
  const total = population(state), urban = total * state.params.urbanShare;
  return (
    <section>
      <h2>{tr('التركيبة السكانية')}</h2>
      <Split title={tr('الفئات العمرية')} parts={[[tr('صغار السن'), state.ages[0]!], [tr('سن العمل'), state.ages[1]!], [tr('كبار السن'), state.ages[2]!]]} />
      <Split title={tr('الحضر والريف')} parts={[[tr('حضر'), urban], [tr('ريف'), total - urban]]} />
      <p>{tr('البطالة')}: <b dir="ltr">{(unemploymentRate(state) * 100).toFixed(1)}%</b></p>
    </section>
  );
}
