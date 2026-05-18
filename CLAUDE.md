# CLAUDE.md — مرجع المساعد الذكي لمشروع "تمريني"

## المشروع

**"تمريني"** — PWA لتتبع التمارين الرياضية. متعدد المستخدمين، كل مستخدم له جدوله الخاص.

**الجمهور:** عربي، واجهة عربية بالكامل (RTL).  
**المنصة:** Pi 4 خادم منزلي — يُوصَل عبر Tailscale.

---

## Stack التقني

| الطبقة | التقنية |
|--------|--------|
| Framework | Next.js (App Router) + TypeScript |
| Styling | Tailwind CSS |
| DB | PostgreSQL 16 (shared-postgres، port 5434) |
| Auth | HMAC-SHA256 Bearer tokens + PIN رباعي |
| Deploy | Docker Compose + Tailscale Serve |

---

## بنية الملفات

```
src/
├── app/
│   ├── page.tsx                     # الصفحة الرئيسية — قائمة الأيام
│   ├── session/[id]/page.tsx        # جلسة التمرين (id='new' أو رقم)
│   ├── history/page.tsx             # سجل الجلسات
│   ├── history/[id]/page.tsx        # تفاصيل جلسة واحدة
│   ├── progress/[exerciseId]/page.tsx # تقدم تمرين معين (chart)
│   ├── schedule/page.tsx            # قائمة الأيام للتعديل
│   ├── schedule/[dayId]/page.tsx    # محرر اليوم (تمارين + بدائل)
│   ├── settings/page.tsx            # إعدادات (set_count + تغيير PIN)
│   └── api/
│       ├── auth/login/route.ts      # POST — PIN login → token
│       ├── auth/setup-pin/route.ts  # POST — إعداد PIN الأول
│       ├── users/route.ts           # GET (قائمة) + POST (إنشاء)
│       ├── users/[id]/route.ts      # PATCH (set_count + pin)
│       ├── users/me/route.ts        # GET — المستخدم الحالي
│       ├── days/route.ts            # GET + POST
│       ├── days/[dayId]/route.ts    # PATCH + DELETE
│       ├── days/[dayId]/exercises/  # GET تمارين اليوم
│       ├── exercises/route.ts       # GET — كتالوج التمارين (39 تمرين)
│       ├── sessions/route.ts        # GET + POST
│       ├── sessions/[id]/route.ts   # GET + PATCH + DELETE
│       ├── sets/route.ts            # POST — حفظ سيت
│       └── progress/[exerciseId]/   # GET تقدم التمرين
├── components/
│   └── UserGate.tsx                 # بوابة المصادقة (state machine)
└── lib/
    ├── api.ts                       # client-side: token storage + apiFetch
    ├── auth.ts                      # server-side: signToken + verifyToken
    ├── db.ts                        # pg pool + getUserId(req)
    └── pin.ts                       # generateSalt + hashPin + verifyPin
```

---

## نظام المصادقة

### Tokens (server-side) — `src/lib/auth.ts`
- **التوقيع:** HMAC-SHA256 (`AUTH_SECRET` من `.env`)
- **الصيغة:** `base64url(payload).base64url(signature)` — صيغة بسيطة (ليس JWT)
- **TTL:** 90 يوم
- **التحقق:** `timingSafeEqual` لمنع timing attacks

### PIN (server-side) — `src/lib/pin.ts`
- **Hash:** HMAC-SHA256 مع salt عشوائي 16 بايت
- **الجداول:** `pin_hash VARCHAR(64)`, `pin_salt VARCHAR(32)` في جدول `users`
- **إجباري:** كل مستخدم لازم يضع PIN — بدونه يُجبر على الإعداد فور أول تسجيل دخول

### Client-side — `src/lib/api.ts`
- Token يُخزَّن في `localStorage` (المفتاح: `tamrini_token`)
- `apiFetch()` تُضيف `Authorization: Bearer <token>` تلقائياً
- 401 response → `clearSession()` + `window.location.reload()`

### UserGate — `src/components/UserGate.tsx`
**State machine (screen types):**
```
loading → user_list → pin_login         (مستخدم له PIN)
                    → pin_setup_1/2     (مستخدم بدون PIN — إجباري)
                    → create_name → create_pin_1 → create_pin_2
```
- PIN keypad يستخدم `dir="ltr"` لمنع عكس الأرقام في RTL
- `submitLogin` → `POST /api/auth/login` → `setToken + setCurrentUserId`
- `submitCreateUser` → `POST /api/users` → `setToken + setCurrentUserId + markNewUser()`

---

## نظام الأيام (per-user)

- كل مستخدم له أيامه الخاصة (`days.user_id`)
- **Template days:** `days` بـ `user_id IS NULL` — تُنسخ لكل مستخدم جديد عند التسجيل
- النسخ يحدث داخل transaction في `POST /api/users`
- DDL: `docker exec shared-postgres psql -U admin -d tamrini`

### نموذج slots (محرر الجدول)
```
slots: number[][]
// مثال: [[1], [2, 3], [4]]
// = تمرين 1، ثم اختيار بين 2 و3، ثم 4
```
`PATCH /api/days/[dayId]` يحذف `day_exercises` الحالية ويُعيد الإدراج.

---

## الجلسات (Lazy Creation)

- الجلسة **لا تُنشأ في DB** عند الضغط على يوم — فقط عند حفظ أول سيت
- `session/new?day=X` → `sessionId = null` في الـ state
- `saveSet()` ينشئ الجلسة lazily: `POST /api/sessions` ثم يحفظ السيت
- `set_count` يأتي من `user_profile.set_count` (1-4، يُعدَّل في Settings)

---

## النشر

### قاعدة أساسية: `docker compose up -d --build` دائماً للكود الجديد

```bash
cd /home/pi/projects/tamrini
docker compose up -d --build
```

### Tailscale + basePath
- Tailscale Serve يوجّه `/tamrini/` → `localhost:3002` ويحذف الـ prefix
- **لذلك:** `basePath` في `next.config.ts` **مفعّل** (`/tamrini`)، لكن Tailscale يحذفه
- `NEXT_PUBLIC_BASE_PATH=/tamrini` مُخبَّز في Dockerfile (بناء وقت، ليس runtime)
- `assetPrefix: '/tamrini'` في next.config.ts للـ assets

### متغيرات البيئة (`.env` — لا يُرفع لـ git)
```
DB_PASSWORD=ihr3rNPB3MUCIfhwXf2OTxw-
AUTH_SECRET=594e5cc2acbd3f8244923ad0359006b3f9ca29e71c0238f0f134172d1fcad8a4
```

---

## قاعدة البيانات

**الاتصال:** shared-postgres على port 5434  
**المستخدم للقراءة/الكتابة:** `tamrini_user`  
**المستخدم للـ DDL:** `admin`

```bash
# DDL (ALTER TABLE, CREATE, إلخ)
docker exec shared-postgres psql -U admin -d tamrini

# استعلامات عادية
docker exec shared-postgres psql -U tamrini_user -d tamrini
```

### الجداول الأساسية
| الجدول | الوصف |
|--------|-------|
| `users` | id, name, color, set_count, pin_hash, pin_salt |
| `days` | id, day_number, name_ar, description_ar, user_id |
| `day_exercises` | day_id, exercise_id, sort_order, group_id |
| `exercises` | id, name_ar, muscle_group, image |
| `sessions` | id, day_id, user_id, set_count, started_at, finished_at |
| `sets` | id, session_id, exercise_id, set_number, reps, weight |

---

## قواعد مهمة

### الأرقام — استخدم `ar-SA-u-nu-latn` دائماً
```typescript
// ✅ أرقام لاتينية مع نص عربي
date.toLocaleDateString('ar-SA-u-nu-latn')
// ❌ تنتج أرقاماً هندية (٠-٩)
date.toLocaleDateString('ar-SA')
```

### الأمان
- `getUserId(req)` يقرأ `Authorization: Bearer` فقط — لا يثق بأي ID من الـ client
- `setup-pin` endpoint يعمل فقط إذا `pin_hash IS NULL` — منع التلاعب
- لا تستخدم `basePath` في Next.js config (يكسر routing مع Tailscale) — استخدم `assetPrefix`

### PIN Keypad
```tsx
// إجباري لمنع عكس الأرقام في RTL
<div dir="ltr" className="grid grid-cols-3 ...">
```

---

## GitHub
**المستودع:** https://github.com/baljadrawy/tamrini

```bash
cd /home/pi/projects/tamrini
git pull origin main
docker compose up -d --build
```

---

**آخر تحديث:** 2026-05-18  
**النسخة:** 2.0
