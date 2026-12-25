import { useCallback, useEffect, useState } from 'react';
import { currentLang, useLang } from '../../i18n';
import type { SaveInfo, SaveManager } from '../../core/save/SaveManager';

const readMinutes = () => { try { return Number(localStorage.getItem('wd-autosave') ?? 5); } catch { return 5; } };


export function SavePanel({ saves, canSave, nameOf, onLoad }: { saves: SaveManager; canSave: boolean; nameOf(player: string): string; onLoad(id: string): Promise<string> }) {
  const { tr } = useLang();
  const [list, setList] = useState<SaveInfo[]>([]);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [deleting, setDeleting] = useState('');
  const [minutes, setMinutes] = useState(readMinutes);

  const refresh = useCallback(() => saves.list().then(setList, () => setMessage(tr('التخزين غير متاح'))), [saves]);
  const run = (task: Promise<unknown>, done: string) =>
    task.then(() => { setMessage(done); return refresh(); }, (e) => setMessage(`${tr('فشلت العملية')}: ${e instanceof Error ? e.message : e}`));

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    try { localStorage.setItem('wd-autosave', String(minutes)); } catch { /* preference only */ }
    if (!minutes || !canSave) return;
    const timer = setInterval(() => void saves.autosave().then((ok) => {
      setMessage(ok ? `${tr('حفظ تلقائي')} ${new Date().toLocaleTimeString(currentLang())}` : tr('فشل الحفظ التلقائي؛ الحفظ السابق باقٍ'));
      return refresh();
    }), minutes * 60_000);
    return () => clearInterval(timer);
  }, [saves, minutes, canSave, refresh]);

  return (
    <details className="game" open>
      <summary>{tr('الحفظ والتحميل')}</summary>
      <label>{tr('الحفظ التلقائي')}
        <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
          {[0, 1, 5, 15].map((m) => <option key={m} value={m}>{m ? `${m} ${tr('دقيقة')}` : tr('معطل')}</option>)}
        </select>
      </label>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder={tr('اسم الحفظ')} />
      <button disabled={!canSave} onClick={() => void run(saves.save(name), tr('تم الحفظ'))}>{tr('حفظ جديد')}</button>
      <p role="status">{message}</p>
      {list.map(({ id, data, error }) => (
        <div key={id}>
          <p>{data ? `${data.name} · ${data.clock.date} · ${nameOf(data.player)} · ${data.modifiedAt.slice(0, 16)} · v${data.gameVersion}` : `${id}: ${tr('تالف')} (${error})`}</p>
          <button onClick={() => { if (window.confirm(tr('تحميل هذا الحفظ يستبدل الحالة الحالية. متابعة؟'))) void onLoad(id).then((done) => setMessage(tr(done)), (e) => setMessage(`${tr('فشلت العملية')}: ${e instanceof Error ? e.message : e}`)); }}>{tr('تحميل')}</button>
          {data && <button onClick={() => void run(saves.rename(id, name), tr('تمت إعادة التسمية'))} disabled={!name.trim()}>{tr('تسمية')}</button>}
          {deleting === id
            ? <button onClick={() => { setDeleting(''); void run(saves.delete(id), tr('تم الحذف')); }}>{tr('تأكيد الحذف')}</button>
            : <button onClick={() => setDeleting(id)}>{tr('حذف')}</button>}
        </div>
      ))}
    </details>
  );
}
