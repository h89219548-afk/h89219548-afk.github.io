import { CountryFlag } from '../common/CountryFlag';
import type { GeoEntity } from '../../geography';
import { displayName } from '../../map/MapDataAdapter';
import { flagOf } from './flag';
import { useLang } from '../../i18n';

export function ConfirmDialog({ country, onConfirm, onCancel }: { country: GeoEntity; onConfirm(): void; onCancel(): void }) {
  const { tr } = useLang();
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={displayName(country)} onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}>
      <div>
        <h2><CountryFlag code={flagOf(country)} name={displayName(country)} /> {displayName(country)}</h2>
        {country.metadata?.capital && <p>{tr('العاصمة')}: {country.metadata.capital}</p>}
        {country.metadata?.continent && <p>{tr('القارة')}: {country.metadata.continent}</p>}
        <button onClick={onConfirm}>{tr('تأكيد بدء التحكم')}</button>
        <button autoFocus onClick={onCancel}>{tr('إلغاء')}</button>
      </div>
    </div>
  );
}
