import { useSyncExternalStore } from 'react';

import { AR } from './i18n.ar';
import { EN } from './i18n.en';
import { PATTERNS } from './i18n.patterns';

type Lang = 'ar' | 'en';
let lang: Lang = 'ar';
try { if (localStorage.getItem('wd-lang') === 'en') lang = 'en'; } catch { /* storage unavailable */ }
const listeners = new Set<() => void>();
const apply = () => {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
};
apply();

export const currentLang = () => lang;
export function setLang(next: Lang) {
  lang = next;
  try { localStorage.setItem('wd-lang', lang); } catch { /* storage unavailable */ }
  apply();
  listeners.forEach((l) => l());
}
const toggle = () => setLang(lang === 'ar' ? 'en' : 'ar');
export const subscribeLang = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Translates an Arabic source string, including generated sentences that follow a known pattern. */
export function translate(ar: string): string {
  if (lang === 'ar') return AR[ar] ?? ar;
  const hit = EN[ar];
  if (hit !== undefined) return hit;
  for (const [pattern, build] of PATTERNS) {
    const m = pattern.exec(ar);
    if (m) return build(m.slice(1), translate);
  }
  return ar;
}

export const number = (v: number, digits = 1) => new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: digits }).format(v);
export const percent = (ratio: number, digits = 1) => new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: digits }).format(ratio);

export function useLang() {
  const current = useSyncExternalStore(subscribeLang, currentLang, currentLang);
  return { lang: current, tr: <T extends string | undefined>(ar: T) => (ar === undefined ? ar : translate(ar)) as T extends string ? string : undefined, toggle, next: current === 'ar' ? 'EN' : 'ع' };
}
