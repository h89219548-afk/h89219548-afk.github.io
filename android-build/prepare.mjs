// Makes dist/ self-contained for the APK. The source files are left untouched.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

// MAP V17 carries its data inside the HTML; these folders are never requested at run time.
for (const dir of ['data', 'flags']) rmSync(`dist/strategic-map-v17/${dir}`, { recursive: true, force: true });

const index = readFileSync('dist/index.html', 'utf8').replace(/\s*<link[^>]+fonts\.googleapis\.com[^>]*>/, '');
writeFileSync('dist/index.html', index);

console.log('dist prepared for Android');
