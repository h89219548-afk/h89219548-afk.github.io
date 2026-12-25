import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const APP = 'com.worlddominion.sandbox';
const sh = (c) => execSync(c, { encoding: 'utf8', maxBuffer: 64e6 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync('results', { recursive: true });
const report = [], errors = [];
const shot = (name) => writeFileSync(`results/${name}.png`, execSync('adb exec-out screencap -p', { maxBuffer: 64e6 }));

let ws, seq = 0;
const waiting = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq;
  const timer = setTimeout(() => reject(new Error(`${method} timed out`)), 60000);
  waiting.set(id, (m) => { clearTimeout(timer); resolve(m.result); });
  ws.send(JSON.stringify({ id, method, params }));
});
async function connect() {
  for (let i = 0; i < 40; i++) {
    await sleep(3000);
    try {
      const pid = sh(`adb shell pidof ${APP}`).trim();
      sh(`adb forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
      const page = (await (await fetch('http://127.0.0.1:9222/json')).json()).find((p) => p.type === 'page');
      if (!page) continue;
      ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.id) return waiting.get(m.id)?.(m);
        if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
        if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
      };
      await send('Runtime.enable');
      return;
    } catch { /* app still starting */ }
  }
  throw new Error('WebView debugger never appeared');
}
const js = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
async function until(expression, seconds = 90) {
  for (let i = 0; i < seconds; i++) { if (await js(expression)) return true; await sleep(1000); }
  return false;
}
async function step(name, fn) {
  try { await fn(); report.push(`PASS ${name}`); } catch (e) { report.push(`FAIL ${name}: ${e.message}`); }
  shot(`${String(report.length).padStart(2, '0')}`);
}
const need = (ok, what) => { if (!ok) throw new Error(what); };
const clickText = (selector, text) => js(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(selector)})].find((x) => x.textContent.includes(${JSON.stringify(text)})); b?.click(); return !!b; })()`);
const type = (selector, value) => js(`(() => { const i = document.querySelector(${JSON.stringify(selector)}); if (!i) return false;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(value)}); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
const start = () => sh(`adb shell am start -W -n ${APP}/.MainActivity`);

// The emulator's own launcher can hang and cover the game with a system dialog.
sh('adb shell settings put global hide_error_dialogs 1');
sh('adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS');
sh('adb shell svc wifi disable'); sh('adb shell svc data disable');
sh('adb logcat -c');
start();
await step('launch with network off, Arabic RTL', async () => {
  await connect();
  need(await until(`!!document.querySelector('.shell')`), 'game shell did not render');
  need(await js(`document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar'`), 'not Arabic RTL');
});
await step('offline map ready', async () => {
  need(await until(`!!document.querySelector('canvas') && !document.body.innerText.includes('جارٍ تحميل الخريطة')`, 120), 'map did not become ready');
  need(!(await js(`document.body.innerText.includes('تعذّر تحميل')`)), 'load error shown');
  await sleep(8000);
});
await step('choose Algeria', async () => {
  await clickText('.shell__bottom button', 'الدولة');
  need(await until(`!!document.querySelector('.countries input')`), 'no search box');
  await until(`!document.querySelector('.countries').innerText.includes('جارٍ تحميل')`);
  await type('.countries input', 'DZ');
  await sleep(1500);
  need(await js(`(() => { const b = document.querySelector('.countries > button'); b?.click(); return !!b; })()`), 'no search result');
  need(await until(`!!document.querySelector('.countries button.primary')`), 'no choose button');
  await clickText('.countries button.primary', 'اختيار');
  need(await until(`!!document.querySelector('.overlay')`), 'no confirm dialog');
  await clickText('.overlay button', 'تأكيد');
  need(await until(`!document.querySelector('.overlay') && document.querySelector('.shell__top strong').innerText.length > 0`), 'country not taken');
  await sleep(5000);
});
for (const label of ['نظرة عامة', 'الحكومة', 'الاقتصاد', 'السكان', 'الجيش', 'الدبلوماسية', 'الاستخبارات', 'الموارد', 'البنية التحتية', 'التقنية', 'التجارة', 'العلاقات الخارجية', 'الإحصاءات الوطنية', 'الأحداث', 'الإعدادات']) {
  await step(`section ${label}`, async () => {
    const before = errors.length;
    await clickText('.shell__bottom button', 'الأقسام');
    need(await until(`!!document.querySelector('.shell__sheet .shell__nav button')`, 15), 'menu did not open');
    need(await js(`(() => { const b = [...document.querySelectorAll('.shell__nav button')].find((x) => x.getAttribute('aria-label') === ${JSON.stringify(label)}); b?.click(); return !!b; })()`), 'menu entry missing');
    need(await until(`document.querySelector('.shell__section h1')?.innerText === ${JSON.stringify(label)}`, 15), 'section did not open');
    await sleep(1500);
    need(errors.length === before, `page error: ${errors.at(-1)}`);
  });
}
await step('save game', async () => {
  need(await js(`(() => { const b = [...document.querySelectorAll('.game button')].find((x) => x.textContent.trim() === 'حفظ جديد'); b?.click(); return !!b; })()`), 'no save button');
  need(await until(`document.querySelector('.game [role=status]').innerText.includes('تم الحفظ')`, 30), 'save not confirmed');
});
await step('save survives app restart', async () => {
  ws.close(); sh(`adb shell am force-stop ${APP}`); start(); await connect();
  need(await until(`!!document.querySelector('.shell__bottom')`), 'no shell after restart');
  await clickText('.shell__bottom button', 'الأقسام');
  await until(`!!document.querySelector('.shell__nav button[data-section=settings]')`, 15);
  await js(`document.querySelector('.shell__nav button[data-section=settings]').click()`);
  need(await until(`[...document.querySelectorAll('.game button')].some((b) => b.textContent.trim() === 'تحميل')`, 30), 'saved game not listed');
});
await step('back button closes the panel', async () => {
  sh('adb shell input keyevent 4');
  need(await until(`!document.querySelector('.shell__sheet:not(.shell__sheet--collapsed)')`, 15), 'panel still open');
});
await step('strategic map V17 opens offline', async () => {
  await js(`document.querySelector('.shell__top button[title*="V17"]').click()`);
  need(await until(`!!document.querySelector('.strategic-map-overlay iframe')?.contentDocument?.querySelector('canvas, svg')`, 90), 'V17 did not draw');
});
await step('V17 paints the land', async () => {
  // Share of the canvas that is not the sea colour, sampled over time: proves the land is actually painted.
  const land = () => js(`(() => { const w = document.querySelector('.strategic-map-overlay iframe').contentWindow, c = w.document.querySelector('canvas');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let land = 0, all = 0;
    for (let i = 0; i < d.length; i += 4 * 97) { all++; if (Math.abs(d[i] - 10) + Math.abs(d[i + 1] - 18) + Math.abs(d[i + 2] - 34) > 24) land++; }
    return Math.round(100 * land / all); })()`);
  const samples = [];
  for (const wait of [10, 30, 60]) { await sleep(wait * 1000); samples.push(await land()); shot(`v17-${samples.length}`); }
  await js(`document.querySelector('.strategic-map-overlay iframe').contentDocument.querySelector('#zi').click()`);
  await sleep(15000); samples.push(await land()); shot('v17-zoomed');
  report.push(`INFO V17 land pixels % at 10s, 40s, 100s, after zoom: ${samples.join(', ')}`);
  need(samples.at(-2) >= 10, `land not painted (${samples.join(', ')})`);
});
await step('process still alive, no crash', async () => {
  need(sh(`adb shell pidof ${APP}`).trim(), 'app process gone');
  need(!/FATAL EXCEPTION/.test(sh('adb logcat -d -b crash')), 'crash in logcat');
});

writeFileSync('results/logcat.txt', sh('adb logcat -d -s chromium Capacitor Capacitor/Console AndroidRuntime').slice(-200000));
writeFileSync('results/e2e.txt', report.join('\n') + `\n\nPage errors (${errors.length}):\n${errors.slice(0, 50).join('\n')}\n`);
console.log(report.join('\n'), errors.slice(0, 10));
ws?.close();
process.exit(report.some((r) => r.startsWith('FAIL')) ? 1 : 0);
