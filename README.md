# 🎓 منصة التعليم — Edu Platform

منصة تعليمية كاملة: **باك اند Laravel 12 (PHP)** و **فرونت Next.js 16 + TypeScript**، بواجهة عربية RTL، وأربع لوحات تحكم (مدير النظام، أدمن، معلم، طالب) بصلاحيات منفصلة لكل دور.

---

## المميزات

### الأدوار والصلاحيات
| الصلاحية | مدير النظام | أدمن | معلم | طالب |
|---|:--:|:--:|:--:|:--:|
| إنشاء/تعديل/حذف أي حساب | ✅ | معلمين وطلاب فقط | — | — |
| إنشاء حساب أدمن جديد | ✅ | ❌ | ❌ | ❌ |
| إضافة وتعديل وحذف المواد | ✅ | ✅ | — | — |
| إسناد المعلمين وتسجيل الطلاب في المواد | ✅ | ✅ | — | — |
| رؤية كل الواجبات والدرجات والامتحانات | ✅ | ✅ | مواده فقط | درجاته فقط |
| إنشاء واجبات وتصحيحها | — | — | ✅ | — |
| إنشاء امتحانات وبنك أسئلة | — | — | ✅ | — |
| جدولة حصص مباشرة | — | — | ✅ | — |
| تسليم واجب / أداء امتحان | — | — | — | ✅ |
| نشر إعلانات | ✅ | ✅ | مواده فقط | — |

الصلاحيات مطبقة **في السيرفر** (`role` middleware + فحص ملكية المادة)، مش في الواجهة بس. أي محاولة وصول غير مسموح بها ترجع `403`.

### المواد
- ٦ مواد أساسية جاهزة (رياضيات، علوم، عربي، إنجليزي، دراسات، حاسب).
- إضافة مواد جديدة بلا حدود من لوحة الأدمن: اسم، كود، أيقونة، لون، وصف.
- لكل مادة معلمون (أكثر من واحد) وطلاب مسجلون.

### الواجبات
- المعلم ينشئ واجب: عنوان، تفاصيل، آخر موعد، الدرجة النهائية، وملف مرفق اختياري.
- الطالب يسلّم نص و/أو ملف (صورة أو PDF حتى ١٠ ميجا)، والتسليم المتأخر يتعلّم كـ «متأخر».
- المعلم يشوف كل طلاب المادة بحالتهم (سلّم / لم يسلّم / مصحح) ويحط درجة + ملاحظة.
- الطالب يشوف درجته وملاحظة المعلم، وما يقدرش يعدّل بعد التصحيح.

### الامتحانات (تصحيح تلقائي)
- المعلم يبني الامتحان: مدة، وقت بداية ونهاية، درجة النجاح، ترتيب عشوائي، إظهار الإجابات.
- ثلاثة أنواع أسئلة: اختيار من متعدد، صح/خطأ، إجابة قصيرة (تقبل أكثر من صيغة صحيحة مفصولة بـ `|`).
- الطالب يبدأ المحاولة، الإجابات بتتحفظ تلقائياً سؤال بسؤال، والعدّاد بيسلّم تلقائياً عند انتهاء الوقت.
- عند التسليم: تصحيح فوري لكل سؤال، حساب الدرجة والنسبة والنجاح/الرسوب، ومنع إعادة الأداء.
- المعلم يشوف نتائج كل الطلاب: المتوسط، أعلى وأقل درجة، ونسبة النجاح.

### الحصص المباشرة والإعلانات
- المعلم يجدول حصة برابط Google Meet / Zoom، ويغيّر حالتها (مجدولة → شغالة → انتهت).
- الطالب يشوف الحصص القادمة ويدخل بلينك مباشر.
- إعلانات لكل المنصة أو لمادة معينة.

---

## التشغيل على جهازك

### المتطلبات
- PHP 8.2+ مع إضافات `mbstring`, `openssl`, `pdo_sqlite` (أو `pdo_mysql`), `fileinfo`, `xml`
- [Composer](https://getcomposer.org)
- Node.js 18.18+ و npm

### ١) الباك اند (Laravel)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed      # ينشئ الجداول + بيانات تجريبية
php artisan storage:link        # عشان ملفات الواجبات تبقى قابلة للتحميل
php artisan serve               # http://localhost:8000
```

قاعدة البيانات الافتراضية **SQLite** (ملف `database/database.sqlite` بيتعمل تلقائياً) فمش محتاج تسطّب MySQL. لو عايز MySQL: غيّر في `.env` إلى `DB_CONNECTION=mysql` وحدد بيانات القاعدة، وبعدها `php artisan migrate --seed`.

### ٢) الفرونت اند (Next.js)

```bash
cd frontend
npm install
cp .env.example .env.local      # NEXT_PUBLIC_API_URL=http://localhost:8000/api
npm run dev                     # http://localhost:3000
```

للبناء للإنتاج: `npm run build && npm start`.

> ملاحظة: `NEXT_PUBLIC_API_URL` بيتقرأ وقت البناء، فلو غيّرت رابط الـ API لازم تعيد `npm run build`.

---

## حسابات تجريبية

كلمة المرور للجميع: `Passw0rd!`

| الدور | البريد |
|---|---|
| مدير النظام | `owner@edu.test` |
| أدمن | `admin@edu.test` |
| معلم (رياضيات وإنجليزي) | `teacher1@edu.test` |
| معلم (علوم) | `teacher2@edu.test` |
| معلم (عربي ودراسات) | `teacher3@edu.test` |
| طلاب (١٢ طالب) | `student1@edu.test` … `student12@edu.test` |

البيانات التجريبية فيها ٦ مواد، واجب وامتحان لكل مادة، وحصة مباشرة لكل مادة — يعني تقدر تجرب كل الصفحات من أول تشغيل.

---

## الاختبارات

```bash
cd backend
php artisan test
```

١٠ اختبارات تغطي: تسجيل الدخول، الحساب الموقوف، صلاحيات كل دور، منع الأدمن من إنشاء أدمن، إضافة مادة وإسناد معلمين وطلاب، دورة الواجب كاملة (إنشاء → تسليم → تصحيح → ظهور الدرجة)، التصحيح التلقائي للامتحان (٣ من ٥ = ٦٠٪ ناجح)، منع إعادة الامتحان، ومنع المعلم من مادة لا يدرّسها.

---

## واجهة الـ API

كل الطلبات (ما عدا تسجيل الدخول) محتاجة هيدر: `Authorization: Bearer <token>`

### المصادقة
| الطريقة | المسار | الوظيفة |
|---|---|---|
| POST | `/api/auth/login` | تسجيل الدخول (يرجع token) |
| GET | `/api/auth/me` | بيانات الحساب الحالي |
| POST | `/api/auth/logout` | تسجيل الخروج |
| POST | `/api/auth/password` | تغيير كلمة المرور |
| PUT | `/api/auth/profile` | تعديل الاسم/الهاتف/النبذة |

### مشترك
| الطريقة | المسار |
|---|---|
| GET | `/api/subjects` (المواد المتاحة للدور الحالي) |
| GET | `/api/announcements` |
| POST | `/api/announcements` (أدمن/معلم) |

### الأدمن
`GET /api/admin/dashboard` • `GET|POST /api/admin/users` • `PUT|DELETE /api/admin/users/{id}` • `POST /api/admin/users/{id}/reset-password` • `POST /api/admin/users/{id}/toggle-active` • `GET|POST /api/admin/subjects` • `GET|PUT|DELETE /api/admin/subjects/{id}` • `POST /api/admin/subjects/{id}/teachers` • `POST /api/admin/subjects/{id}/students`

### المعلم
`GET /api/teacher/dashboard` • `GET|POST /api/teacher/assignments` • `PUT|DELETE /api/teacher/assignments/{id}` • `GET /api/teacher/assignments/{id}/submissions` • `POST /api/teacher/submissions/{id}/grade` • `GET|POST /api/teacher/exams` • `GET|PUT|DELETE /api/teacher/exams/{id}` • `POST /api/teacher/exams/{id}/questions` • `PUT|DELETE /api/teacher/questions/{id}` • `GET /api/teacher/exams/{id}/results` • `GET|POST /api/teacher/live-sessions` • `PUT|DELETE /api/teacher/live-sessions/{id}`

### الطالب
`GET /api/student/dashboard` • `GET /api/student/assignments` • `POST /api/student/assignments/{id}/submit` • `GET /api/student/exams` • `POST /api/student/exams/{id}/start` • `GET /api/student/attempts/{id}` • `POST /api/student/attempts/{id}/answer` • `POST /api/student/attempts/{id}/submit` • `GET /api/student/attempts/{id}/result` • `GET /api/student/grades` • `GET /api/student/live-sessions`

كل الردود بالشكل: `{ "success": true, "message": "...", "data": ... }` والأخطاء `{ "success": false, "message": "...", "errors": {...} }`.

---

## هيكل المشروع

```
edu-platform/
├── backend/                     # Laravel 12 (API فقط)
│   ├── app/
│   │   ├── Enums/Role.php
│   │   ├── Http/Controllers/Api/{Auth,Admin,Teacher,Student,Shared}
│   │   ├── Http/Middleware/EnsureRole.php
│   │   └── Models/{User,Subject,Assignment,Submission,Exam,ExamQuestion,ExamAttempt,ExamAnswer,LiveSession,Announcement}.php
│   ├── database/migrations/      # الجداول
│   ├── database/seeders/         # البيانات التجريبية
│   ├── lang/ar/validation.php    # رسائل التحقق بالعربي
│   ├── routes/api.php
│   └── tests/Feature/PlatformTest.php
└── frontend/                    # Next.js 16 + TypeScript (App Router)
    └── src/
        ├── app/(dash)/admin|teacher|student/…   # صفحات اللوحات
        ├── app/login/
        ├── components/{Shell,ui}.tsx
        └── lib/{api,auth,types,format}.ts
```

---

## النشر مجاناً (اختياري)

- **الفرونت:** Vercel (مجاني) — اربط مستودع GitHub، وحدد `NEXT_PUBLIC_API_URL` برابط الباك اند.
- **الباك اند:** Railway أو Render (خطة مجانية محدودة) أو أي استضافة PHP مشتركة فيها MySQL. شغّل `php artisan migrate --seed` مرة واحدة.
- **التخزين:** الملفات المرفوعة بتتخزن في `storage/app/public` — على استضافة مجانية بمساحة مؤقتة ارفعها على S3 لاحقاً (`FILESYSTEM_DISK=s3`).

---

## أفكار للتطوير القادم

- إشعارات (بريد/واتساب) عند نزول واجب أو امتحان جديد.
- تقارير أداء للطالب على مستوى الترم.
- رفع فيديوهات الحصص المسجلة بدل الروابط الخارجية.
- تصدير كشف الدرجات Excel/PDF.
- ربط الحضور والغياب بالحصص المباشرة.
