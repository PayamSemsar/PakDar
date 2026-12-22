# دیتابیس و داده

## دو بخش داده

1. **داده درمانگاه** در فایل JSON روی همان سروری که برنامه اجرا می‌شود (`PAKDAR_DATA_DIR`). این بخش دیتابیس جدا لازم ندارد و SQL Server استفاده نمی‌شود.
2. **لاگ استعلام بیمه** به‌صورت اختیاری در MySQL/MariaDB با Prisma.

## ذخیره JSON

### `db.json`

```json
{
  "version": 42,
  "db": {
    "patients": [],
    "doctors": [],
    "specialties": [],
    "staff": [],
    "drugs": [],
    "services": [],
    "insurances": [],
    "visits": [],
    "appointments": [],
    "invoices": [],
    "stockMoves": [],
    "cities": [],
    "jobs": [],
    "banks": [],
    "contracts": [],
    "settings": {}
  }
}
```

- `version` با هر تغییر یک عدد بالا می‌رود و برای تشخیص تعارض استفاده می‌شود.
- نوشتن اتمیک است (فایل موقت + rename)، پس قطع برق وسط نوشتن فایل نیمه‌کاره نمی‌گذارد.
- `db.previous.json` نسخه قبل از آخرین تغییر است.
- کمبود فیلد در فایل قدیمی با `normalize` از `emptyDB()` پر می‌شود؛ ارتقای نسخه داده را نمی‌شکند.

### انواع رکورد

| مجموعه | کلید | فیلدهای مهم |
| --- | --- | --- |
| `patients` | `id` (`p_…`) | `code`, `firstName`, `lastName`, `nationalId`, `phone`, `birthDate`, `insuranceId` |
| `visits` | `id` (`vs_…`) | `patientId`, `doctorId`, `date`, `diagnosis`, `services[]`, `drugs[]`, `status` |
| `appointments` | `id` (`ap_…`) | `patientId`, `doctorId`, `date`, `time`, `queueNo`, `status` |
| `invoices` | `id` (`iv_…`) | `no`, `patientId`, `items[]`, `paid`, `status` |
| `services`, `drugs`, `insurances`, `doctors` | `id` | نام، قیمت، سهم، موجودی |
| `settings` | — | `clinicName`, `paperWidth`, شمارنده‌ها |

جزئیات کامل در `lib/types.ts` است.

### فیلدهای جست‌وجو

جست‌وجوی بیماران روی نام، نام خانوادگی، تلفن، کد ملی و کد پرونده انجام می‌شود و در حافظه مرورگر است. برای حجم بزرگ، ایندکس معنایی ندارد ولی صفحه‌بندی فهرست (۵۰ ردیف) از کندی جلوگیری می‌کند.

## MySQL / MariaDB (لاگ استعلام بیمه)

### اسکیمای Prisma

`prisma/schema.prisma` → مدل `InsuranceInquiryLog` با جدول `insurance_inquiry_logs`.

فیلدها: `id`, `createdAt`, `userId`, `username`, `role`, `insurer`, `nationalId` (ماسک‌شده), `birthDate`, `ok`, `eligible`, `source`, `message`, `errorCode`, `errorMessage`.

### ایندکس‌ها

| ایندکس | کاربرد |
| --- | --- |
| `createdAt` | فهرست آخرین استعلام‌ها |
| `nationalId` | جست‌وجوی سابقه یک کد ملی |
| `(insurer, createdAt)` | گزارش هر بیمه‌گر در بازه زمانی |
| `(username, createdAt)` | گزارش فعالیت یک کاربر |
| `(ok, createdAt)` | شمارش خطاها |

### migration

```bash
export DATABASE_URL="mysql://user:pass@127.0.0.1:3306/pakdar"
npm run db:migrate        # prisma migrate deploy
```

فایل SQL در `prisma/migrations/20261219000000_init/migration.sql` است و برای MySQL 8 و MariaDB 10.4+ نوشته شده.

اگر جدول را دستی ساختید، این SQL را اجرا کنید:

```sql
CREATE TABLE insurance_inquiry_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  userId VARCHAR(64) NULL,
  username VARCHAR(64) NULL,
  role VARCHAR(32) NULL,
  insurer VARCHAR(32) NOT NULL,
  nationalId VARCHAR(32) NOT NULL,
  birthDate VARCHAR(32) NULL,
  ok BOOLEAN NOT NULL,
  eligible BOOLEAN NULL,
  source VARCHAR(16) NULL,
  message TEXT NULL,
  errorCode VARCHAR(64) NULL,
  errorMessage TEXT NULL,
  INDEX insurance_inquiry_logs_createdAt_idx (createdAt),
  INDEX insurance_inquiry_logs_nationalId_idx (nationalId),
  INDEX insurance_inquiry_logs_insurer_createdAt_idx (insurer, createdAt),
  INDEX insurance_inquiry_logs_username_createdAt_idx (username, createdAt),
  INDEX insurance_inquiry_logs_ok_createdAt_idx (ok, createdAt)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

utf8mb4 برای متن فارسی لازم است.

بدون `DATABASE_URL` برنامه بدون لاگ بیمه کار می‌کند و خطا نمی‌دهد.

## پشتیبان‌گیری

### نسخه فایل (داده اصلی)

```bash
tar -czf pakdar-backup-$(date +%F).tar.gz data/
```

شامل `db.json`، `users.json`، `audit.log`، `secret.txt`، `insurance.json`، `insurance.key` و `backups/`.

### نسخه دیتابیس لاگ

```bash
mysqldump -u user -p --single-transaction pakdar insurance_inquiry_logs > insurance-log.sql
```

### بازگردانی

```bash
# فایل
mv data data.broken && tar -xzf pakdar-backup-2026-12-19.tar.gz

# دیتابیس
mysql -u user -p pakdar < insurance-log.sql
```

قبل از بازگردانی، برنامه را متوقف کنید تا صف نوشتن نیمه‌کاره نماند.

## مهاجرت احتمالی به MySQL کامل

اگر روزی داده درمانگاه هم به MySQL رفت:

- `lib/server/db.ts` تنها نقطه‌ای است که باید عوض شود؛ API و کلاینت تغییر نمی‌کنند.
- عملیات `DataOp` همان می‌ماند و به تراکنش دیتابیس تبدیل می‌شود.
- ابتدا یک اسکریپت یک‌باره `db.json` را به جدول‌ها منتقل کند، سپس `db.json` فقط برای پشتیبان بماند.
