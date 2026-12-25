import { useState } from 'react';
import { useLang } from '../i18n';
import { CATEGORIES, chronicle, type Category, type Entry } from '../systems/chronicle/ChronicleSystem';
import { useSystems } from './store';

export const CATEGORY_LABEL: Record<Category, string> = {
  politics: 'سياسة', economy: 'اقتصاد', diplomacy: 'دبلوماسية', crisis: 'أزمات', infrastructure: 'بنية تحتية', decision: 'قرارات وطنية',
};

export function useEntryTitle(nameOf: (id: string) => string) {
  const { tr } = useLang();
  return (e: Entry) => tr(e.title)
    .replace('{a}', e.a ? nameOf(e.a) : '').replace('{b}', e.b ? nameOf(e.b) : '')
    .replace('{x}', e.x ? tr(e.x) : '').replace('{n}', String(e.n ?? ''));
}

export function EventList({ nameOf }: { nameOf(id: string): string }) {
  useSystems('chronicle');
  const { tr } = useLang();
  const title = useEntryTitle(nameOf);
  const [filter, setFilter] = useState<Category | ''>('');
  const [open, setOpen] = useState<number>();
  const list = chronicle.all().filter((e) => !filter || e.category === filter);
  return (
    <div className="events">
      <div className="events__filters">
        {(['', ...CATEGORIES] as const).map((c) => <button key={c} aria-pressed={filter === c} onClick={() => setFilter(c)}>{tr(c ? CATEGORY_LABEL[c] : 'الكل')}</button>)}
        {chronicle.unread > 0 && <button onClick={() => chronicle.markRead()}>{tr('تعليم الكل كمقروء')}</button>}
      </div>
      {!list.length && <p className="empty">{tr('لا أحداث بعد.')}</p>}
      <ol>{list.map((e) => <li key={e.id} className={e.read ? undefined : 'unread'}>
        <button aria-expanded={open === e.id} onClick={() => { setOpen(open === e.id ? undefined : e.id); if (!e.read) chronicle.markRead(e.id); }}>
          <time dir="ltr">{e.date}</time><span className={`tag tag--${e.category}`}>{tr(CATEGORY_LABEL[e.category])}</span><span>{title(e)}</span>
        </button>
        {open === e.id && <div className="events__detail">
          {e.detail && <p>{tr(e.detail)}</p>}
          {e.cause && <p><small>{tr('السبب:')} {tr(e.cause)}</small></p>}
          {!e.detail && !e.cause && <p><small>{tr('لا تفاصيل إضافية.')}</small></p>}
        </div>}
      </li>)}</ol>
    </div>
  );
}
