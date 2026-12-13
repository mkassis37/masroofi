# تقرير ترحيل «مصروفي» إلى React Native CLI

**المستودع:** [mkassis37/masroofi](https://github.com/mkassis37/masroofi)

**فرع العمل:** [migration/no-expo-native-transition-20261208](https://github.com/mkassis37/masroofi/tree/migration/no-expo-native-transition-20261208)

**تاريخ التقرير:** 10 ديسمبر 2026

**ملاحظة:** الأقسام السابقة توثق مراحل الترحيل السابقة. يوثق الملحق أدناه التحقق على رأس التكامل `73e3a692` في فرع مشتق عند commit `8df7837`؛ لم يتغير `main` ولم يُدمج PR.

## ما أُزيل من Expo

أُزيلت الاعتماديات المباشرة التالية من manifest والـlockfile: `expo`, `expo-asset`, `expo-audio`, `expo-build-properties`, `expo-constants`, `expo-document-picker`, `expo-font`, `expo-haptics`, `expo-image`, `expo-keep-awake`, `expo-linking`, `expo-local-authentication`, `expo-notifications`, `expo-print`, `expo-router`, `expo-secure-store`, `expo-sharing`, `expo-splash-screen`, `expo-status-bar`, `expo-symbols`, `expo-system-ui`, `expo-updates`, `expo-video`, `expo-web-browser`, `@expo/vector-icons`, `@expo/ngrok`, و`eslint-config-expo`. لم يجد فاحص المشروع أي حزمة Expo معلنة أو مثبتة أو import تشغيلي ضمن نطاق فحصه. يحتوي تعريف peer الاختياري في metadata الخاصة بـ`drizzle-orm` على `expo-sqlite`؛ هذه ليست dependency مطلوبة ولا package snapshot، لذا بقيت metadata upstream.

حُذفت ملفات إعداد ونشر Expo: `app.config.ts`, `eas.json`, `template.json`, `.github/workflows/android-release.yml`, `.github/workflows/ota-update.yml`, `scripts/reset-project.js`, `components/ota-update-controller.tsx`, `components/ota-update-panel.tsx`, و`components/ui/icon-symbol.ios.tsx`. وحُذفت مسارات Router القديمة `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/dev/theme-lab.tsx`, `app/oauth/callback.tsx`, و`app/settings.tsx`. أزيلت أيضاً Workflows `generate-gradle-wrapper.yml`, `native-navigation-check.yml`, و`pull-request-checks.yml`، والوثائق القديمة `README-AR.md`, `README-AUTO-RELEASE-AR.md`, و`docs/github-eas-secrets-guide.md`.

أُعيد توليد `pnpm-lock.yaml` وأضيف `pnpm-workspace.yaml`. ثُبّت pnpm على `9.12.0`، وأضيفت overrides متوافقة لـ`glob` و`image-size` حتى لا يتعطل Babel resolver أو Metro. نجح `pnpm install --frozen-lockfile` باستخدام ملف القفل المرفوع.

## البدائل الأصلية المنفذة

- انتقل التطبيق إلى React Native CLI `0.81.5` وMetro وReact Navigation. يستخدم Android Gradle Wrapper `8.14.8` مع بصمة SHA-256 وNDK `27.1.12297006` المتوافق مع مكتبات React Native الأصلية المسبقة البناء [5]. تستهدف شيفرة Android Java/Kotlin 17؛ ويثبت CI Java 17 وNode 22 وpnpm `9.12.0`. فُعّلت New Architecture لأنها مطلوبة لحزم Reanimated 4 وWorklets.
- استُبدل `expo-local-authentication` بـAndroidX BiometricPrompt. يُخزن رمز الجلسة مشفراً بـAES-GCM ومفتاح Android Keystore، ويظل التطبيق مقفلاً إذا تعذرت قراءة إعداد القفل.
- استُبدل اختيار الملفات بـStorage Access Framework. النسخ اليدوية الحالية ونسخ الأمان تحفظ كـJSON مقروء غير مشفر. يدعم الاستيراد ملفات JSON القديمة، ويدعم فك تشفير ملفات `.shtb` القديمة بكلمة مرورها الأصلية. تنشئ الاستعادة نسخة أمان قبل الاستبدال وتتحقق من الحركات والحسابات والعملات والإقفالات السنوية والتفضيلات.
- أضيف مسار لاستعادة JSON قديم غير مشفر، ومسار لاستعادة `.shtb` المشفر القديم. ملفات JSON ونسخ الأمان الحالية غير مشفرة؛ لا تُرفع إلى خدمة خارجية أو تُشارك دون حماية.
- استُبدل تصدير PDF بـAndroid `PdfDocument` والحفظ عبر SAF، واستُبدل Haptics بـ`Vibrator` و`VibrationEffect`. أضيف AndroidX SplashScreen مع إبقائها ظاهرة حتى جاهزية React Native، وأضيفت أيقونات SVG محلية وروابط Manifest لمخطط OAuth `manusmyfinancetracker`.
- بقي QR أداة سطر أوامر عبر مكتبة `qrcode` وسكربت `pnpm qr`، وليس ماسح QR بالكاميرا. لا توجد شاشات كاميرا أو منتقي صور أو إشعارات محلية مستخدمة في الواجهات المفحوصة. الخطوط تعتمد على النظام، والأيقونات SVG ليست مطابقة تماماً لأيقونات Material السابقة.

## الوظائف غير المكتملة والمخاطر

كان EAS Update ينفذ فحص OTA وتنزيل JavaScript وإعادة تشغيل اختيارية. حُذف هذا المسار ولم يُضف بديل غير تابع لـExpo. فاحص GitHub المتبقي يعرض إصدارات APK المنشورة ويفتح رابط التنزيل؛ لا ينزل JavaScript ولا يطبق تحديثاً أثناء تشغيل التطبيق. ما زال `autoOtaChecks` محفوظاً في التفضيلات دون مستهلك، لذلك شرط الحفاظ على وظيفة OTA غير مكتمل.

يمكن استخدام Hot Updater مع React Native bare، لكنه يحتاج إلى عنوان خادم ومفتاح عميل وتغييرات تحميل bundle الأصلية، كما يتطلب اختيار مزود استضافة ونشره. لم تُضبط هذه الخدمة أو أسرارها. توضح وثائق المزود متطلبات الإعداد [1] [2].

لا ينشئ CI حالياً GitHub Release عند tag ولا يوقع APK للتوزيع العام. يرفع APK Debug وRelease كـArtifacts مؤقتة. ملف Release الناتج `app-release-unsigned.apk` غير موقّع. تتطلب روابط OAuth قيم `MASROOFI_*` الصحيحة، كما تحتاج مراجعة callback وحماية deep link وOAuth state قبل الإطلاق.

نسخ الحساب السحابية تُرسل JSON غير مشفر من جهة التطبيق، مع موافقة ظاهرة قبل الرفع. نجح اختبار إطلاق قصير على محاكي x86_64 Android 15 ذي صفحات 16 KB؛ ولم تُختبر مسارات SAF أو المصادقة أو Haptics أو SplashScreen على جهاز Android فعلي.

## الفحوص ونتيجة توافق 16 KB

اجتازت الفحوص المحلية: تثبيت pnpm المجمد، `pnpm check`، الاختبارات، `pnpm lint`، Metro Android bundle، فاحصا Bash، `pnpm exec prettier --check .github/workflows/native-android-ci.yml`، و`git diff --check`. أنتج Metro 19 ملف أصل، ووجد إعداد React Native CLI سبع اعتماديات autolink. أظهرت الاختبارات 26 نجاحاً واختباراً واحداً متخطياً من `tests/auth.logout.test.ts`.

اجتاز تشغيل [GitHub Actions رقم 48484123169](https://github.com/mkassis37/masroofi/actions/runs/48484123169) تثبيت الحزم من lockfile وTypeScript والاختبارات وESLint وMetro، وبناء APK الهاتف المستقل وDebug وRelease ونسخة x86_64. اجتاز فحوص محاذاة ZIP وELF، ثم ثبت التطبيق وشغّله على محاكي Android 15 ذي صفحات 16 KB.

اجتاز APK الإنتاجي ذي `arm64-v8a` و`armeabi-v7a` فحص محاذاة ZIP، واجتازت مكتباته `arm64-v8a` مقاطع `LOAD` الـ52 بمحاذاة `0x4000`. اجتاز APK المحاكي `x86_64` فحص ZIP ومحاذاة مقاطع `LOAD` الـ52، من دون إخفاقات. استُبعدت مكتبات `armeabi-v7a` ذات 32-bit من فحص ELF الخاص بصفحات 16 KB وفق نطاق التحقق الرسمي [3] [4]. أبلغ المحاكي `PAGE_SIZE=16384`، وثُبّت التطبيق وأُطلق وبقيت عمليته حية 10 ثوانٍ.

## الفرع وcommits وArtifacts

رُفعت التغييرات إلى فرع الترحيل دون تعديل `main` أو إنشاء/دمج Pull Request. أُضيفت إصلاحات التحقق النهائية التالية:

- [3e37f81 — توحيد NDK 27.1 مع مكتبات React Native](https://github.com/mkassis37/masroofi/commit/3e37f81)
- [46a4f51 — تفعيل New Architecture المطلوبة لحزم Worklets](https://github.com/mkassis37/masroofi/commit/46a4f51)
- [448e1c5 — استعادة بناء Release وفحوص محاكي 16 KB في CI](https://github.com/mkassis37/masroofi/commit/448e1c5)
- [c8ddb61 — حصر فحص crash على عملية التطبيق في المحاكي](https://github.com/mkassis37/masroofi/commit/c8ddb61)

رأس الشيفرة الذي اجتاز Actions هو `c8ddb616a71c524141678e0abcecc1d6fd34579b`. يحتوي [Artifact APK والتقارير](https://github.com/mkassis37/masroofi/actions/runs/48484123169/artifacts/16373695621) على APK الهاتف وDebug وRelease غير الموقع وAPK x86_64 للتجربة، وتقارير محاذاة 16 KB وسجلات البناء والاختبارات وMetro. اسم Artifact هو `masroofi-phone-debug-55` وتنتهي صلاحيته في 24 ديسمبر 2026.

- APK الهاتف المستقل: `masroofi-phone-debug.apk`، SHA-256: `135f73e7dd18ac2da4b5aafea8f25b5b66cf4330ee4f42fd287ec642f8b7a2d9`.
- APK Release غير الموقع `arm64-v8a/armeabi-v7a`: SHA-256 `97d7bc4b5ebac0fc397a4bfcb8cb7902e0901f1bc4a7de1f1166036dfcde1d52`.
- APK محاكي Release `x86_64`: SHA-256 `1dc3b9d588aecaad82dcf0955b6d3add157c7b3abadd7afa51589539a0db6e5d`.
- APK Debug القياسي: SHA-256 `bc8a649e88ae5851a39f7545bea0c2ba740705ca369fb54b4e02d1385ec5f5be`.
- الفرع: [migration/no-expo-native-transition-20261208](https://github.com/mkassis37/masroofi/tree/migration/no-expo-native-transition-20261208).
- Workflow: [Masroofi Native Android CI](https://github.com/mkassis37/masroofi/actions/workflows/native-android-ci.yml).

## التحقق الحالي على الفرع المشتق — 13 ديسمبر 2026

كان رأس `origin/integration/masroofi-one-branch` عند `73e3a69275f1a094a3724626376cb343cac72291`. أُنشئ منه فرع [migration/verify-current-16kb-20261213](https://github.com/mkassis37/masroofi/tree/migration/verify-current-16kb-20261213) للتحقق دون دفع إلى `main` أو دمج PR. أضاف التغيير x86_64 إلى APK الهاتف الوحيد، ثم اختبر ملف APK نفسه على محاكي 16 KB.

- [5b1eab3 — إضافة اختبار APK المسلم على محاكي 16 KB](https://github.com/mkassis37/masroofi/commit/5b1eab3af6c92227196aa5481481f2687bdc7fdb)؛ و[8df7837 — استخدام shell متوافق في اختبار المحاكي](https://github.com/mkassis37/masroofi/commit/8df783781d0d545988e786d336c61380a59b1b33).
- فشل التشغيل الأول [49070069489](https://github.com/mkassis37/masroofi/actions/runs/49070069489) قبل إطلاق التطبيق لأن action تنفذ أوامرها عبر POSIX `sh`؛ صُححت صياغة Bash في commit `8df7837`.
- نجح [GitHub Actions رقم 49071237337](https://github.com/mkassis37/masroofi/actions/runs/49071237337) على commit `8df7837`. اجتاز تثبيت `pnpm` المجمد وفحص الاعتماديات وReact Native CLI وTypeScript والاختبارات وESLint وMetro، وبناء APK والتحقق من توقيعه ومحاذاته، ثم اختبار المحاكي ورفع Artifact.
- يحتوي [Artifact `masroofi-single-apk`](https://github.com/mkassis37/masroofi/actions/runs/49071237337/artifacts/16658563261) على APK واحد وتقارير المحاذاة والتشغيل. معرّفه `16658563261` وتنتهي صلاحيته في 27 ديسمبر 2026.
- APK الهاتف `dist-apk/masroofi.apk` حجمه 128,108,819 بايت ومعرّف حزمته `com.app.myfinancetracker.preview8df7837`. بصمة SHA-256 هي `8470b49a66296d2899c663635f34c1a1121e01d001419e85039eaba753331a4a`.
- تقرير المحاذاة يؤكد محاذاة ZIP وفحص مقاطع ELF لمكتبات 64-bit في `arm64-v8a` و`x86_64` عند `0x4000` أو أكثر. أبلغ محاكي Android 15 `PAGE_SIZE=16384`، وثبّت APK نفسه وأطلقه، وظلت عملية التطبيق حية 10 ثوانٍ.

لم يتضمن هذا التشغيل بناء Release جديدًا أو اختبار جهاز فعلي. لا تزال بنود تشفير نسخ السحابة، واختيار وتنفيذ OTA، وتوقيع إصدار للنشر، ومراجعة OAuth والروابط العميقة مفتوحة كما هي في قائمة TODO.

## References

[1]: https://hot-updater.dev/docs/get-started/app-setup "Hot Updater connect your app"
[2]: https://hot-updater.dev/docs/get-started/basic-usage "Hot Updater manual setup"
[3]: https://developer.android.com/guide/practices/page-sizes "Support 16 KB page sizes"
[4]: https://source.android.com/docs/core/architecture/16kb-page-size/16kb "16 KB page size"
[5]: https://developer.android.com/ndk/guides/cpp-support "Android NDK C++ library support"
