# API

همه مسیرها زیر `/api` هستند، JSON می‌گیرند و JSON برمی‌گردانند. خطاها به شکل `{ "error": "پیام فارسی" }` با کد وضعیت مناسب برمی‌گردند.

## قواعد مشترک

- **نشست:** کوکی `pakdar_session`. بدون آن پاسخ `401`.
- **CSRF:** هر درخواست `POST`، `PUT`، `PATCH` یا `DELETE` باید از همین سایت باشد (`Origin` هم‌منشأ). در غیر این صورت `403`.
- **نقش:** بررسی روی سرور. نقش ناکافی `403`.
- **اندازه بدنه:** حداکثر ۲ مگابایت.
- **فیلدها:** فقط فیلدهای شناخته‌شده هر بخش پذیرفته می‌شوند.

## احراز هویت

### `POST /api/auth/login`

بدنه: `{ "username": "...", "password": "..." }`

- `200` → `{ user: { id, username, name, role, active } }` و کوکی نشست.
- `400` ورودی ناقص، `401` نام کاربری یا کلمه عبور اشتباه، `429` تلاش زیاد (۱۰ بار در ۵ دقیقه برای هر IP).

### `POST /api/auth/logout`

- `200` → `{ ok: true }` و پاک شدن کوکی.

### `GET /api/auth/me`

- `200` → `{ user }` یا `{ user: null }`.

## داده درمانگاه

### `GET /api/db`

- `200` → `{ version: number, db: DB }`
- `401` بدون نشست.

### `PUT /api/db`

بدنه:

```json
{
  "version": 42,
  "ops": [
    { "kind": "add", "key": "patients", "item": { "id": "p_1", "...": "..." } },
    { "kind": "patch", "key": "patients", "id": "p_1", "changes": { "phone": "0912..." } },
    { "kind": "remove", "key": "visits", "id": "vs_1" },
    { "kind": "settings", "changes": { "clinicName": "..." } },
    { "kind": "replace", "db": { "...": "..." } }
  ]
}
```

- `200` → `{ ok: true, version, db }`
- `400` داده نامعتبر (شکل، فیلد ناشناخته، مقدار خطرناک)، `401`، `403` نقش، `409` نسخه کهنه (پاسخ شامل `db` و `version` تازه است)، `429` بیش از ۱۲۰ دسته در دقیقه.

`replace` فقط برای مدیر است و فقط وقتی `version` برابر نسخه سرور باشد اعمال می‌شود.

## کاربران (فقط مدیر)

| متد | مسیر | توضیح |
| --- | --- | --- |
| `GET` | `/api/users` | فهرست کاربران بدون هش. |
| `POST` | `/api/users` | `{ username, name, role, password }`. نام کاربری ۳ تا ۳۲ نویسه لاتین. |
| `PATCH` | `/api/users` | `{ id, name?, role?, password?, active? }`. |
| `DELETE` | `/api/users?id=...` | کاربر جاری قابل حذف نیست. |

## دفتر فعالیت (فقط مدیر)

### `GET /api/audit`

- `200` → `{ entries: [{ at, username, name, role, text }] }` — حداکثر ۲۰۰ سطر آخر.

## شبکه (فقط مدیر)

### `GET /api/network`

- `200` → `{ addresses: string[], port: number }`

## بیمه (فقط مدیر)

### `GET /api/insurance/config`

- `200` → `{ demo: boolean, providers: { tamin: { endpoint, hasKey }, salamat: { endpoint, hasKey } } }`
- کلید هیچ‌وقت برگردانده نمی‌شود؛ فقط `hasKey`.

### `POST /api/insurance/config`

بدنه: `{ demo?: boolean, provider: "tamin" | "salamat", endpoint?: string, key?: string }`

- `200` → تنظیمات به‌روز.
- `400` بیمه‌گر نامعتبر، آدرس غیر http(s)، کلید کوتاه‌تر از ۸ نویسه.
- مقدار خالی `key` کلید قبلی را نگه می‌دارد.

### `POST /api/insurance/inquiry`

بدنه: `{ insurer: "tamin" | "salamat", nationalId: "۱۰ رقم", birthDate?: "YYYY-MM-DD", patientCode?: string }`

- `200` →

```json
{
  "ok": true,
  "insurer": "tamin",
  "source": "demo",
  "eligible": true,
  "message": "پوشش ... فعال است.",
  "patientName": "…",
  "memberId": "…",
  "validUntil": "2027-12-19",
  "share": 70,
  "checkedAt": "2026-12-19T10:00:00.000Z"
}
```

- `400` کد ملی نامعتبر (طول یا رقم کنترل)، تاریخ نامعتبر.
- `429` بیش از ۱۰ استعلام در دقیقه برای هر کاربر یا ۳۰ برای هر IP.
- `502` خطای سرویس بیرونی. متن خطای داخلی به مرورگر نمی‌رود و فقط در لاگ می‌ماند.

### `POST /api/insurance/test-connection`

بدنه: `{ provider?: "tamin" | "salamat" }`

- `200` → `{ ok: boolean, message: string }`
- `429` بیش از ۶ تست در دقیقه.

## سئو

| مسیر | خروجی |
| --- | --- |
| `/robots.txt` | قواعد خزیدن؛ مسیرهای داخلی بسته‌اند. |
| `/sitemap.xml` | صفحه اصلی. |

## نمونه با curl

```bash
# ورود و ذخیره کوکی
curl -s -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"admin123"}'

# خواندن داده
curl -s -b cookies.txt http://localhost:3000/api/db

# استعلام نمایشی بیمه (کد ملی با رقم کنترل درست)
curl -s -b cookies.txt -X POST http://localhost:3000/api/insurance/inquiry \
  -H 'Content-Type: application/json' \
  -d '{"insurer":"tamin","nationalId":"1234567891"}'
```
