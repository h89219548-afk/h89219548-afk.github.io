import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { EN } from '../src/i18n.en';
import { setLang, translate } from '../src/i18n';

const ARABIC = /[\u0621-\u064A]/;
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []));
const literals = (source: string) => [...source.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '$1').matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)].map((m) => m[1] ?? m[2] ?? m[3]!);

/** Interface sources, plus simulation sources whose text reaches the screen. */
const SOURCES = [...files('src/ui'), ...files('src/components'), ...files('src/map'), ...files('src/app'), ...files('src/systems'), 'src/core/state/gameState.ts', 'src/core/save/SaveManager.ts'];

describe('localization', () => {
  test('every Arabic string literal has an English entry', () => {
    const missing = new Set<string>();
    for (const f of SOURCES) for (const s of literals(readFileSync(f, 'utf8'))) {
      if (ARABIC.test(s) && !s.includes('${') && translateEnglish(s) === s) missing.add(`${f}: ${s}`);
    }
    expect([...missing]).toEqual([]);
  });

  test('no English entry still contains Arabic', () => {
    expect(Object.values(EN).filter((v) => ARABIC.test(v))).toEqual([]);
  });

  test('no Arabic text is written directly in markup', () => {
    const bare: string[] = [];
    for (const f of SOURCES.filter((x) => x.endsWith('.tsx'))) {
      for (const m of readFileSync(f, 'utf8').matchAll(/>([^<>{}'"`;=()]*[\u0621-\u064A][^<>{}'"`;=()]*)</g)) bare.push(`${f}: ${m[1]!.trim()}`);
    }
    expect(bare).toEqual([]);
  });

  test('switching language is immediate and patterns translate generated sentences', () => {
    setLang('en');
    expect(translate('الحكومة')).toBe('Government');
    expect(translate('حجب الثقة بأغلبية 51 مقعداً')).toBe('No confidence, carried by 51 seats');
    setLang('ar');
    expect(translate('الحكومة')).toBe('الحكومة');
  });
});

function translateEnglish(s: string) {
  setLang('en');
  const out = translate(s);
  setLang('ar');
  return out;
}
