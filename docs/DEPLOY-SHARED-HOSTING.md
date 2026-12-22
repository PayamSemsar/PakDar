# استقرار روی هاست اشتراکی Node.js

هاست باید Node.js ۲۰+ و امکان اجرای یک پروسه دائمی بدهد (cPanel → Setup Node.js App یا مشابه). اگر فقط PHP اجازه دارد، این برنامه روی آن هاست اجرا نمی‌شود.

## ۱. آماده‌سازی روی کامپیوتر خودتان

```bash
npm ci
npm run build:desktop     # next build + کپی فایل‌های لازم standalone
```

پوشه `.next/standalone` و پوشه `.next/static` و `public` (اگر هست) لازم‌اند.

یا روی خود سرور:

```bash
npm ci
npm run build
```

## ۲. آپلود

ساختار پیشنهادی روی هاست:

```
~/pakdar/
  app/                 ← محتوای .next/standalone
  app/.next/static/    ← از .next/static کپی شود
  data/                ← پوشه داده، قابل نوشتن
  .env
```

## ۳. متغیرهای محیطی

در پنل هاست یا فایل `.env`:

```
NODE_ENV=production
PORT=3000
HOSTNAME=0.0.0.0
PAKDAR_DATA_DIR=/home/USER/pakdar/data
NEXT_PUBLIC_SITE_URL=https://clinic.example.com
# DATABASE_URL="mysql://user:pass@localhost:3306/pakdar"   # اختیاری
# INSURANCE_ENCRYPTION_KEY=...                              # اختیاری
```

`PAKDAR_DATA_DIR` باید بیرون از پوشه‌ای باشد که با هر استقرار پاک می‌شود.

## ۴. اجرا

با startup file پنل:

```
Application root: /home/USER/pakdar/app
Application startup file: server.js
```

یا با systemd:

```ini
[Unit]
Description=Pakdar Clinic
After=network.target

[Service]
Type=simple
WorkingDirectory=/home/USER/pakdar/app
EnvironmentFile=/home/USER/pakdar/.env
ExecStart=/usr/bin/node server.js
Restart=always
User=USER

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now pakdar
```

## ۵. پراکسی معکوس

هاست اشتراکی معمولاً Apache یا LiteSpeed دارد. نمونه Apache:

```apache
ProxyPreserveHost On
ProxyPass / http://127.0.0.1:3000/
ProxyPassReverse / http://127.0.0.1:3000/
RequestHeader set X-Forwarded-Proto "https"
```

هدر `X-Forwarded-Proto` را بفرستید تا کوکی نشست `secure` شود و `Origin` درست تشخیص داده شود.

## ۶. مجوز فایل‌ها

```bash
chmod 700 ~/pakdar/data
chmod 600 ~/pakdar/data/insurance.key ~/pakdar/data/secret.txt 2>/dev/null
```

## ۷. چک‌لیست بعد از استقرار

1. `https://دامنه/` باز شود و صفحه ورود بیاید.
2. ورود با `admin` انجام شود و کلمه عبور عوض شود.
3. یک بیمار آزمایشی ثبت و بعد حذف شود.
4. `https://دامنه/api/db` بدون ورود `401` بدهد.
5. در تنظیمات، مسیر داده و پشتیبان درست باشد.
6. اگر MySQL وصل است: `npm run db:migrate` و بعد یک استعلام بیمه و بررسی جدول لاگ.

## نکته‌ها

- سرور را با `next start` اجرا نکنید اگر `output: "standalone"` ساخته شده؛ `node server.js` از پوشه standalone درست است.
- برای آپدیت: نسخه جدید را بسازید، `data/` را دست نزنید، فایل‌های برنامه را جایگزین کنید و سرویس را ری‌استارت کنید.
- قبل از هر آپدیت پشتیبان بگیرید.
- اگر هاست خوابیدن پروسه را اجازه می‌دهد (`Passenger`)، برنامه با آن هم اجرا می‌شود ولی فایل داده باید یک نمونه داشته باشد؛ دو نمونه همزمان مجاز نیست.
