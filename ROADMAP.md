# تمريني — خارطة الطريق

## الحالة الحالية
تطبيق PWA لتتبع التمارين والأوزان. يعمل عبر Tailscale Funnel على `/tamrini/`.

## ما يعمل حالياً
- [x] عرض أيام التمرين (4 أيام)
- [x] بدء جلسة تمرين واختيار عدد السيتات (3 أو 4)
- [x] تسجيل الوزن والعدات لكل تمرين
- [x] تمارين بديلة (اختيار من مجموعة)
- [x] إنهاء الجلسة وحفظها
- [x] صفحة السجل (تاريخ الجلسات)
- [x] PWA (يُنصَّب على الشاشة الرئيسية)
- [x] دعم RTL / عربي كامل
- [x] داتابيز PostgreSQL على shared-postgres

## الإعداد التقني
- **Stack:** Next.js 16 (App Router) + TypeScript + Tailwind
- **Port:** 3002 (`network_mode: host`)
- **Funnel:** `https://pi-server.tail86cf7.ts.net/tamrini/`
- **DB:** `tamrini` على shared-postgres (port 5434)
- **ملاحظة مهمة:** لا تضيف `basePath` لـ `next.config.ts` — Tailscale يحذف الـ prefix تلقائياً، والـ navigation يعتمد على `NEXT_PUBLIC_BASE_PATH` في `src/lib/api.ts`

## أفكار مستقبلية
- [ ] إضافة / تعديل التمارين من الواجهة
- [ ] رسوم بيانية لتطور الأوزان
- [ ] إشعارات تذكير بالتمرين
- [ ] دعم أكثر من 4 أيام
