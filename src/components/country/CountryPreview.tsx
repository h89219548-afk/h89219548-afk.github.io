import { useLang } from '../../i18n';
import { computeBounds, type Geometry } from '../../geography';

/** Outline drawn from the real geometry; nothing is drawn when there is none. */
export function CountryPreview({ geometry }: { geometry?: Geometry }) {
  const { tr } = useLang();
  const rings: (readonly (readonly number[])[])[] =
    geometry?.type === 'Polygon' ? [...geometry.coordinates] : geometry?.type === 'MultiPolygon' ? geometry.coordinates.flatMap((p) => [...p]) : [];
  if (!geometry || !rings.length) return <p>{tr('لا توجد حدود هندسية للمعاينة')}</p>;
  const [w, s, e, n] = computeBounds(geometry);
  const k = Math.cos((((s + n) / 2) * Math.PI) / 180);
  const d = rings.map((r) => 'M' + r.map(([x = 0, y = 0]) => `${((x - w) * k).toFixed(2)},${(n - y).toFixed(2)}`).join('L') + 'Z').join('');
  return (
    <svg viewBox={`0 0 ${(e - w) * k || 1} ${n - s || 1}`} width="100%" height="180" role="img" aria-label={tr('شكل الدولة')}>
      <path d={d} fill="#24465a" stroke="#d6b36a" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
