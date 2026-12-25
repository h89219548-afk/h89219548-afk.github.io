// Makes dist/ self-contained for the APK. The source files are left untouched.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

// MAP V17 carries its data inside the HTML; these folders are never requested at run time.
for (const dir of ['data', 'flags']) rmSync(`dist/strategic-map-v17/${dir}`, { recursive: true, force: true });

const index = readFileSync('dist/index.html', 'utf8').replace(/\s*<link[^>]+fonts\.googleapis\.com[^>]*>/, '');
writeFileSync('dist/index.html', index);

copyFileSync('node_modules/@mapbox/mapbox-gl-rtl-text/mapbox-gl-rtl-text.js', 'dist/mapbox-gl-rtl-text.js');

// Map label glyphs (Noto Sans, OFL): Latin, Arabic and Arabic presentation forms.
const starts = [0, 256, 512, 768, 1536, 1792, 7680, 7936, 8192, 64256, 64512, 64768, 65024, 65280];
for (const font of ['Noto Sans Regular', 'Noto Sans Bold']) {
  mkdirSync(`dist/fonts/${font}`, { recursive: true });
  for (const start of starts) {
    const range = `${start}-${start + 255}`;
    const res = await fetch(`https://tiles.openfreemap.org/fonts/${encodeURIComponent(font)}/${range}.pbf`);
    if (!res.ok) throw new Error(`glyphs ${font} ${range}: HTTP ${res.status}`);
    writeFileSync(`dist/fonts/${font}/${range}.pbf`, Buffer.from(await res.arrayBuffer()));
  }
}
console.log('dist prepared for Android');
