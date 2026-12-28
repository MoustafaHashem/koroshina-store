# 🧶 Koroshina Store — متجر كروشينا (By Dina Omar)

منصة تجارة إلكترونية لبيع منتجات الكروشيه الهاندميد + صفحة حجز **Koroshina Classes** + لوحة تحكم للأدمن (`/admin`).

---

## 🛠️ التقنيات المستخدمة (Tech Stack)

* **Frontend & Framework:** Next.js (App Router) + TypeScript + Tailwind CSS
* **Icons & Font:** `lucide-react` + خط `Cairo` (RTL عربي)
* **Database (المرحلة 2):** Neon PostgreSQL + Prisma
* **Auth (المرحلة 2):** Auth.js / Google OAuth
* **Media & Receipts (المرحلة 2):** Cloudinary
* **Order Notifications (المرحلة 2):** Telegram Bot API
* **Hosting (عند الإطلاق):** Vercel

---

## 🎨 الهوية البصرية (Brand Palette)

| الاستخدام | اللون | الكود |
| :--- | :--- | :--- |
| الخلفية الأساسية | Warm Cream | `#FAF7F2` |
| اللون الأساسي | Royal Purple | `#5B2C6F` |
| البانرات الغامقة / Hover | Deep Plum | `#3B1D4A` |
| اللون الثانوي (الخصومات/النجوم) | Warm Gold | `#C9A24D` |
| الكروت | Pure White | `#FFFFFF` |

---

## 📁 هيكلة الملفات والصور (Assets & References)

```text
koroshina-store/
├── .env.local                     # المفاتيح السرية (لا يُرفع على GitHub)
├── docs/
│   ├── Koroshina_data.xlsx        # شيت بيانات المنتجات / الكتالوج المرجعي
│   └── references/
│       ├── models/                # kareem, laila, nour, zein (.jpeg) — للمرجع فقط
│       └── ui/                    # مراجع تصميم الـ UI (ref-1.jpeg إلى ref-5.jpeg)
└── public/
    └── images/
        ├── brand/                 # logo.png, icon.png
        ├── categories/            # women, men, kids, decor, occasions (.jpeg)
        ├── classes/               # course-cover.jpeg
        └── hero/                  # hero-1.jpeg إلى hero-4.jpeg
```

---

## 🔐 شرح الإعدادات والخدمات الخارجية (`.env.local`)

كل المفاتيح التالية محفوظة محلياً في `.env.local`، ولما نرفع المشروع على **Vercel** هنضيفها بنفس الأسماء في **Settings → Environment Variables**.

> **تنبيه أمان:** تأكد دائماً أن ملف `.env.local` موجود داخل `.gitignore` حتى لا يتم رفعه على GitHub.

```env
# 1. Neon PostgreSQL
DATABASE_URL="..."
DIRECT_URL="..."

# 2. Google OAuth (Auth.js)
AUTH_GOOGLE_ID="..."
AUTH_GOOGLE_SECRET="..."
AUTH_SECRET="..."

# 3. Cloudinary (صور المنتجات وإيصالات التحويل)
CLOUDINARY_CLOUD_NAME="..."
CLOUDINARY_API_KEY="..."
CLOUDINARY_API_SECRET="..."

# 4. Telegram Bot (إشعارات الطلبات وحجوزات الكورس)
TELEGRAM_BOT_TOKEN="..."
TELEGRAM_CHAT_ID="..."
```

---

### 1. قاعدة البيانات — Neon PostgreSQL

* **المكان:** [neon.tech](https://neon.tech) → مشروع `koroshina-store` → Region: `Europe (Frankfurt)`.
* **جبنا المفاتيح منين:** من زرار **Connect** فوق في الداشبورد:
  * `DATABASE_URL`: والـ **Connection pooling** شغال (ON) — بيستخدمه الموقع في الاستعلامات العادية.
  * `DIRECT_URL`: والـ **Connection pooling** مقفول (OFF) — بيستخدمه Prisma في الـ Migrations.
* **لو حبينا نعدّل أو نغيّر الباسورد قدام:** من داخل Neon → **Roles / Reset Password**، وبعدها نحدّث الرابطين في `.env.local` و Vercel.

---

### 2. تسجيل دخول العملاء — Google OAuth

* **المكان:** [console.cloud.google.com](https://console.cloud.google.com) → مشروع `koroshina-store` → **Google Auth Platform / APIs & Services → Clients (`Koroshina Web`)**.
* **جبنا المفاتيح منين:** بعد إنشاء الـ Web Client بيظهر `Client ID` (`AUTH_GOOGLE_ID`) و `Client Secret` (`AUTH_GOOGLE_SECRET`).
* **إعدادات الـ Localhost الحالية:**
  * Authorized JavaScript origins: `http://localhost:3000`
  * Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google`
* **⚠️ مهم جداً لما نجيب الدومين (مثلاً `https://koroshina.me`):**
  1. ندخل على نفس الـ Client (`Koroshina Web`) في Google Cloud Console.
  2. نضيف تحت **Authorized JavaScript origins**:
     * `https://koroshina.me`
     * `https://www.koroshina.me`
  3. نضيف تحت **Authorized redirect URIs**:
     * `https://koroshina.me/api/auth/callback/google`
     * `https://www.koroshina.me/api/auth/callback/google`
  4. لو الـ OAuth Consent Screen لسه على وضع **Testing**، نحولها إلى **Publish App** عشان أي عميلة تقدر تسجّل دخول مش بس الإيميلات المضافة في التست.

---

### 3. رفع الصور والإيصالات — Cloudinary

* **المكان:** [cloudinary.com](https://cloudinary.com) → **Settings (علامة الترس) → API Keys**.
* **جبنا المفاتيح منين:**
  * `CLOUDINARY_CLOUD_NAME`: اسم الـ Cloud الموجود فوق جمب عنوان API Keys.
  * `CLOUDINARY_API_KEY`: من عمود API Key لصف `Root`.
  * `CLOUDINARY_API_SECRET`: من عمود API Secret (بعد الضغط على علامة العين لكشفه).
* **لو حبينا نعدّل قدام:** نقدر نعمل **Generate New API Key** من نفس الصفحة ونلغي القديم، ونحدّث القيم في `.env.local` و Vercel.

---

### 4. إشعارات الطلبات — Telegram Bot

* **البوت:** `@koroshina_orders_bot` (تم إنشاؤه عبر `@BotFather`).
* **جبنا المفاتيح منين:**
  * `TELEGRAM_BOT_TOKEN`: التوكن اللي بعته `@BotFather` بعد أمر `/newbot`.
  * `TELEGRAM_CHAT_ID`: رقم الـ ID اللي بعته `@userinfobot`.
* **لو حبينا نعدّل قدام:**
  * **تغيير الشخص اللي بتوصله الإشعارات (أو إرسالها لجروب):** نضيف البوت للجروب (أو الشخص التاني يفتح البوت ويضغط `Start`)، نجيب الـ `CHAT_ID` الجديد ونغيّره بس في `TELEGRAM_CHAT_ID`.
  * **تغيير صورة أو اسم البوت:** من `@BotFather` → `/mybots` → اختار `@koroshina_orders_bot` → **Edit Bot**.
  * **لو التوكن اتسرب:** من `@BotFather` → `/mybots` → **API Token** → **Revoke current token** وهيديك توكن جديد تحدّثه في `.env.local` و Vercel.

---

## 🚀 خطة التنفيذ (Roadmap)

* \[x\] تجهيز الهوية البصرية، صور الأقسام، صور الـ Hero، و5 مراجع UI.
* \[x\] تجهيز حسابات ومفاتيح `.env.local` (Neon, Google OAuth, Cloudinary, Telegram).
* \[ \] **المرحلة 1:** بناء كامل الواجهات + لوحة الأدمن `/admin` باستخدام Mock Data و `localStorage`.
* \[ \] **المرحلة 2:** ربط قاعدة البيانات (Neon + Prisma)، تسجيل الدخول (Google OAuth)، رفع الصور (Cloudinary)، وإشعارات تليجرام.
* \[ \] **المرحلة 3:** الرفع على Vercel + ربط الدومين الرسمي + تحديث روابط Google OAuth.

---

## 💻 تشغيل المشروع محلياً (Local Development)

```bash
npm install
npm run dev
```

* **المتجر:** `http://localhost:3000`
* **لوحة الأدمن:** `http://localhost:3000/admin`