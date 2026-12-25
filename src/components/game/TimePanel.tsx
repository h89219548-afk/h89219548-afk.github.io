import { useLang } from '../../i18n';
import { Icon } from '../common/Icon';
import type { Engine } from '../../core/engine/Engine';
import { calendarInfo } from '../../core/time/calendar';
import type { ClockSnapshot } from '../../core/time/GameClock';

export function TimePanel({ engine, clock }: { engine: Engine; clock: Readonly<ClockSnapshot> }) {
  const { tr, lang } = useLang();
  return (
    <section className="game" aria-label={tr('التحكم بالوقت')}>
      <p>{calendarInfo(clock.date, lang).weekday} <time dir="ltr">{clock.date}</time> · <Icon name={clock.paused ? 'pause' : 'play'} /> {clock.paused ? tr('متوقف') : `${tr('يعمل')} ×${clock.speed}`}</p>
      <button onClick={() => engine.toggle()}>{clock.paused ? tr('استئناف') : tr('إيقاف مؤقت')}</button>
      {engine.config.clock.speeds.map((s) => (
        <button key={s} dir="ltr" aria-pressed={!clock.paused && clock.speed === s} onClick={() => engine.setSpeed(s)}>×{s}</button>
      ))}
    </section>
  );
}
