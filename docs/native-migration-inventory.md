# تقرير ترحيل «مصروفي» إلى React Native CLI

**المستودع:** [mkassis37/masroofi](https://github.com/mkassis37/masroofi)

**فرع العمل:** [migration/no-expo-native-transition-20261208](https://github.com/mkassis37/masroofi/tree/migration/no-expo-native-transition-20261208)

**تاريخ التقرير:** 10 ديسمبر 2026

**ملاحظة:** الأقسام السابقة توثق مراحل الترحيل السابقة. يضيف الملحقان نتائج إعادة التحقق في 14 و15 ديسمبر على فرع الترحيل المشتق؛ لم أعدّل `main` أو أدمج PR خلال عملي.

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

## إعادة التحقق من رأس التكامل — 14 ديسمبر 2026

تقدم رأس [integration/masroofi-one-branch](https://github.com/mkassis37/masroofi/tree/integration/masroofi-one-branch) إلى `f26dd2eaf0ec48e1841b7df94a6cbb99f0db017b` بعد دمج تاريخ `main` في فرع التكامل. اجتاز تشغيل [Actions 49110570951](https://github.com/mkassis37/masroofi/actions/runs/49110570951) الفحوص والبناء والمحاذاة الساكنة، لكنه لم يشغّل محاكي 16 KB. أُنشئ فرع منفصل [migration/verify-current-16kb-20261214](https://github.com/mkassis37/masroofi/tree/migration/verify-current-16kb-20261214) لاختبار هذا الرأس ديناميكياً، دون تعديل `main` أو دمج PR.

عند التحقق النهائي في GitHub في 14 ديسمبر، لم يعد فرع التكامل ضمن الفروع المنشورة (404). ترتبط نتائج هذا الملحق عندئذٍ بالرأس `f26dd2e` فقط؛ ويعرض ملحق 15 ديسمبر إعادة التحقق على أحدث رأس منشور.

- أضاف [commit `f0c88be`](https://github.com/mkassis37/masroofi/commit/f0c88bed7e9e79f3c222f72e29925fcfbb6b47d1) x86_64 إلى APK الهاتف الوحيد وأطلق APK نفسه على محاكي Android 15 ذي صفحات 16 KB.
- فشلت المحاولة الأولى من [Actions 49217614991](https://github.com/mkassis37/masroofi/actions/runs/49217614991) قبل تثبيت التطبيق بسبب `Broken pipe` من خدمة `package` في المحاكي. نجحت المحاولة الثانية دون تعديل الشيفرة.
- اجتازت المحاولة الثانية تثبيت lockfile والفحوص وMetro وبناء APK والتحقق من توقيعه ومحاذاته واختبار المحاكي. أبلغ الجهاز `PAGE_SIZE=16384`، وثُبّت التطبيق وأُطلق، وبقيت عمليته حية 10 ثوانٍ.
- يحتوي [Artifact المحاولة الثانية الناجحة](https://github.com/mkassis37/masroofi/actions/runs/49217614991/artifacts/16720861317) على APK هاتف واحد وتقريري المحاذاة والتشغيل؛ معرّفه `16720861317` وتنتهي صلاحيته في 28 ديسمبر 2026. بقي Artifact المحاولة الأولى [16720211300](https://github.com/mkassis37/masroofi/actions/runs/49217614991/artifacts/16720211300) منفصلاً للتشخيص؛ يحتوي هو أيضاً APK واحداً.
- APK `dist-apk/masroofi.apk` حجمه 128,132,146 بايت ومعرّف حزمته `com.app.myfinancetracker.previewf0c88be`. بصمة SHA-256: `1e943fffb83972f176a1bb825e9d7fb5520525dbcf39b3dbb81085bc4a8e3949`.
- اجتازت محاذاة ZIP جميع المكتبات الأصلية ذات 64-bit في `arm64-v8a` و`x86_64` بمحاذاة ELF مقدارها `0x4000` أو أكثر.

لم يشمل هذا التشغيل بناء Release أو اختبار جهاز فعلي. ما زال تشفير نسخ السحابة وOTA وتوقيع إصدار للنشر ومراجعة OAuth والروابط العميقة غير مكتمل.

## إعادة التحقق بعد دمج فرع التكامل — 15 ديسمبر 2026

دُمج رأس التكامل `f26dd2eaf0ec48e1841b7df94a6cbb99f0db017b` في `main` عبر [PR #7](https://github.com/mkassis37/masroofi/pull/7) في 14 ديسمبر، عند commit الدمج `b6fbd43`. حُذف فرع التكامل بعد ذلك. لم أُجر أي تغيير على `main`؛ أُعيد التحقق من أحدث رأس منشور `421710cffd2e8d3400a1937e2f8f2ec93d6b320b` على GitHub Actions، وتقتصر التغييرات اللاحقة لـ`f26dd2e` على Workflow Android وREADME وسكربت smoke test.

- نجح [Actions 49320640272](https://github.com/mkassis37/masroofi/actions/runs/49320640272) على `421710c`: تثبيت lockfile، فحص التبعيات، React Native CLI، TypeScript، الاختبارات، ESLint، Metro، بناء APK شامل، فحوص التوقيع والمحاذاة، واختبار المحاكي.
- أبلغ محاكي Android 15 `PAGE_SIZE=16384`، وثبّت APK وأطلقه، وبقي التطبيق حياً 10 ثوانٍ. اجتازت مكتبات 64-bit ومحاذاة ZIP فحص 16 KB.
- يحتوي [Artifact `16773938920`](https://github.com/mkassis37/masroofi/actions/runs/49320640272/artifacts/16773938920) على APK واحد وتقريري المحاذاة والتشغيل، وتنتهي صلاحيته في 28 ديسمبر 2026.
- APK `dist-apk/masroofi.apk` حجمه 128,132,142 بايت، ومعرّف الحزمة `com.app.myfinancetracker.preview421710c`. بصمة SHA-256: `42d1b5931e416dda9a39886e7c6746423d8f3a98f884cdb2cb73f53ede5fea3c`.

لم يشمل هذا التحقق بناء Release أو اختبار جهاز فعلي أو اختبار تدفقات SAF والمصادقة وHaptics وSplashScreen.

## References

[1]: https://hot-updater.dev/docs/get-started/app-setup "Hot Updater connect your app"
[2]: https://hot-updater.dev/docs/get-started/basic-usage "Hot Updater manual setup"
[3]: https://developer.android.com/guide/practices/page-sizes "Support 16 KB page sizes"
[4]: https://source.android.com/docs/core/architecture/16kb-page-size/16kb "16 KB page size"
[5]: https://developer.android.com/ndk/guides/cpp-support "Android NDK C++ library support"
