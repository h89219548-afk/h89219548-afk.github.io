# تقرير المرحلة 7

## المعمارية
- أُعيد استخدام Engine (هو محرك محاكاة العالم) و SimulationLoop و SystemRegistry و EventBus و StateManager.
- التقويم: ميلادي بتوقيت UTC، البداية 2026-01-01 (من `engine.config.json`).
- الوقت: عند ×1 يمر يوم لعبة كل ثانية. السرعات 1، 2، 5، 10، 25، 50.
- الجدولة: نبضة كل 100ms، والفارق الأقصى 1000ms، و16 يوماً كحد للنبضة؛ الزائد يُهمل. تتوقف اللعبة عند إخفاء التطبيق.
- الأنظمة المستقبلية: `GameSystem` مع `interval` و `saveState/loadState`.
- الحفظ: IndexedDB، مخطط 1، نسخة احتياطية، كتابة متسلسلة، تحميل كامل أو لا شيء. حفظ تلقائي كل 5 دقائق افتراضياً. البيانات الجغرافية لا تُنسخ داخل الحفظ.
- localStorage لتفضيل الحفظ التلقائي فقط.

## ملفات
جديدة: core/time/calendar.ts، core/save/، components/game/، tests/save.test.ts. معدلة: Engine، GameClock، SystemRegistry، system.ts، gameEvents، engineConfig، useEngine، App، app.css.

## الاختبارات
انظر النتيجة في رد التسليم. Vitest بديل مؤقت، و TypeScript للمنطق فقط، وتجميع esbuild دون MapLibre. **لم تُشغّل:** npm install، البناء الإنتاجي، IndexedDB في متصفح، Android.

## حدود معروفة ونواقص
- لا اختبارات لـ IndexedDB ولا للوحات الواجهة، ولا للترحيل (لا توجد نسخ أقدم).
- حالة العالم لا تشمل «إعدادات العالم» ولا إصدار البيانات الجغرافية.
- عند تعذر IndexedDB لا يوجد بديل تخزين.
- لا قياسات أداء.
