<div align="center">
  <img src="assets/banner.webp?v=1.4.0" alt="Antigravity Account Monitor — رصد هوشمند سهمیه اکانت‌ها" width="100%" />
  <br />
  <h1>Antigravity Account Monitor (نسخه فارسی)</h1>
  <p><strong>رصد زنده سهمیه ۵ ساعته و هفتگی، تایمر آفلاین ریست و مدیریت تمیز اکانت‌ها از داخل Antigravity</strong></p>
  <p>
    <a href="README.md">English</a> · <strong>فارسی</strong>
  </p>
  <p>
    <a href="https://github.com/omid-io/antigravity-account-monitor"><img src="https://img.shields.io/github/last-commit/omid-io/antigravity-account-monitor?style=flat-square&label=آخرین%20کامیت" alt="Last commit" /></a>
    <a href="https://github.com/omid-io/antigravity-account-monitor/blob/master/LICENSE"><img src="https://img.shields.io/github/license/omid-io/antigravity-account-monitor?style=flat-square" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/سیستم%20عامل-ویندوز-0078D6?style=flat-square&logo=windows11&logoColor=white" alt="Windows" />
    <img src="https://img.shields.io/badge/Node.js-22.4%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 22.4 or newer" />
  </p>
  <p>
    <a href="#ویژگی‌ها">ویژگی‌ها</a> ·
    <a href="#نصب-سریع">نصب سریع</a> ·
    <a href="#نحوه-استفاده">نحوه استفاده</a> ·
    <a href="#دستورات-cli">دستورات CLI</a> ·
    <a href="#امنیت-و-حفظ-داده‌ها">امنیت و داده‌ها</a>
  </p>
</div>

---

## ⚡ این ابزار چه کاری انجام می‌دهد؟

**Antigravity Account Monitor** یک مانیتور سهمیه و دستیار اکانت اختصاصی ویندوز برای Google Antigravity Desktop (`2.38+ / 2.40+`) است.

در حالت پیش‌فرض (**Monitor Mode**)، **هیچ توکن OAuth خوانده، ذخیره یا جابه‌جا نمی‌شود**. این ابزار سهمیه ۵ ساعته و هفتگی اکانت فعال را از سرویس محلی خودِ Antigravity می‌گیرد، زمان ریست بقیه اکانت‌ها را **۱۰۰٪ آفلاین** محاسبه می‌کند و با دکمه‌های **`+ Add`** و **`⇄ Switch`** فقط `AuthLogout` رسمی را اجرا کرده و صفحه ورود گوگل را در کروم باز می‌کند.

برای کاربرانی که سوییچ ۱-کلیکی داخل برنامه را ترجیح می‌دهند، یک تاگل اختیاری **`Instant Swap`** (پیش‌فرض خاموش) در فوتر قرار دارد که پس از نمایش توضیح، امکان سوییچ سریع محلی (با رمزنگاری DPAPI) را فعال می‌کند.

<div align="center">
  <img src="assets/preview.webp?v=1.4.0" alt="پیش‌نمایش Antigravity Account Monitor" width="85%" style="max-width: 720px;" />
  <p><em>پنل گلس‌مورفیک با تلمتری زنده اکانت فعال، تایمر آفلاین اکانت‌های دیگر، دکمه‌های رسمی Add/Switch و تاگل اختیاری Instant Swap.</em></p>
</div>

یک سرویس سایدکار سبک Node.js از طریق پروتکل رسمی Chrome DevTools Protocol (CDP) به رندرر آنتی‌گرویتی متصل می‌شود. این سرویس والت سشن‌ها را هماهنگ می‌کند، سهمیه‌ها را مستقیماً از طریق Language Server داخلی خودِ برنامه استعلام می‌نماید و در صورت اتمام سهمیه، امکان جابه‌جایی خودکار به اکانت‌های رزرو را فراهم می‌کند.

> [!IMPORTANT]
> این نسخه برای **ویندوز ۱۰ و ۱۱** توسعه یافته است و کرنشال‌ها را مستقیماً از طریق **Windows Credential Manager** و مسیرهای رسمی `%APPDATA%` مدیریت می‌کند.

---

## ✨ ویژگی‌ها

| قابلیت | مزیت برای شما |
| :--- | :--- |
| **پنل درون‌برنامه‌ای (In-App)** | نمایش وضعیت اکانت‌ها روبه‌روی آیکون Settings بدون ترک محیط Antigravity. |
| **حالت پیش‌فرض بدون دست‌کاری توکن** | در حالت Monitor فقط ایمیل، پلن و زمان ریست ذخیره می‌شوند — بدون ذخیره یا جابه‌جایی توکن. |
| **دکمه‌های رسمی `+ Add` / `⇄ Switch`** | اجرای `AuthLogout` رسمی و کلیک خودکار روی Continue with Google برای ورود عادی در کروم. |
| **تاگل اختیاری `Instant Swap`** | پیش‌فرض خاموش؛ در صورت فعال‌سازی توسط کاربر، اسنپ‌شات رمزنگاری‌شده DPAPI ذخیره و دکمه‌های Switch کارت‌ها فعال می‌شوند (`gemini:antigravity-unified` در `v2.40+`). |
| **محاسبه ۱۰۰٪ آفلاین اکانت‌های Standby** | هیچ درخواست پس‌زمینه‌ای برای اکانت‌های غیرفعال ارسال نمی‌شود و پس از پایان تایمر ریست، خودکار `100%` می‌شوند. |
| **۱۰۰٪ بدون پراکسی** | هیچ ترافیکی از سرور واسط عبور نمی‌کند؛ آمار فقط برای اکانت فعال از سرویس محلی خود برنامه خوانده می‌شود. |

---

## 🚀 نصب سریع

### روش ۱: اجرای یک‌خطی با npx (پیشنهادی — بدون نیاز به کلون)

نصب و اتصال مستقیم به آنتی‌گرویتی (از طریق نام پکیج ثبت‌شده در npm: `antigravity-account-switcher`) تنها با یک دستور:
```powershell
npx antigravity-account-switcher install
```

جهت به‌روزرسانی به آخرین نسخه منتشرشده:
```powershell
npx antigravity-account-switcher update
```

بررسی وضعیت اتصال سایدکار و سلامت اکانت‌ها:
```powershell
npx antigravity-account-switcher status
```

### روش ۲: نصب از سورس‌کد گیت‌هاب

```powershell
git clone https://github.com/omid-io/antigravity-account-monitor.git
cd antigravity-account-monitor
npm run install-plugin
```

این دستور افزونه را در مسیر زیر لینک و مستقر می‌کند:
```text
%USERPROFILE%\.gemini\config\plugins\antigravity-account-switcher
```

جهت حذف کامل افزونه:
```powershell
npm run uninstall-plugin
```

---

## 💡 نحوه استفاده

1. نرم‌افزار Antigravity را باز کنید؛ دکمه دایره‌ای **Account Monitor** را پایین سایدبار روبه‌روی آیکون **Settings** می‌بینید.
2. با کلیک روی آن، سهمیه زنده اکانت فعلی و تایمر آفلاین بقیه اکانت‌ها نمایش داده می‌شود.
3. با زدن **`+ Add`** یا **`⇄ Switch`** در فوتر، لاگ‌اوت رسمی انجام شده و صفحه ورود گوگل در کروم باز می‌شود. حتی اگر از تنظیمات خود Antigravity دستی لاگ‌اوت و لاگین کنید، اکانت جدید خودکار ثبت و به‌روز می‌شود.
4. *(اختیاری)* اگر تاگل **`Instant Swap`** در فوتر را روشن کنید، دکمه‌های `Switch` جلوی کارت اکانت‌ها ظاهر می‌شوند تا با ۱ کلیک و بدون باز کردن کروم سوییچ کنید.

---

## 💻 دستورات CLI

دستورات را می‌توانید با `npx antigravity-account-switcher <دستور>` اجرا کنید:

| دستور | شرح عملکرد |
| :--- | :--- |
| `npx antigravity-account-switcher list` | لیست تمام پروفایل‌های ذخیره شده و وضعیت سهمیه‌ها |
| `npx antigravity-account-switcher switch <email>` | سوئیچ به اکانت مورد نظر بر اساس ایمیل یا شناسه |
| `npx antigravity-account-switcher snapshot "Work"` | ذخیره اسنپ‌شات سشن فعلی با برچسب دلخواه |
| `npx antigravity-account-switcher status` | وضعیت اتصال سایدکار، نسخه نصب‌شده و تعداد اکانت‌ها |
| `npx antigravity-account-switcher logs 100` | نمایش ۱۰۰ خط آخر لاگ‌های سایدکار |
| `npx antigravity-account-switcher check-update` | بررسی انتشار نسخه جدیدتر در npm و گیت‌هاب |
| `npx antigravity-account-switcher start` | اجرای دستی سرویس سایدکار |
| `npx antigravity-account-switcher uninstall` | حذف نصب افزونه از آنتی‌گرویتی |

---

## 🛡️ معماری سیستم

```mermaid
flowchart TD
    A[رندرر دسکتاپ Antigravity] <-->|پروتکل Chrome DevTools| B[سایدکار Node.js]
    B <-->|API محلی :51444| C[پنل اکانت تزریق‌شده]
    B --> D[مدیر والت سشن‌ها]
    D --> E[Windows Credential Manager]
    D --> F[فایل‌های محلی پروفایل]
    B --> G[استعلام‌گر سهمیه]
    G <-->|RPC محلی Language Server| A
    B --> H[موتور سوئیچ هوشمند]
    A -->|سیگنال‌های ارور ۴۲۹| H
```

---

## 🔒 امنیت و حفظ داده‌ها

> [!WARNING]
> اسنپ‌شات‌های سشن ذخیره‌شده به شکل داده‌های محلی در سیستم شما نگهداری می‌شوند. این فایل‌ها حاوی اعتبار دسترسی شما هستند؛ از اشتراک‌گذاری یا آپلود پوشه والت خودداری کنید.

| داده | مسیر نگهداری در سیستم شما |
| :--- | :--- |
| ایندکس پروفایل‌ها و تنظیمات | `~/.gemini/antigravity-switcher/vault/profiles.json` و `settings.json` |
| اسنپ‌شات سشن‌ها *(فقط وقتی Instant Swap روشن باشد)* | `~/.gemini/antigravity-switcher/vault/sessions/` |
| سشن فعال ویندوز *(فقط در Instant Swap)* | Windows Credential Manager — `LegacyGeneric:target=gemini:antigravity-unified` (`v2.40+`) / `gemini:antigravity` |
| متادیتای ایمیل فعال | `%APPDATA%\Antigravity\app_storage.json` |

---

## 📄 لایسنس

این پروژه تحت لایسنس [MIT License](LICENSE) منتشر شده و کاملاً متن‌باز است.

---

<div align="center">
  <sub>طراحی‌شده برای توسعه‌دهندگانی که می‌خواهند اکانت عوض کنند — نه تمرکزشان را.</sub>
</div>
