# WORLD DOMINION: GLOBAL SANDBOX

إصدار مرشح غير نهائي / Unfinished release candidate: `1.2.0-rc.0`

## Run (Node 20+)
```
npm ci
npm run data     # downloads borders, capitals and cities (internet needed, run once)
npm run dev
```
Checks: `npm test`, `npm run typecheck`, `npm run build`, `npm run preview`.

If `npm ci` rejects the lock file, run `npm install --package-lock-only` once and commit the result. The `flag-icons` entry was added by hand without an integrity hash (see `FINAL-IMPLEMENTATION-REPORT.md`).

## Deploy to GitHub Pages
1. Push to the `main` branch.
2. In the repository: Settings → Pages → Source → **GitHub Actions**.
3. Open the Actions tab and wait for `deploy` to finish. The job shows the site address.

## التثبيت والتشغيل على Replit
1. أنشئ مشروع Node.js وارفع ملف المشروع الحالي.
2. فك ضغط ملف المشروع داخل مجلد العمل.
3. `npm install`
4. `npm run dev` ثم افتح Webview، واضغط "فتح خريطة العالم".

## أوامر التطوير
`npm test` و`npm run typecheck` و`npm run build` و`npm run preview`

## مزود الخرائط ومتغيرات البيئة
`VITE_MAP_STYLE_URL`: رابط style.json (انظر `.env.example`). على Replit أضفه في Secrets. إن تُرك فارغاً يُستخدم OpenFreeMap للتطوير. أي مفتاح في الرابط يظهر للمتصفح، فقيّده بالنطاق من لوحة المزود.

## Android
افتح رابط Webview في Chrome. إصبع للتحريك، وإصبعان للتكبير والتدوير.

## حل المشكلات
- خريطة فارغة أو خطأ تحميل: تحقق من الإنترنت ومن رابط النمط، ثم "إعادة المحاولة".
- خطأ WebGL: حدّث المتصفح.
- أي خطأ في `npm install` أو `build`: انسخه كاملاً.

## الوثائق
`docs/PHASE4_REPORT.md` (التقرير والاختبارات) و`docs/GEOGRAPHY.md`.

## المرحلة 5
البيانات في `public/data`. إعادة توليدها: `python3 scripts/build_iso.py` (يحتاج iso-codes على Debian/Ubuntu، ثم أعد إضافة الحدود). الحدود والتفاصيل: `docs/PHASE5_REPORT.md`.
على Replit: نفس خطوات التشغيل أعلاه، والنشر Static بالأمر `npm install && npm run build` والمجلد `dist`.

قبل التشغيل نفّذ `npm run data` مرة واحدة لتنزيل الحدود والمدن.

## المرحلة 6
التشغيل على Replit بزر Run. التقرير: `docs/PHASE6_REPORT.md`.

## المرحلة 8
الإصدار 0.8.1 يتضمن سجلات موارد وسكان تقديرية موسومة SCENARIO عند غياب البيانات الرسمية. هذه تقديرات لعب وليست إحصاءات وطنية موثقة. المنهجية: `docs/RESOURCE_SCENARIO_ASSUMPTIONS.md`. يمكن إعادة توليدها بالأمرين `python3 scripts/build-resource-scenarios.py` و`python3 scripts/build-demographic-scenarios.py`. عند توفر اتصال إنترنت يمكن استبدال ملف السكان التقديري ببيانات البنك الدولي عبر `npm run demographics`. لا تزال اختبارات Vitest والبناء الإنتاجي بحاجة إلى تشغيل في بيئة تستطيع تثبيت حزم npm.

## المرحلة 7
الحفظ في IndexedDB داخل متصفحك (مسح بيانات الموقع يحذفه). الحفظ التلقائي يُضبط من لوحة «الحفظ والتحميل». التشغيل على Replit بزر Run.

## المرحلة 9 — السياسة الداخلية والحكومة
الإصدار `0.9.0` يضيف محاكاة سياسية داخلية لكل دولة/إقليم محمّل، مع حكومات وأحزاب وائتلافات وبرلمان وتشريعات وانتخابات ورأي عام واستقرار ووزراء وسياسة إقليمية وقرارات AI. السجلات السياسية الأولية **سيناريوهات اصطناعية وليست بيانات سياسية حقيقية**؛ لا تستخدم أسماء أو نتائج واقعية مزعومة. يعمل النظام شهرياً على ساعة المحاكاة الحالية، ويُحفظ عبر `SystemRegistry` وIndexedDB. تعرض واجهة «الحكومة» حالة الدولة وأدوات القوانين والانتخابات والوزراء. ترتبط آثار الضرائب والإنفاق والعمل بنموذج الاقتصاد الحالي. الوثائق: `docs/PHASE9_ARCHITECTURE.md` و`docs/PHASE9_FORMULAS.md` و`docs/PHASE9_SAVE_MIGRATION.md`.

## Phase 9.1 (partial)
See `PHASE9_1_REPORT.md` and `docs/PHASE9_1_POLITICS.md`.


## Phase 10: Global diplomacy foundation

The Phase 10 diplomacy foundation is documented in [PHASE10_IMPLEMENTATION_REPORT.md](./PHASE10_IMPLEMENTATION_REPORT.md). It extends bilateral relations, negotiations, ratified treaties, alliances, scenario organizations, sanctions, peaceful disputes, scheduled foreign aid, diplomatic missions and explainable scheduled AI. Economic and trade effects are routed through existing adapters; unsupported enforcement and data dependencies are explicitly marked pending.


## Phase 10.1 — Diplomatic map and foreign-affairs workflows

The strategic map now includes additional live diplomatic choropleth modes: bilateral trust, bilateral tension, diplomatic network size, active treaties, alliances, organization memberships, active sanctions, unresolved disputes, diplomatic missions, and composite international influence. These modes reuse the existing country IDs and territorial ownership system. The political mode remains available and unchanged.

The Foreign Affairs center also exposes explainable AI decision records, scenario organization creation, peaceful mediation initiation, and recipient acceptance/rejection of aid proposals. Scenario-created organizations are explicitly marked as scenario data.

The map now also draws geometry-derived bilateral diplomatic links. Use the "شبكة العلاقات الدبلوماسية" selector to filter relations, active treaties, alliances, sanctions, unresolved disputes, missions, organizations, or active aid. The lines are based only on recorded simulation records and geographic country/territory geometry; countries without a matching geometry are omitted. The standalone V17 iframe map still does not share this overlay implementation.

## Phase 10.2 — bilateral diplomatic network

Version `1.2.2` adds a live GeoJSON line overlay for recorded bilateral relations, active treaties, alliances, sanctions under active review, unresolved disputes, active diplomatic missions, international-organization membership, and active aid. Country anchor points are derived from polygon geometry, including antimeridian-aware polygon centroid calculation. The map control can filter each link category without rebuilding the map. Unknown or unmapped country IDs are omitted rather than assigned invented coordinates.

### Phase 10.3 — aid transfer accounting (v1.2.3)

Foreign-aid installments now move exact SCU amounts between the existing national treasuries and retain a dated installment ledger in diplomacy saves. Supported aid categories apply only small effects already represented by the economy model. Humanitarian outcomes, tariffs, commodity-level trade enforcement, and payment-system behavior are not simulated. Older Phase 10 aid saves remain loadable.


## Phase 11 — Performance and stability (1.1.0)

Performance changes and verification limits are documented in `docs/PHASE11_PERFORMANCE_AUDIT.md`. Adaptive map quality is available from the map layers panel; it changes map detail only and never changes simulation rules.
