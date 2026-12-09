# تقرير ترحيل «مصروفي» إلى React Native CLI

**المستودع:** [mkassis37/masroofi](https://github.com/mkassis37/masroofi)

**فرع العمل:** [migration/no-expo-native-transition-20261208](https://github.com/mkassis37/masroofi/tree/migration/no-expo-native-transition-20261208)

**تاريخ التقرير:** 9 ديسمبر 2026

**حالة الترحيل:** اجتاز فرع العمل بناء Debug وRelease وفحوص CI الساكنة، بما فيها محاذاة APK وELF لصفحات 16 KB. لا يزال اختبار الجهاز/المحاكي وتوقيع Release وبديل OTA وتشفير النسخ السحابية من التطبيق غير مكتملة.

## ما أُزيل من Expo

أُزيلت الاعتماديات المباشرة التالية من manifest والـlockfile: `expo`, `expo-asset`, `expo-audio`, `expo-build-properties`, `expo-constants`, `expo-document-picker`, `expo-font`, `expo-haptics`, `expo-image`, `expo-keep-awake`, `expo-linking`, `expo-local-authentication`, `expo-notifications`, `expo-print`, `expo-router`, `expo-secure-store`, `expo-sharing`, `expo-splash-screen`, `expo-status-bar`, `expo-symbols`, `expo-system-ui`, `expo-updates`, `expo-video`, `expo-web-browser`, `@expo/vector-icons`, `@expo/ngrok`, و`eslint-config-expo`. لم يجد فاحص المشروع أي حزمة Expo معلنة أو مثبتة أو import تشغيلي ضمن نطاق فحصه. يحتوي تعريف peer الاختياري في metadata الخاصة بـ`drizzle-orm` على `expo-sqlite`؛ هذه ليست dependency مطلوبة ولا package snapshot، لذا بقيت metadata upstream.

حُذفت ملفات إعداد ونشر Expo: `app.config.ts`, `eas.json`, `template.json`, `.github/workflows/android-release.yml`, `.github/workflows/ota-update.yml`, `scripts/reset-project.js`, `components/ota-update-controller.tsx`, `components/ota-update-panel.tsx`, و`components/ui/icon-symbol.ios.tsx`. وحُذفت مسارات Router القديمة `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/dev/theme-lab.tsx`, `app/oauth/callback.tsx`, و`app/settings.tsx`. أزيلت أيضاً Workflows `generate-gradle-wrapper.yml`, `native-navigation-check.yml`, و`pull-request-checks.yml`، والوثائق القديمة `README-AR.md`, `README-AUTO-RELEASE-AR.md`, و`docs/github-eas-secrets-guide.md`.

أُعيد توليد `pnpm-lock.yaml` وأضيف `pnpm-workspace.yaml`. ثُبّت pnpm على `9.12.0`، وأضيفت overrides متوافقة لـ`glob` و`image-size` حتى لا يتعطل Babel resolver أو Metro. نجح `pnpm install --frozen-lockfile` باستخدام ملف القفل المرفوع.

## البدائل الأصلية المنفذة

- انتقل التطبيق إلى React Native CLI `0.81.5` وMetro وReact Navigation. يستخدم Android Gradle Wrapper `8.14.8` مع بصمة SHA-256. تستهدف شيفرة Android Java/Kotlin 17؛ ويثبت CI Java 17 وNode 22 وpnpm `9.12.0`.
- استُبدل `expo-local-authentication` بـAndroidX BiometricPrompt. يُخزن رمز الجلسة مشفراً بـAES-GCM ومفتاح Android Keystore، ويظل التطبيق مقفلاً إذا تعذرت قراءة إعداد القفل.
- استُبدل اختيار الملفات بـStorage Access Framework. تُشفّر النسخ اليدوية الجديدة بـPBKDF2-HMAC-SHA256 وAES-256-GCM. تنشئ الاستعادة نسخة أمان مشفرة قبل الاستبدال وتتحقق من الحركات والحسابات والعملات والإقفالات السنوية والتفضيلات.
- أضيف مسار لاستعادة JSON قديم غير مشفر مع تحذير واضح. كلمة المرور تحمي نسخة الأمان التي ينشئها التطبيق، لكنها لا تشفر الملف القديم بأثر رجعي. توجد اختبارات لمسار النسخة القديمة ولتشفير وفك تشفير AES-GCM.
- استُبدل تصدير PDF بـAndroid `PdfDocument` والحفظ عبر SAF، واستُبدل Haptics بـ`Vibrator` و`VibrationEffect`. أضيف AndroidX SplashScreen مع إبقائها ظاهرة حتى جاهزية React Native، وأضيفت أيقونات SVG محلية وروابط Manifest لمخطط OAuth `manusmyfinancetracker`.
- بقي QR أداة سطر أوامر عبر مكتبة `qrcode` وسكربت `pnpm qr`، وليس ماسح QR بالكاميرا. لا توجد شاشات كاميرا أو منتقي صور أو إشعارات محلية مستخدمة في الواجهات المفحوصة. الخطوط تعتمد على النظام، والأيقونات SVG ليست مطابقة تماماً لأيقونات Material السابقة.

## الوظائف غير المكتملة والمخاطر

كان EAS Update ينفذ فحص OTA وتنزيل JavaScript وإعادة تشغيل اختيارية. حُذف هذا المسار ولم يُضف بديل غير تابع لـExpo. فاحص GitHub المتبقي يعرض إصدارات APK المنشورة ويفتح رابط التنزيل؛ لا ينزل JavaScript ولا يطبق تحديثاً أثناء تشغيل التطبيق. ما زال `autoOtaChecks` محفوظاً في التفضيلات دون مستهلك، لذلك شرط الحفاظ على وظيفة OTA غير مكتمل.

يمكن استخدام Hot Updater مع React Native bare، لكنه يحتاج إلى عنوان خادم ومفتاح عميل وتغييرات تحميل bundle الأصلية، كما يتطلب اختيار مزود استضافة ونشره. لم تُضبط هذه الخدمة أو أسرارها. توضح وثائق المزود متطلبات الإعداد [1] [2].

لا ينشئ CI حالياً GitHub Release عند tag ولا يوقع APK للتوزيع العام. يرفع APK Debug وRelease كـArtifacts مؤقتة. ملف Release الناتج `app-release-unsigned.apk` غير موقّع. تتطلب روابط OAuth قيم `MASROOFI_*` الصحيحة، كما تحتاج مراجعة callback وحماية deep link وOAuth state قبل الإطلاق.

نسخ الحساب السحابية تُرسل JSON غير مشفر من جهة التطبيق، مع موافقة ظاهرة قبل الرفع. لم يُختبر التطبيق على جهاز أو محاكي، ولم تُختبر مسارات SAF أو المصادقة أو Haptics أو SplashScreen على جهاز فعلي.

## الفحوص ونتيجة توافق 16 KB

اجتازت الفحوص المحلية: تثبيت pnpm المجمد، `pnpm check`، الاختبارات، `pnpm lint`، Metro Android bundle، `pnpm exec react-native config`، فاحص التبعيات، YAML و`git diff --check`. أنتج Metro 19 ملف أصل، ووجد إعداد React Native CLI سبع اعتماديات autolink. أظهرت الاختبارات 26 نجاحاً واختباراً واحداً متخطياً من `tests/auth.logout.test.ts`.

اجتاز تشغيل Actions رقم [48238750142](https://github.com/mkassis37/masroofi/actions/runs/48238750142)، المحاولة الثانية، تثبيت الحزم من lockfile وTypeScript والاختبارات وESLint وMetro وبناء `assembleDebug` و`assembleRelease` وفحوص 16 KB. استغرق بناء Gradle نحو 21 دقيقة. تعثرت المحاولة الأولى من التشغيل نفسه بسبب استجابة HTTP 403 مؤقتة من Maven Central؛ نجحت إعادة المحاولة دون تعديل شيفرة لهذا الخطأ الشبكي.

تحقق فاحص 16 KB من محاذاة ZIP لكل مدخلات APK، ثم فحص ELF لمكتبات ABI ذات 64-bit. اجتازت 52 محاذاة `LOAD` لمكتبات `arm64-v8a` بقيمة `0x4000`. سُجلت 17 مكتبة `armeabi-v7a` ذات 32-bit على أنها خارج فحص ELF ذي 16 KB، ولم تُحسب إخفاقاً. يتبع هذا النطاق إرشادات Android التي تحصر التحقق المطلوب في المكتبات `arm64-v8a` و`x86_64`، وتوضح أن صفحات 16 KB مدعومة على أهداف `arm64` [3] [4]. هذا فحص ساكن للمحاذاة، وليس اختبار تشغيل على نظام صفحات 16 KB.

## الفرع وcommits وArtifacts

رُفعت التغييرات إلى فرع الترحيل دون تعديل `main` أو إنشاء/دمج Pull Request. تضم سلسلة العمل commits الترحيل والإصلاحات التالية:

- [3626d55 — ترحيل React Native Native](https://github.com/mkassis37/masroofi/commit/3626d55)
- [86cb68c — إصلاح تثبيت Android SDK في CI](https://github.com/mkassis37/masroofi/commit/86cb68c)
- [67ab03a — إصلاح سمة AndroidX SplashScreen](https://github.com/mkassis37/masroofi/commit/67ab03a)
- [46e8e36 — قراءة currentActivity من React context](https://github.com/mkassis37/masroofi/commit/46e8e36)
- [e1f3761 — حصر فحص ELF لصفحات 16 KB في ABI ذات 64-bit](https://github.com/mkassis37/masroofi/commit/e1f3761)

رأس الشيفرة الذي اجتاز Actions هو `e1f3761aeb2085c8107d6fcfad110be71429aee1`. يحتوي [Artifact البناء والتقارير](https://github.com/mkassis37/masroofi/actions/runs/48238750142/artifacts/16254696720) على APK Debug وAPK Release غير الموقع وملف `android-16kb-report.txt` وسجلات البناء والاختبارات وMetro وبصمات SHA-256. مدة الاحتفاظ المحددة للـArtifact هي 14 يوماً.

- Release APK: `app-release-unsigned.apk`، SHA-256: `c5c86201192c99cf27ff0a9d7244418551699a00d1b382cbfaffe0e05d064062`.
- Debug APK: `app-debug.apk`، SHA-256: `2c50f906bc4ab75f0bb30b1abf91fa7f76651d2a871da97798f489c8dd4ca953`.
- الفرع: [migration/no-expo-native-transition-20261208](https://github.com/mkassis37/masroofi/tree/migration/no-expo-native-transition-20261208).
- Workflow: [Masroofi Native Android CI](https://github.com/mkassis37/masroofi/actions/workflows/native-android-ci.yml).

## References

[1]: https://hot-updater.dev/docs/get-started/app-setup "Hot Updater connect your app"
[2]: https://hot-updater.dev/docs/get-started/basic-usage "Hot Updater manual setup"
[3]: https://developer.android.com/guide/practices/page-sizes "Support 16 KB page sizes"
[4]: https://source.android.com/docs/core/architecture/16kb-page-size/16kb "16 KB page size"
