import { useState } from 'react';
import { useLang } from '../../i18n';
import { CountryFlag } from './CountryFlag';

export interface CountryOption { id: string; name: string; code?: string }

/** A select replacement that can show SVG flags. Native options cannot. */
export function CountrySelect({ value, placeholder, options, onChange }: { value: string; placeholder: string; options: CountryOption[]; onChange(id: string): void }) {
  const { tr } = useLang();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = options.find((o) => o.id === value);
  const shown = options.filter((o) => o.name.toLowerCase().includes(query.trim().toLowerCase()));
  const pick = (id: string) => { onChange(id); setOpen(false); setQuery(''); };
  return (
    <div className="countrySelect" onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {current ? <><CountryFlag code={current.code} name={current.name} /> {current.name}</> : placeholder}
      </button>
      {open && <div className="countrySelect__list">
        <input type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr('ابحث عن دولة')} aria-label={tr('ابحث عن دولة')} />
        {shown.map((o) => <button type="button" key={o.id} aria-pressed={o.id === value} onClick={() => pick(o.id)}><CountryFlag code={o.code} name={o.name} /> {o.name}</button>)}
        {!shown.length && <p>{tr('لا نتائج')}</p>}
      </div>}
    </div>
  );
}
