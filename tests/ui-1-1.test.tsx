import { renderToString } from 'react-dom/server';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { CountryFlag } from '../src/components/common/CountryFlag';
import { setLang } from '../src/i18n';
import { dragSheet, panels, tapSheet, type Panels } from '../src/ui/layout';
import { SECTIONS } from '../src/ui/sections/list';

describe('flags', () => {
  test('every bundled country code renders an SVG flag class', () => {
    const countries = JSON.parse(readFileSync('public/data/countries.json', 'utf8')) as { iso2: string }[];
    const bad = countries.filter((c) => !renderToString(<CountryFlag code={c.iso2} name="x" />).includes(`fi fi-${c.iso2.toLowerCase()}`));
    expect(bad).toEqual([]);
  });
  test('unknown, malformed and missing codes fall back to initials', () => {
    for (const code of ['ZZ', 'country:FRA', '', undefined]) {
      const html = renderToString(<CountryFlag code={code} name="Testland" />);
      expect(html.includes('wd-country-flag__fallback')).toBe(true);
      expect(html.includes('fi fi-')).toBe(false);
    }
  });
  test('no emoji anywhere in the sources', () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
    const hits = files('src').filter((f) => /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});

describe('navigation and layout', () => {
  test('all required destinations exist once', () => {
    const ids = SECTIONS.map(([id]) => id);
    for (const id of ['overview', 'government', 'economy', 'population', 'military', 'diplomacy', 'intelligence', 'resources', 'infrastructure', 'technology', 'trade', 'relations', 'statistics', 'events', 'settings']) {
      expect(ids.filter((x) => x === id)).toHaveLength(1);
    }
  });
  const start: Panels = { nav: true, info: true, events: false, section: null };
  test('below 1600px the drawer and the country panel take turns', () => {
    const open = panels(start, { type: 'open', section: 'economy' }, 1366);
    expect(open).toEqual({ nav: false, info: false, events: false, section: 'economy' });
    expect(panels(open, { type: 'toggleInfo' }, 1366).section).toBeNull();
    expect(panels(start, { type: 'open', section: 'economy' }, 1920).info).toBe(true);
  });
  test('panels collapse independently', () => {
    expect(panels(start, { type: 'toggleNav' }, 1920)).toEqual({ ...start, nav: false });
    expect(panels(start, { type: 'toggleEvents' }, 1920)).toEqual({ ...start, events: true });
  });
  test('bottom sheet states', () => {
    expect(tapSheet('collapsed')).toBe('half');
    expect(tapSheet('half')).toBe('full');
    expect(tapSheet('full')).toBe('collapsed');
    expect(dragSheet('collapsed', 100)).toBe('half');
    expect(dragSheet('collapsed', 400)).toBe('full');
    expect(dragSheet('full', -100)).toBe('half');
    expect(dragSheet('half', 10)).toBe('half');
    expect(dragSheet('collapsed', -100)).toBe('collapsed');
  });
  test('language sets the document direction', () => {
    const doc = { documentElement: { lang: '', dir: '' } };
    (globalThis as { document?: unknown }).document = doc;
    setLang('en');
    expect(doc.documentElement.dir).toBe('ltr');
    setLang('ar');
    expect(doc.documentElement.dir).toBe('rtl');
    delete (globalThis as { document?: unknown }).document;
  });
});
