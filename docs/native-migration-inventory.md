# تقرير ترحيل مصروفي إلى React Native CLI

**المستودع:** [mkassis37/masroofi](https://github.com/mkassis37/masroofi)
**فرع العمل:** [migration/no-expo-native-transition-20261208](https://github.com/mkassis37/masroofi/tree/migration/no-expo-native-transition-20261208)
**تاريخ التقرير:** 9 ديسمبر 2026
**الحالة:** الفحوص المحلية لـJavaScript وMetro ناجحة، لكن الترحيل غير مكتمل. لم يُبنَ APK بعد، ولا يوجد بديل OTA، ولم يُختبر التطبيق على جهاز Android.

## ما أُزيل من Expo

أُزيلت الاعتماديات المباشرة التالية من manifest والـlockfile: `expo`, `expo-asset`, `expo-audio`, `expo-build-properties`, `expo-constants`, `expo-document-picker`, `expo-font`, `expo-haptics`, `expo-image`, `expo-keep-awake`, `expo-linking`, `expo-local-authentication`, `expo-notifications`, `expo-print`, `expo-router`, `expo-secure-store`, `expo-sharing`, `expo-splash-screen`, `expo-status-bar`, `expo-symbols`, `expo-system-ui`, `expo-updates`, `expo-video`, `expo-web-browser`, `@expo/vector-icons`, `@expo/ngrok`, و`eslint-config-expo`. لا توجد حزم Expo معلنة أو مثبتة وفق فاحص المشروع. يحتوي metadata الاختياري لـ`drizzle-orm` في lockfile على peer باسم `expo-sqlite`؛ الحزمة ليست dependency أو package snapshot مطلوبة، لذلك لم تُحذف metadata upstream.

حُذفت ملفات إعداد ونشر Expo التالية: `app.config.ts`, `eas.json`, `template.json`, `.github/workflows/android-release.yml`, `.github/workflows/ota-update.yml`, `scripts/reset-project.js`, `components/ota-update-controller.tsx`, `components/ota-update-panel.tsx`, و`components/ui/icon-symbol.ios.tsx`. وحُذفت مسارات Router القديمة `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/dev/theme-lab.tsx`, `app/oauth/callback.tsx`, و`app/settings.tsx`. في التغييرات المحلية الحالية أزيلت أيضاً Workflows `generate-gradle-wrapper.yml`, `native-navigation-check.yml`, و`pull-request-checks.yml`، والوثائق القديمة `README-AR.md`, `README-AUTO-RELEASE-AR.md`, و`docs/github-eas-secrets-guide.md`. لم أحسب ملفات الشاشات غير المحذوفة ضمن الجرد.

أعيد إنشاء `pnpm-lock.yaml`، وأضيف تعريف workspace في `pnpm-workspace.yaml`. توجد overrides في `package.json#pnpm.overrides` لتوافق pnpm 9.12.0. يخصص القفل إصداري `glob` و`image-size` المتوافقين مع Babel resolver وMetro، لأن override العام لهاتين الحزمتين كسر إنشاء الحزمة. اجتاز التثبيت `corepack pnpm@9.12.0 install --frozen-lockfile` بعد التعديل.

## البدائل الأصلية المنفذة

- انتقل التطبيق إلى React Native CLI `0.81.5` وMetro وReact Navigation. يضم Android إعداد Gradle وGradle Wrapper `8.14.8` مثبتاً ببصمة SHA-256. تستهدف الشيفرة وAndroid Java/Kotlin 17، ويستخدم CI Node 22 وpnpm `9.12.0`.
- استُبدل `expo-local-authentication` بوحدة AndroidX BiometricPrompt. يُخزن رمز الجلسة مشفراً بـAES-GCM ومفتاح Android Keystore. عُدّل قفل التطبيق ليفشل إلى شاشة مقفلة عند تعذر قراءة إعداد القفل.
- استُبدلت واجهات اختيار الملفات بـStorage Access Framework. تشفر النسخ الجديدة بـPBKDF2-HMAC-SHA256 وAES-256-GCM، مع إنشاء نسخة أمان مشفرة قبل الاستعادة والتحقق من الحركات والحسابات والعملات والإقفالات السنوية والتفضيلات.
- أضيف مسار لاستعادة JSON القديم غير المشفر مع تحذير واضح؛ كلمة المرور التي يدخلها المستخدم تحمي نسخة الأمان، ولا تشفر الملف القديم بأثر رجعي. أضيفت اختبارات وحدة لهذا المسار ولتشفير وفك تشفير AES-GCM.
- استُبدل تصدير PDF بـAndroid `PdfDocument` وحفظه عبر SAF. استُبدل Haptics بـ`Vibrator` و`VibrationEffect`. يستخدم التطبيق AndroidX SplashScreen مع إشارة جاهزية من React Native، ويستعمل React Native `Linking` وروابط Manifest لمخطط OAuth `manusmyfinancetracker`.
- أضيفت أيقونات SVG محلية بدلاً من محارف Unicode، لكنها ليست النسخة المطابقة من Material Icons السابقة. بقي QR أداة سطر أوامر عبر مكتبة `qrcode` وسكربت `pnpm qr`؛ ليس ماسح QR بالكاميرا. لا توجد شاشات كاميرا أو منتقي صور أو إشعارات محلية مستخدمة حالياً في الواجهات المفحوصة. الخطوط تعتمد على النظام. أضيفت شاشة البداية لتبقى ظاهرة حتى انتهاء تحميل البيانات، ويلزم تأكيد السلوك بعد بناء التطبيق وتجربته على Android.

## الوظائف غير المكتملة والمخاطر

كان EAS Update ينفذ فحص OTA وتنزيل JavaScript وإعادة تشغيل اختيارية، وكان له متحكم وإعدادات ومسار نشر. حُذف هذا التدفق ولم يُضف بديل غير تابع لـExpo. فاحص GitHub المتبقي يفحص إصدارات APK المنشورة ويفتح رابط التنزيل؛ لا ينزل JavaScript ولا يطبق تحديثاً أثناء تشغيل التطبيق. ما زال `autoOtaChecks` محفوظاً في تفضيلات محلية دون مستهلك. لذلك لا يستوفي العمل شرط الحفاظ على وظيفة OTA.

يوفر Hot Updater مساراً لتطبيق React Native bare، لكنه يحتاج عنوان خادم تحديث ومفتاح عميل وتعديلات bundle loading أصلية، كما يتطلب اختيار مزود بنية تحتية ونشره. لم تُضبط هذه الخدمة أو أسرارها في المشروع، لذا لم أضف تكاملاً شكلياً غير قابل للاختبار. يشرح التوثيق الرسمي متطلبات الإعداد الأصلي والقيم اللازمة للتطبيق [1] [2].

لا ينشئ CI حالياً GitHub Release عند tag، ولا يرفع APK إلى صفحة إصدار. يبني APK Debug وRelease كـArtifacts؛ إصدار Release غير موقّع للنشر العام. يحتاج توزيع APK عبر GitHub إلى توقيع ونشر منفصلين. كما تحتاج روابط OAuth إلى قيم `MASROOFI_*` الصحيحة. callback الحالي يستخدم مخططاً مخصصاً ويحتاج مراجعة حالة OAuth وحماية deep link قبل إطلاقه.

## فحوص هذه المرحلة

- `corepack pnpm@9.12.0 install --frozen-lockfile`: ناجح بعد تثبيت توافق إصدارات `glob` و`image-size` مع Babel resolver وMetro.
- `pnpm check` (TypeScript): ناجح.
- `pnpm test`: 26 اختباراً ناجحاً، واختبار واحد متخطى في `tests/auth.logout.test.ts`.
- `pnpm lint`: ناجح؛ ظهر تحذير Node عن عدم تحديد نوع الوحدة في `eslint.config.js`.
- `node scripts/check-native-dependencies.mjs`: ناجح، ولم يجد Expo packages معلنة أو مثبتة أو imports تشغيلية ضمن نطاق فحصه. تظهر فقط metadata اختيارية لـ`expo-sqlite` في تعريف peer من `drizzle-orm`.
- Metro Android bundle: ناجح بعد تضييق overrides المتعارضة. أنتج الحزمة و19 ملف أصل.
- `pnpm exec react-native config`: ناجح، ووجد سبع اعتماديات autolink.
- YAML: تحليل ملف CI و`pnpm-workspace.yaml` ناجح.
- `git diff --check`: ناجح. يعرض Gradle Wrapper الإصدار `8.14.8` على JDK 21؛ Workflow يثبت JDK 17.
- تعذر `:app:assembleDebug :app:assembleRelease` لأن Android SDK غير مثبت ولا يوجد `ANDROID_HOME` أو `sdk.dir`. كما لا تتوفر `adb`. لذلك لم يُتحقق من تجميع Kotlin أو APK أو محاذاة 16 KB أو تشغيل التطبيق على جهاز/محاكي. فحص 16 KB في CI ساكن؛ يفحص محاذاة ZIP وELF ولا يشغّل APK على جهاز بصفحات 16 KB.
- يكتب مسار الاستعادة البيانات إلى التخزين المحلي قبل تحديث الواجهة، ويتحقق من رمز العملة ومراجع التصنيفات. لم يُختبر فشل الكتابة على جهاز Android؛ كما أن مسارات SAF والوظائف الأصلية تحتاج اختباراً بعد البناء.

## CI ونتائج GitHub

يعمل `.github/workflows/native-android-ci.yml` عند الدفع إلى فرع الترحيل، أو عند فتح Pull Request إلى `main`، أو يدوياً. ينفذ frozen install وTypeScript والاختبارات وESLint وMetro وبناء Debug/Release APK وفحص محاذاة APK ومكتبات ELF لصفحات 16 KB. يرفع APK والسجلات والتقارير كـArtifacts بصلاحيات `contents: read`. هذا فحص بناء ومحاذاة ساكن؛ لا يتضمن اختباراً على محاكي أو جهاز.

- الفرع: [migration/no-expo-native-transition-20261208](https://github.com/mkassis37/masroofi/tree/migration/no-expo-native-transition-20261208)
- commits: ستضاف روابطها بعد الدفع.
- تشغيل Actions وملفات APK وتقرير 16 KB: ستضاف الروابط بعد اكتمال التشغيل.
- لم يُدمج أي تغيير في `main`.

## References

[1]: https://hot-updater.dev/docs/get-started/app-setup "Hot Updater connect your app"
[2]: https://hot-updater.dev/docs/get-started/basic-usage "Hot Updater manual setup"
