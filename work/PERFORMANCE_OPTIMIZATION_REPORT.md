# WoodzyHome V2 — گزارش بهینه‌سازی عملکرد، Phase 1

۲۹ نوامبر ۲۰۲۶ · مخزن `ilia131/Woodzy4AzarVersion2`

## 1. وضعیت اولیه و commit پایه

وضعیت Git پیش از کار، `main...origin/main` و درخت تمیز در `1c1fa50d5f6297c1e8d1e04c5187e336cc0aab09` بود. شاخهٔ `performance/phase-1-optimization` در checkout و remote پیدا نشد و از همان commit ساخته شد. تغییرات در working tree همین شاخه‌اند. کامیت یا push انجام نشده است. گزارش ممیزی `work/PERFORMANCE_AUDIT_REPORT.md` پیش از ویرایش کامل خوانده شد. آزمایش‌ها با buildهای محلی Next.js و Django واقعی روی SQLite مستقل و دادهٔ آزمایشی انجام شدند. Production و داده‌های آن در این مرحله تغییر نکردند.

## 2. فایل‌های تغییرکرده

مسیرهای این جدول نسبت به `frontend/` هستند. اعداد، خط‌های checkout مرحلهٔ ۱ هستند.

| تغییر | فایل و خط |
|---|---|
| Home، metadata و فیدها | `src/app/page.tsx:12–123`، `next.config.ts:3–6` |
| fallback رندر | انتقال `src/app/loading.tsx` به `src/shared/ui/store-loading.tsx:1–3` و fallback خط ۱ در `src/app/{about,account,categories,checkout,favorites,products,search}/loading.tsx` |
| نشست و درخواست‌های visibility | `src/state/provider.tsx:14–30`، `src/features/auth/state.ts:9–72`، `src/features/auth/customer-auth.tsx:11–41,86–93` |
| نتیجهٔ نشست و چرخش | `src/app/session-actions.ts:13–37`، `src/lib/session.ts:18–28` |
| خواندن کاتالوگ، دسته و علاقه‌مندی | `src/lib/catalog.ts:14–52,137–176,212–215`، `src/components/catalog-view.tsx:10–12`، `src/features/favorites/lookup.ts:3–25`، `src/features/products/cards.tsx:7–23` |
| جزئیات محصول | `src/app/products/[slug]/page.tsx:13–75` |
| داشبورد | `src/app/api/dashboard/route.ts:6–42`، `src/features/dashboard/{contracts.ts:13–23,api.ts:4–31,dashboard.tsx:21–66}` |
| تصویر، چیدمان و prefetch | `src/shared/ui/storefront.tsx:12–36`، `src/features/products/gallery.tsx:7–13`، `src/features/categories/directory.tsx:17–20`، `src/components/storefront.tsx:23–57`، `src/app/globals.css:63–66,108–121,189–190` |
| تست‌ها | `tests/performance.test.mjs:1–91`، `tests/storefront.test.mjs:293–321,373–415` |

## 3. علت هر تغییر

- **آبشار Home و محدودهٔ خطا.** در پایه، یک Promise.all تمام JSX صفحه را عقب می‌انداخت. مرزهای مستقل هزینه و خطای شاخه‌ها را در همان بخش نگه می‌دارند. `src/app/page.tsx:39–92,104–121`.
- **فوتر هنگام عوض شدن fallback.** trace نشان داد fallback ریشه در دسکتاپ فوتر را در y≈392 و داخل viewport قرار می‌داد. پس از reveal، فوتر به پایین صفحه رفت و یک shift تقریباً 0.4896 ثبت شد. Home از fallback route-wide خارج شده است. در مسیرهای داده‌محور، fallback محلی با فضای یک viewport حفظ شده است. `src/shared/ui/store-loading.tsx:1–3`، `src/app/globals.css:189–190`.
- **دوباره‌کاری نشست و ترافیک idle.** Next 16.4.6 پاسخ Action دارای cookie mutation را revalidated می‌کند و RSC تازه را در همان پاسخ می‌فرستد. TTL محدودکنندهٔ visibility و حذف reload صریح پس از mutation اضافه شد. Prefetch درباره‌ما و لینک‌های کم‌استفادهٔ مرتبط به‌صورت انتخابی غیرفعال شد. `src/features/auth/state.ts:46–69`، `src/components/storefront.tsx:31–41`.
- **دادهٔ اختیاری پایین‌دست.** پیشنهادها و نظرات محصول از مشخصات اصلی جدا شده‌اند. داشبورد overview را پیش از previewها می‌تواند نمایش دهد. `src/app/products/[slug]/page.tsx:17–39,63–75`، `src/features/dashboard/dashboard.tsx:21–47`.

## 4. معماری قبل و بعد

`قبل` · Home → پارامترهای URL → همهٔ فیدها و SEO → JSX → hydration → Action بررسی نشست → در صورت rotation، GET جداگانهٔ RSC.

`بعد` · Home → Hero و بخش‌های ثابت → مرزهای مستقل Suspense برای دسته، فیدها، JSON-LD و بازخورد خبرنامه. metadata و JSON-LD دادهٔ مشترک request-scoped دارند. در Browser، Mount یک Action نشست دارد. visibility همان Action را با TTL و قفل اجرا می‌کند. در چرخش، پاسخ همان Action کوکی و RSC را به‌روز می‌کند. `src/app/page.tsx:12–19,97–123`، `src/state/provider.tsx:14–30`، `src/features/auth/state.ts:40–69`.

Next در `dist/server/lib/streaming-metadata.js` الگوی `htmlLimitedBots` را برای تعیین streaming به کار می‌برد. حذف `/.*/` در `next.config.ts:3–6` regex پیش‌فرض Next را فعال کرد. Chromium، Googlebot و Twitterbot HTML نهایی عنوان، canonical، Open Graph و JSON-LD داشتند. Twitterbot metadata را در head خام گرفت. Chromium در DOM نهایی canonical و Open Graph را در head داشت. `tests/performance.test.mjs:24–48`.

## 5. Authentication

- Mount و visibility دو effect مستقل‌اند. mount روی store اولیه یک‌بار راه‌اندازی می‌شود. visibility برای حساب شناخته‌شده حداکثر یک بررسی در ۶۰ ثانیه و بعد از خطای موقت حداکثر یک retry خودکار در ۱۰ ثانیه آغاز می‌کند. `isLoading` درخواست هم‌زمان همان تب و Web Locks، در مرورگرهای پشتیبان، رقابت بین تب‌ها را مهار می‌کند. `src/state/provider.tsx:14–30`، `src/features/auth/state.ts:40–69`.
- بدون کوکی، بررسی مهمان به Django نمی‌رسد. access معتبر یک GET پروفایل دارد. 401 یا access غایب refresh را طی می‌کند. 400/401 refresh مردود و 403 رد دسترسی به پایان نشست محلی می‌انجامند. 5xx، timeout و پاسخ نامعتبر refresh به وضعیت موقت می‌روند و user و cache شناخته‌شده را پاک نمی‌کنند. هنگام شکست بررسی اولیه، route خصوصی محتوا را تا تأیید نشست نشان نمی‌دهد. `src/app/session-actions.ts:13–37`، `src/lib/session.ts:18–28`، `src/features/auth/state.ts:24–29,58–68`، `src/features/auth/customer-auth.tsx:11–29`.
- در مرورگر با Django، دو تب هم‌زمان یک rotation و یک پاسخ RSC دارای `x-action-revalidated` ایجاد کردند. GET غیرپیش‌واکشی اضافه بعد از rotation مشاهده نشد. Logout پاک‌شدن کوکی و بازگشت به Home را تأیید کرد. دکمهٔ تمدید فقط برای تأیید موفق بدون تغییر کوکی refresh می‌کند تا محتوای سروری قدیمی در مسیرهای حساب و سبد اصلاح شود. `tests/performance.test.mjs:50–91`، `src/features/auth/customer-auth.tsx:32–40,86–93`.
- HttpOnly، Secure و SameSite=Lax در build تولیدی با بررسی ویژگی کوکی تأیید شدند. rotation و blacklist پیاده‌سازی Django حفظ شده‌اند. Refreshهای mutation سبد در `src/features/cart/guest-cart.tsx:40–49,99–109` خارج از این اصلاح باقی ماندند و مسیر سبد/انتقال با دادهٔ آزمایشی اجرا شد.

## 6. Home و Hero

Hero هم‌زمان با shell، مستقل از فیدها، به پاسخ اضافه می‌شود. فیدهای اصلی عنوان و حالت خالی قبلی دارند. فیدهای اختیاری در پاسخ خالی حذف می‌شوند و در خطا در همان بخش پیام وضعیت می‌گیرند. بخش‌های دارای داده ترتیب قبلی دارند. metadata و JSON-LD با کلید یکسان در هر render dedupe می‌شوند. خطای SEO روی Home محتوای صفحه را حذف نمی‌کند و رفتار محافظه‌کارانهٔ noindex موجود از `asMetadata` اعمال می‌شود. `src/app/page.tsx:12–123`، `src/lib/seo.tsx:5–15`.

## 7. Cache و API

- `publicData` فقط URL بدون header شخصی می‌گیرد و TTL ۳۰ثانیه را نگه می‌دارد. `personalData` همراه Bearer یا در fallback مهمان به‌صورت no-store اجرا می‌شود. fallback به خواندن مهمان فقط در پاسخ 401 و برای مسیرهایی که از قبل امکان ادامهٔ عمومی داشتند استفاده می‌شود. product detail و related با قرارداد قبلی uncached هستند. `src/lib/catalog.ts:14–52,119–125,167–175`.
- در Home، IDها در یک Map مختص همان render نگه‌داری می‌شوند. یک پنجرهٔ ۱۶ms نتایج آماده را batch می‌کند. IDهای مشترک در فید کندتر دوباره درخواست نمی‌شوند و فیدهای آماده مجبور به انتظار برای فید کندتر نیستند. شکست lookup، کارت را نمایش می‌دهد و کنترل علاقه‌مندی را موقتاً پنهان می‌کند تا وضعیت اشتباه ارائه نشود. `src/features/favorites/lookup.ts:3–25`، `src/app/page.tsx:53–68`، `src/features/products/cards.tsx:7–23`.
- Category Details برای dropdown پنهان کل دسته‌ها را نمی‌خواند. Product Details پیشنهادها را در مرزهای مستقل می‌خواند. `src/components/catalog-view.tsx:12,38`، `src/app/products/[slug]/page.tsx:17–39,66–75`.
- Dashboard قرارداد JSON قبلی روی URL بدون query را حفظ می‌کند و برای UI، overview و preview را جدا درخواست می‌دهد. هر پاسخ private/no-store است. preview یک GET پروفایل اضافه برای تطبیق هویت واقعی پاسخ با cache کلیدخوردهٔ RTK دارد. پاسخ مهمان برای هر دو بخش 401 بود. دو درخواست موازی و دو subscription جدا اجازه می‌دهند overview زودتر نمایش داده شود. `src/app/api/dashboard/route.ts:6–42`، `src/features/dashboard/api.ts:4–31`.

## 8. تصاویر و CLS

- JPEGهای محلی موجود، بدون تغییر فایل اصلی، از Next Image با dimensions واقعی و `sizes` متناسب استفاده می‌کنند. Home Hero همچنان preload دارد. کارت‌ها و thumbnailهای گالری lazy هستند و تصویر اصلی گالری اولویت بالا دارد. media ناشناختهٔ Django با URL قبلی و lazy loading نمایش داده می‌شود و optimizer برای میزبان‌های نامشخص باز نشده است. `src/shared/ui/storefront.tsx:12–36`، `src/features/products/gallery.tsx:7–13`، `src/app/page.tsx:33,112–118`.
- gridهای منتظر داده ابعاد متناسب با ستون و نسبت تصویر رزرو می‌کنند. نماد اعتماد فوتر با فضای ثابت ۱۰۰×۱۰۰، lazy و async است. Vazirmatn و زبان/جهت سند حفظ شدند. `src/app/globals.css:63–66,108–121,189–190`، `src/components/storefront.tsx:49–56`، `src/app/layout.tsx:3,15`.

## 9. Build، TypeScript و lint

`npm run build` روی Next.js 16.4.6 موفق بود. TypeScript داخلی build و `npm run typecheck` مستقل موفق شدند. `npm run lint` و `git diff --check` موفق شدند. Home در خروجی build مسیر dynamic باقی ماند. فایل‌های تولیدی در checkout به‌عنوان تغییر کد وارد نشده‌اند.

## 10. تست‌های اجراشده

پیش از ویرایش auth و سبد، تست‌های چرخش/خروج، refresh نامعتبر، cart مهمان و checkout/payment در `frontend/tests/storefront.test.mjs:122–148,274–290,323–370` شناسایی شدند. تست‌های نشست و SEO مستقل به `frontend/tests/performance.test.mjs` اضافه شدند و هر دو روی build نهایی پاس شدند.

| سناریو | نتیجه |
|---|---|
| مهمان Home | یک POST BFF و صفر درخواست Django نشست |
| access معتبر و بازگشت سریع تب | بدون rotation و بدون POST اضافی در TTL |
| access غایب با refresh معتبر، دو تب | rotation واقعی Django دقیقاً یک بار، کوکی HttpOnly و پاسخ RSC به‌روز |
| refresh نامعتبر | Django رد کرد، کوکی‌ها پاک شدند و مسیر محافظت‌شده به Login رفت |
| 403 پروفایل | 403 تزریق‌شده در proxy محلی به پایان نشست محلی انجامید. POST چرخش توکن در trace دیده نشد |
| 503 و timeout شش‌ثانیه‌ای | تزریق در proxy محلی بین Next و Django. user، مسیر و کوکی حفظ شدند. بازیابی پس از رفع خطا تأیید شد |
| خروج | بازگشت به Home و پاک شدن دو کوکی از مرورگر |
| سبد و پرداخت | سبد مهمان پس از reload، ادامه خرید پس از ورود، انتقال به سبد حساب، ثبت سفارش و درگاه تست داخلی Django تأیید شدند |
| داشبورد | overview پیش از preview با تأخیر ۳ ثانیه‌ای notifications، و 401 هر دو بخش برای مهمان |
| مسیرها و RTL | Home مهمان و حساب، Products، Product Details، Categories، Category Details، Search، Favorites، Cart، Login، Register و Account در Chromium. مسیرهای کلیدی در عرض ۳۹۰px نیز بررسی شدند |
| ثبت‌نام و علاقه‌مندی | ثبت موفق حساب مشتری و اضافه/حذف علاقه‌مندی با Django واقعی روی fixture محلی |
| جزئیات محصول و فیلتر | با 503 پیشنهادها، عنوان محصول و بخش اصلی باقی ماندند. فیلتر دسته بدون بارگذاری دوبارهٔ سند کار کرد |
| SEO | HTML مرورگر، Googlebot و Twitterbot، DOM نهایی Chromium و خروجی robots و sitemap بررسی شدند. دستهٔ فیلترشده noindex داشت |

## 11. Benchmark قبل و بعد

دادهٔ عمومی ممیزی، مرجع مستقل است. TTFB برابر 502–1244ms، FCP برابر 1004–2064ms، LCP برابر 1040–2428ms، JS حدود 179KB و تصویر حدود 264–560KB بودند. مشاهدهٔ 0.4929 در آن گزارش از جمع سادهٔ shift در پنجرهٔ کوتاه آمده بود. آزمایش محلی از روش window نشست CLS با بازهٔ حداکثر ۵ ثانیه و فاصلهٔ حداکثر ۱ ثانیه استفاده کرد.

قبل/بعد در Chromium دسکتاپ 1366×768، روی build تولیدی، localhost، Django و دادهٔ یکسان و سه context تازه برای هر سمت انجام شد. نماد اعتماد خارجی برای همسان‌سازی شرایط مسدود شد. وضعیت Data Cache و بار ماشین میزبان در هر برداشت ثابت نبودند. زمان Hero اولین frame قابل مشاهدهٔ heading پس از ورود DOM است، و اندازه‌ها bytes بدنهٔ response هستند.

| معیار | پایه | Phase 1 |
|---|---:|---:|
| TTFB، میانه (دامنه) | 69 ms (69–86) | 62 ms (60–135) |
| زمان مشاهدهٔ Hero، میانه (دامنه) | 815 ms (616–919) | 413 ms (333–570) |
| FCP، میانه (دامنه) | 464 ms (408–568) | 468 ms (424–684) |
| LCP، میانه (دامنه) | 848 ms (724–1040) | 468 ms (452–684) |
| CLS استاندارد در پنجرهٔ ثبت | 0.49041 | 0.00328 |
| JS منتقل‌شده | 178,765 B | 178,901 B |
| CSS منتقل‌شده | 5,970 B | 6,021 B |
| فونت منتقل‌شده | 80,832 B | 80,832 B |
| تصویر در viewport اولیه | 91,783 B | 91,783 B |
| document / RSC / session action در Home مهمان | 1 / 16 / 1 | 1 / 14 / 1 |
| همهٔ درخواست‌های Django در پنجرهٔ هر navigation، شامل prefetch | 13 / 1 / 1 | 11 / 1 / 1 |
| GET علاقه‌مندی Home واردشده، با prefetch غیرفعال در هر دو طرف | 5 | 1 |
| شش JPEG محلی ثانویه پس از scroll به فصول، داستان و گالری | 687,990 B | 86,140 B |

FCP بهبود قابل مشاهده‌ای در این نمونه‌ها نداشت. هزینهٔ JS و CSS کمی افزایش یافت. کاهش انتقال تصویر مربوط به scroll و تصاویر ثانویه است. بخش بالای viewport اولیه در این برداشت اندازهٔ یکسان داشت.

با تأخیر کنترل‌شدهٔ ۲٫۵ ثانیه‌ای پاسخ دسته‌ها، اولین HTML دارای Hero در پایه ۲٬۵۷۰ms و در نسخهٔ نهایی ۲۱ms ثبت شد. پایان پاسخ به‌ترتیب ۲٬۵۸۳ms و ۲٬۵۵۳ms بود. با 503 همان مسیر، پایه Hero نداشت و نسخهٔ نهایی Hero و پیام خطای همان بخش را فرستاد. این اندازه‌گیری به زمان ورود HTML به کلاینت مربوط است. زمان paint از سه برداشت Chromium در جدول آمده است. مسیر تغییر `frontend/src/app/page.tsx:22–49,104–119` است.

| مسیر نسخهٔ بهینه، برداشت جداگانه | Django GET/POST در پنجرهٔ پایش | سند / RSC / Action |
|---|---:|---:|
| Products | 2 | 1 / 14 / 1 |
| Product Details | 4 | 1 / 16 / 1 |
| Categories | 0 | 1 / 14 / 1 |
| Category Details | 2 | 1 / 14 / 1 |
| Search | 4 | 1 / 15 / 1 |
| Favorites، مهمان و redirect به Login | 1 | 1 / 21 / 1 |
| Cart مهمان | 0 | 1 / 17 / 1 |
| Login | 4 | 1 / 19 / 1 |
| Register | 0 | 1 / 18 / 1 |
| Account، مهمان و redirect به Login | 0 | 1 / 21 / 1 |

این برداشت‌ها شامل پردازش prefetch در پنجرهٔ مشاهده‌اند. صفر به معنی مشاهده‌نشدن درخواست upstream در همان نمونه است و می‌تواند ناشی از Data Cache یا short circuit باشد. در برداشت Home واردشده با cache گرم، درخواست‌های اصلی Django یک suggested categories، یک favorite status، و یک auth/me بودند. نمونهٔ Dashboard واردشده با تأخیر notifications ده GET Django داشت. request log بدون مقدار Cookie و Authorization ثبت شد.

## 12. تست‌های اجرا نشده

- PostgreSQL، Redis، Nginx و موقعیت شبکهٔ واقعی Production به‌کار گرفته نشدند. Web Locks روی Chromium آزمایش شد. سناریوی access غایب از طریق حذف کوکی access در context آزمایشی، معادل انقضای کوکی در مرورگر، اجرا شد. رفتار مرورگرهای بدون Web Locks و فشار اتصال در محیط چند instance اندازه‌گیری نشد.
- پرداخت واقعی و provider خارجی، بار هم‌زمان Production، و دادهٔ میدانی Core Web Vitals در محدودهٔ آزمایش نبودند. walkthrough از درگاه داخلی تست Django استفاده کرد.
- کل مجموعهٔ تست‌های عملیاتی admin و حساب staff اجرا نشد. تست‌های مستقیم storefront و سناریوهای جدول بخش ۱۰ با یک حساب مشتری و دادهٔ محلی اجرا شدند.

## 13. ریسک‌های باقی‌مانده

- اگر کاربر پیش از تکمیل شبکه تا shelf خالی اسکرول کند، جایگزینی skeleton آن shelf با حالت خالی می‌تواند ارتفاع بخش پایین صفحه را تغییر دهد. CLS اندازه‌گیری‌شده مربوط به پنجرهٔ بارگذاری اولیه است. `frontend/src/app/page.tsx:39–43,88–90,114–116`.
- thumbnailهای فایل‌های خارجی هنوز حجم فایل مبدأ را دارند. کاهش حجم آن‌ها نیاز به variant واقعی از media pipeline دارد. `frontend/src/shared/ui/storefront.tsx:23–36`، `frontend/src/features/products/gallery.tsx:7–13`.
- limiter نشست یک TTL محلی بر مبنای آخرین تلاش تأییدشده دارد. هماهنگی refresh بین تب‌ها به Web Locks موجود وابسته است. latency شبکه یا cookie mutation در deploy با Nginx buffering ممکن است متفاوت باشد. `frontend/src/features/auth/state.ts:40–69`.
- دادهٔ حساب با چنین خطاهای موقتی در همان تب باقی می‌ماند و endpointهای Django همچنان مجوز هر درخواست را اعمال می‌کنند. داشبورد تفکیک‌شده در ازای حذف انتظار overview یک GET اضافهٔ identity دارد. `frontend/src/features/auth/state.ts:24–29,68`، `frontend/src/app/api/dashboard/route.ts:30–38`.

## 14. پیشنهاد Phase 2

1. stream را از مرورگر تا Nginx و Django با request ID روی staging مقایسه کنید. p75 موبایل، موقعیت ایران و cache سرد/گرم جدا گزارش شود.
2. query و payload فیدهای Product و SEO را با دادهٔ نماینده trace کنید. variant کوچک برای رسانه‌های catalog و gallery را با allowlist و invalidation مشخص اضافه کنید.
3. هزینهٔ previewهای داشبورد و نیاز به GET هویت را در staging بسنجید و در صورت مزیت اندازه‌گیری‌شده سراغ جریان واحد progressive بروید. سناریوهای چند تب، مرورگرهای دیگر و خطاهای میان‌مرحله‌ای سبد را در CI روی PostgreSQL/Redis اجرا کنید.
