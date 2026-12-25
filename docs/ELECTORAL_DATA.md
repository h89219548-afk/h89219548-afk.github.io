# استيراد بيانات انتخابية حقيقية

ضع السجلات في `public/data/electoral.json` (الملف فارغ افتراضياً). `source` و`date` إلزاميان.

    [{ "countryId": "country:XXX", "source": "رابط المصدر الرسمي", "date": "YYYY-MM-DD",
       "regions":   [{ "id": "division:XX-1", "population": 1 }],
       "districts": [{ "id": "d1", "regionId": "division:XX-1", "seats": 1 }] }]

- `regions` تُستعمل فقط إذا غطت كل أقاليم الدولة.
- `districts` تُستعمل فقط إذا ساوى مجموع مقاعدها عدد المقاعد المطلوب شغلها بالدوائر.
- الأرقام في المثال شكلية وليست بيانات.
