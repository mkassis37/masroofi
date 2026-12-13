import { withAppPalette } from "@/lib/palette-styles";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  NativeEventEmitter,
  NativeModules,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { formatMoney, useFinance } from "@/lib/finance-context";
import { CURRENCIES } from "@/lib/currencies";
import {
  useAppPreferences,
  type BrightnessMode,
} from "@/lib/app-preferences";
import { useThemeContext } from "@/lib/theme-provider";
import { localizedCurrencyName } from "@/lib/i18n";
import { formatDigits } from "@/lib/number-format";
import { CloudSync } from "@/components/cloud-sync";
import { canUseDeviceAuthentication, getLockEnabled, setLockEnabled } from "@/components/app-lock";
import { nativeBridge } from "@/lib/native-bridge";
import { APP_PALETTES, type PaletteId } from "@/lib/app-palettes";
import { IconSymbol } from "@/components/ui/icon-symbol";
import type { IconSymbolName } from "@/components/ui/icon-symbol";
import { fetchLatestRelease, getAvailableUpdate, type AvailableUpdate } from "@/lib/github-releases";

type Panel =
  | "accounts"
  | "appearance"
  | "backup"
  | "rollover"
  | "about"
  | "google"
  | "categories"
  | "currency"
  | null;

export default function SettingsScreen() {
  const {
    accounts,
    bankAccounts,
    accountBalances,
    openingCash,
    openingBank,
    setOpeningBalances,
    addBankAccount,
    renameBankAccount,
    deleteBankAccount,
    cashBalance,
    bankBalance,
    currency,
    setCurrency,
    createBackup,
    restoreBackup,
    categories,
    addCategory,
    deleteCategory,
    yearlyRollovers,
    rolloverYear,
  } = useFinance();
  const {
    language,
    fontScale,
    brightness,
    paletteId,
    numberStyle,
    setLanguage,
    setFontScale,
    setBrightness,
    setPaletteId,
    setNumberStyle,
    markBackupComplete,
    autoGitHubChecks,
    setAutoGitHubChecks,
    autoOtaChecks,
    setAutoOtaChecks,
  } = useAppPreferences();
  const { setColorScheme, palette } = useThemeContext();
  const [panel, setPanel] = useState<Panel>(null);
  const [cash, setCash] = useState(String(openingCash));
  const [bank, setBank] = useState(String(openingBank));
  const [bankName, setBankName] = useState("");
  const [bankOpening, setBankOpening] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [currencyQuery, setCurrencyQuery] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [categoryColor, setCategoryColor] = useState(palette.primary);
  const [categoryIcon, setCategoryIcon] = useState("●");
  const [rolloverYearValue, setRolloverYearValue] = useState(
    String(new Date().getFullYear()),
  );
  const isEn = language === "en";
  const t = (ar: string, en: string) => (isEn ? en : ar);
  const scale = fontScale;
  useEffect(() => setCategoryColor(palette.primary), [palette.primary]);
  const filteredCurrencies = useMemo(
    () =>
      CURRENCIES.filter((item) =>
        `${item.name} ${item.code} ${item.symbol}`
          .toLowerCase()
          .includes(currencyQuery.toLowerCase()),
      ),
    [currencyQuery],
  );
  const saveBalances = () => {
    setOpeningBalances(Number(cash) || 0, Number(bank) || 0);
    Alert.alert(
      t("تم الحفظ", "Saved"),
      t("تم تحديث الأرصدة الافتتاحية.", "Opening balances updated."),
    );
  };
  const addBank = () => {
    const amount = Number(bankOpening.replace(",", ".")) || 0;
    if (!bankName.trim())
      return Alert.alert(t("اكتب اسم البنك", "Enter bank name"));
    addBankAccount(bankName, amount);
    setBankName("");
    setBankOpening("");
    Alert.alert(t("تمت الإضافة", "Added"), bankName.trim());
  };
  const rename = (id: string) => {
    if (!editingName.trim()) return;
    renameBankAccount(id, editingName);
    setEditingId(null);
  };
  const removeBank = (id: string, name: string) =>
    Alert.alert(
      t("حذف الحساب؟", "Delete account?"),
      t(
        `سيتم حذف حساب ${name} فقط إذا لم توجد عمليات مرتبطة به.`,
        `Account ${name} can only be deleted when unused.`,
      ),
      [
        { text: t("إلغاء", "Cancel"), style: "cancel" },
        {
          text: t("حذف", "Delete"),
          style: "destructive",
          onPress: () => {
            if (!deleteBankAccount(id))
              Alert.alert(
                t("تعذر الحذف", "Cannot delete"),
                t(
                  "الحساب أساسي أو توجد عمليات مرتبطة به.",
                  "The account is protected or has linked entries.",
                ),
              );
          },
        },
      ],
    );
  const saveCategory = () => {
    if (!categoryName.trim())
      return Alert.alert(t("اكتب اسم التصنيف", "Enter category name"));
    addCategory(categoryName, categoryColor, categoryIcon);
    setCategoryName("");
  };
  const doBackup = async () => {
    const completed = await createBackup();
    if (completed) markBackupComplete();
    return completed;
  };
  const doRestore = () => restoreBackup();
  const doRollover = () => {
    const year = Number(rolloverYearValue);
    if (!Number.isInteger(year) || year < 2000)
      return Alert.alert(t("سنة غير صحيحة", "Invalid year"));
    rolloverYear(year);
    Alert.alert(
      t("تم ترحيل الرصيد", "Balance carried forward"),
      t(
        `تم حفظ رصيد ${year}: ${formatMoney(cashBalance + bankBalance, currency.symbol, language, numberStyle)}.`,
        `The ${year} balance was saved.`,
      ),
    );
  };
  const modalTitle =
    panel === "accounts"
      ? t("الحسابات والبنوك", "Accounts & banks")
      : panel === "appearance"
        ? t("المظهر واللغة", "Appearance & language")
        : panel === "backup"
          ? t("النسخ والحماية", "Backup & security")
          : panel === "rollover"
            ? t("ترحيل سنة جديدة", "New year rollover")
            : panel === "google"
              ? t("ربط حساب Google", "Connect Google")
              : panel === "currency"
                ? t("اختيار العملة", "Choose currency")
                : panel === "categories"
                  ? t("تصنيفات المصروفات", "Expense categories")
                  : t("عن التطبيق", "About");
  return (
    <ScreenContainer className="px-5 pt-5">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <Text style={[styles.eyebrow, { fontSize: 14 * scale }]}>
          {t("تحكم بسيط وواضح", "Simple controls")}
        </Text>
        <Text style={[styles.title, { fontSize: 30 * scale }]}>
          {t("الإعدادات", "Settings")}
        </Text>
        <View style={styles.help}>
          <Text style={[styles.helpTitle, { fontSize: 15 * scale }]}>
            {t("كل خيار في نافذته الخاصة", "Every option has its own window")}
          </Text>
          <Text style={[styles.helpText, { fontSize: 12 * scale }]}>
            {t(
              "اضغط على أي بطاقة لفتح الإعدادات المتعلقة بها دون ازدحام الشاشة.",
              "Tap a card to open its focused settings window.",
            )}
          </Text>
        </View>
        <View style={[styles.grid, { flexDirection: isEn ? "row" : "row-reverse" }]}>
          <SettingTile
            title={t("المظهر واللغة", "Appearance & language")}
            icon="paintpalette.fill"
            onPress={() => setPanel("appearance")}
            scale={scale}
          />
          <SettingTile
            title={t("الحسابات والبنوك", "Accounts & banks")}
            icon="building.columns.fill"
            onPress={() => setPanel("accounts")}
            scale={scale}
          />
          <SettingTile
            title={t("ترحيل السنة", "Year rollover")}
            icon="arrowshape.turn.up.forward.fill"
            onPress={() => setPanel("rollover")}
            scale={scale}
          />
          <SettingTile
            title={t("العملة", "Currency")}
            icon="dollarsign.circle.fill"
            onPress={() => setPanel("currency")}
            scale={scale}
          />
          <SettingTile
            title={t("النسخ والحماية", "Backup & security")}
            icon="lock.shield.fill"
            onPress={() => setPanel("backup")}
            scale={scale}
          />
          <SettingTile
            title={t("ربط Google", "Connect Google")}
            icon="person.crop.circle"
            onPress={() => setPanel("google")}
            scale={scale}
          />
          <SettingTile
            title={t("عن مصروفي", "About Masroofi")}
            icon="info.circle.fill"
            onPress={() => setPanel("about")}
            scale={scale}
          />
          <SettingTile
            title={t("تصنيفات المصروفات", "Expense categories")}
            icon="tag.fill"
            onPress={() => setPanel("categories")}
            scale={scale}
          />
        </View>
      </ScrollView>
      <Modal
        visible={panel !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setPanel(null)}
      >
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { fontSize: 22 * scale }]}>
                {modalTitle}
              </Text>
              <Pressable onPress={() => setPanel(null)}>
                <Text style={styles.close}>{t("إغلاق", "Close")}</Text>
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              {panel === "accounts" && (
                <AccountsPanel
                  accounts={accounts}
                  bankAccounts={bankAccounts}
                  accountBalances={accountBalances}
                  cash={cash}
                  bank={bank}
                  setCash={setCash}
                  setBank={setBank}
                  saveBalances={saveBalances}
                  bankName={bankName}
                  setBankName={setBankName}
                  bankOpening={bankOpening}
                  setBankOpening={setBankOpening}
                  addBank={addBank}
                  editingId={editingId}
                  setEditingId={setEditingId}
                  editingName={editingName}
                  setEditingName={setEditingName}
                  rename={rename}
                  removeBank={removeBank}
                  currency={currency}
                  language={language}
                  numberStyle={numberStyle}
                  t={t}
                  scale={scale}
                />
              )}{" "}
              {panel === "categories" && (
                <CategoriesPanel
                  categories={categories}
                  categoryName={categoryName}
                  setCategoryName={setCategoryName}
                  categoryColor={categoryColor}
                  setCategoryColor={setCategoryColor}
                  categoryIcon={categoryIcon}
                  setCategoryIcon={setCategoryIcon}
                  saveCategory={saveCategory}
                  deleteCategory={deleteCategory}
                  t={t}
                />
              )}{" "}
              {panel === "appearance" && (
                <AppearancePanel
                  language={language}
                  setLanguage={setLanguage}
                  numberStyle={numberStyle}
                  setNumberStyle={setNumberStyle}
                  paletteId={paletteId}
                  setPaletteId={setPaletteId}
                  fontScale={fontScale}
                  setFontScale={setFontScale}
                  brightness={brightness}
                  setBrightness={(mode: BrightnessMode) => {
                    setBrightness(mode);
                    setColorScheme(mode === "dark" ? "dark" : "light");
                  }}
                  t={t}
                  scale={scale}
                  palette={palette}
                />
              )}{" "}
              {panel === "currency" && (
                <CurrencyPanel
                  isEn={isEn}
                  items={filteredCurrencies}
                  onSelect={(code: string) => {
                    setCurrency(code);
                    setPanel(null);
                    setCurrencyQuery("");
                  }}
                  query={currencyQuery}
                  setQuery={setCurrencyQuery}
                  t={t}
                  scale={scale}
                />
              )}{" "}
              {panel === "backup" && (
                <BackupPanel
                  onBackup={doBackup}
                  onRestore={doRestore}
                  t={t}
                />
              )}{" "}
              {panel === "rollover" && (
                <View>
                  <Text style={styles.panelText}>
                    {t(
                      "احفظ رصيد نهاية السنة كبيان مدور قبل بدء السنة الجديدة.",
                      "Save the year-end balance before starting a new year.",
                    )}
                  </Text>
                  <TextInput
                    value={rolloverYearValue}
                    onChangeText={setRolloverYearValue}
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                  <Text style={styles.balancePreview}>
                    {formatMoney(
                      cashBalance + bankBalance,
                      currency.symbol,
                      language,
                      numberStyle,
                    )}
                  </Text>
                  <Pressable onPress={doRollover} style={styles.primary}>
                    <Text style={styles.primaryText}>
                      {t("حفظ الرصيد المدور", "Save carried-forward balance")}
                    </Text>
                  </Pressable>
                  {yearlyRollovers.map((item) => (
                    <Text key={item.id} style={styles.history}>
                      {formatDigits(item.year, numberStyle)}:{" "}
                      {formatMoney(
                        item.totalBalance,
                        currency.symbol,
                        language,
                        numberStyle,
                      )}
                    </Text>
                  ))}
                </View>
              )}{" "}
              {panel === "google" && (
                <View>
                  <Text style={styles.panelText}>
                    {t(
                      "يمكنك ربط حسابك ومزامنة إعدادات اللغة وشكل الأرقام مع إبقاء النسخ اليدوي متاحًا.",
                      "Connect your account and sync language and number settings while keeping manual backups available.",
                    )}
                  </Text>
                  <CloudSync />
                </View>
              )}{" "}
              {panel === "about" && (
                <AboutPanel t={t} />
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenContainer>
  );
}

function AboutPanel({ t }: { t: (arabic: string, english: string) => string }) {
  const { palette } = useThemeContext();
  const [installedVersion, setInstalledVersion] = useState("");
  const [availableUpdate, setAvailableUpdate] = useState<AvailableUpdate | null>(null);
  const [status, setStatus] = useState<
    "idle" | "checking" | "current" | "available" | "no-apk" | "downloading" | "permission" | "installer" | "error"
  >("idle");
  const [error, setError] = useState("");
  const [downloadProgress, setDownloadProgress] = useState(0);

  useEffect(() => {
    if (Platform.OS !== "android") {
      setInstalledVersion("2.0.2");
      return;
    }
    let active = true;
    void nativeBridge.getAppVersion().then((version) => {
      if (active) setInstalledVersion(version);
    }).catch(() => {
      if (active) setInstalledVersion("—");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android" || !NativeModules.MasroofiNative) return;
    const emitter = new NativeEventEmitter(NativeModules.MasroofiNative);
    const subscription = emitter.addListener(
      "MasroofiUpdateDownloadProgress",
      (event: { percent?: number }) => {
        if (typeof event.percent === "number") setDownloadProgress(event.percent);
      },
    );
    return () => subscription.remove();
  }, []);

  const checkForUpdates = async () => {
    if (Platform.OS !== "android" || status === "checking") return;
    setStatus("checking");
    setError("");
    setAvailableUpdate(null);
    try {
      const version = installedVersion || await nativeBridge.getAppVersion();
      if (!installedVersion) setInstalledVersion(version);
      const release = await fetchLatestRelease();
      const update = getAvailableUpdate(release, version);
      setAvailableUpdate(update);
      setStatus(!update ? "current" : update.downloadUrl ? "available" : "no-apk");
    } catch (checkError) {
      setError(checkError instanceof Error ? checkError.message : String(checkError));
      setStatus("error");
    }
  };

  const installDownloadedUpdate = async () => {
    try {
      const result = await nativeBridge.installDownloadedUpdate();
      setStatus(result === "permission_required" ? "permission" : "installer");
    } catch (installError) {
      setError(installError instanceof Error ? installError.message : String(installError));
      setStatus("error");
    }
  };

  const downloadUpdate = async () => {
    if (!availableUpdate?.downloadUrl) return;
    setStatus("downloading");
    setDownloadProgress(0);
    setError("");
    try {
      await nativeBridge.downloadUpdate(availableUpdate.downloadUrl, availableUpdate.sha256);
      await installDownloadedUpdate();
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : String(downloadError));
      setStatus("error");
    }
  };

  const statusText =
    status === "checking" ? t("جارٍ التحقق من آخر إصدار…", "Checking for updates…")
      : status === "current" ? t("أنت تستخدم أحدث إصدار متاح.", "You have the latest available version.")
        : status === "available" ? t(`الإصدار ${availableUpdate?.version} متوفر.`, `Version ${availableUpdate?.version} is available.`)
          : status === "no-apk" ? t(`الإصدار ${availableUpdate?.version} متوفر، لكن ملف APK غير مرفق به.`, `Version ${availableUpdate?.version} is available, but it has no APK attached.`)
            : status === "downloading" ? t(`جارٍ تنزيل التحديث… ${downloadProgress}%`, `Downloading update… ${downloadProgress}%`)
              : status === "permission" ? t("اسمح لمصروفي بتثبيت التطبيقات من إعدادات Android، ثم عُد واضغط متابعة التثبيت.", "Allow Masroofi to install apps in Android settings, then return and continue installation.")
                : status === "installer" ? t("تم فتح مثبت Android. وافق على التثبيت لإكمال التحديث.", "Android's installer is open. Confirm installation to finish the update.")
                  : status === "error" ? `${t("تعذر إكمال التحديث:", "Could not complete the update:")} ${error}`
                    : t("اضغط للتحقق من وجود إصدار أحدث.", "Check whether a newer version is available.");

  const primaryAction = status === "available"
    ? { label: t("تنزيل وتثبيت التحديث", "Download and install update"), onPress: () => void downloadUpdate() }
    : status === "permission"
      ? { label: t("متابعة التثبيت", "Continue installation"), onPress: () => void installDownloadedUpdate() }
      : { label: t("التحقق من التحديثات", "Check for updates"), onPress: () => void checkForUpdates() };

  return (
    <View>
      <Text style={styles.aboutName}>{t("مصروفي", "Masroofi")}</Text>
      <Text style={styles.panelText}>
        {t(
          "دفتر مالي يومي لإدارة النقد والبنوك والمصروفات.",
          "A daily ledger for cash, banks and expenses.",
        )}
      </Text>
      <View style={[styles.versionCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={{ flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={[styles.versionLabel, { color: palette.muted }]}>{t("الإصدار الحالي", "Current version")}</Text>
          <Text style={[styles.versionValue, { color: palette.text }]}>{installedVersion || "…"}</Text>
        </View>
        <Text style={[styles.updateStatus, { color: status === "error" ? palette.danger : palette.muted }]}>{statusText}</Text>
        {availableUpdate?.notes ? (
          <Text style={[styles.updateNotes, { color: palette.muted }]}>{availableUpdate.notes}</Text>
        ) : null}
        <Pressable
          disabled={status === "checking" || status === "downloading"}
          onPress={primaryAction.onPress}
          style={({ pressed }) => [styles.updateButton, { backgroundColor: palette.primarySoft, borderColor: palette.primary, opacity: pressed ? 0.78 : 1 }]}
        >
          {status === "checking" || status === "downloading" ? <ActivityIndicator color={palette.dark} /> : null}
          <Text style={[styles.primaryText, { color: palette.text }]}>
            {status === "checking" ? t("جارٍ التحقق…", "Checking…") : status === "downloading" ? t("جارٍ التنزيل…", "Downloading…") : primaryAction.label}
          </Text>
        </Pressable>
        {Platform.OS === "android" && (status === "installer" || status === "permission") ? (
          <Text style={[styles.installHint, { color: palette.muted }]}>
            {t("قد يطلب Android تأكيد التثبيت أو السماح لمصروفي بالتثبيت من هذا المصدر.", "Android may ask you to confirm installation or allow Masroofi to install from this source.")}
          </Text>
        ) : null}
      </View>
      <Text style={styles.history}>{t("المصمم: فريق مصروفي", "Designer: Masroofi Team")}</Text>
    </View>
  );
}

function SettingTile({
  title,
  icon,
  onPress,
  scale,
}: {
  title: string;
  icon: IconSymbolName;
  onPress: () => void;
  scale: number;
}) {
  const { palette } = useThemeContext();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.settingTile,
        { opacity: pressed ? 0.78 : 1 },
      ]}
    >
      <View
        style={[
          styles.settingTileIconBox,
          { borderColor: palette.dark, backgroundColor: palette.primarySoft },
        ]}
      >
        <IconSymbol name={icon} size={42} color={palette.dark} />
      </View>
      <Text
        numberOfLines={2}
        style={[styles.settingTileLabel, { color: palette.text, fontSize: 13 * scale }]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

function AccountsPanel(props: any) {
  const {
    bankAccounts,
    accountBalances,
    cash,
    bank,
    setCash,
    setBank,
    saveBalances,
    bankName,
    setBankName,
    bankOpening,
    setBankOpening,
    addBank,
    editingId,
    setEditingId,
    editingName,
    setEditingName,
    rename,
    removeBank,
    currency,
    language,
    numberStyle,
    t,
  } = props;
  return (
    <View>
      <Text style={styles.panelSection}>
        {t("الأرصدة الافتتاحية", "Opening balances")}
      </Text>
      <TextInput
        value={cash}
        onChangeText={setCash}
        placeholder={t("رصيد النقد", "Cash balance")}
        keyboardType="decimal-pad"
        style={styles.input}
      />
      <TextInput
        value={bank}
        onChangeText={setBank}
        placeholder={t("رصيد البنك الأساسي", "Main bank balance")}
        keyboardType="decimal-pad"
        style={styles.input}
      />
      <Pressable onPress={saveBalances} style={styles.primary}>
        <Text style={styles.primaryText}>
          {t("حفظ الأرصدة", "Save balances")}
        </Text>
      </Pressable>
      <Text style={styles.panelSection}>{t("إضافة بنك", "Add bank")}</Text>
      <TextInput
        value={bankName}
        onChangeText={setBankName}
        placeholder={t("اسم البنك", "Bank name")}
        style={styles.input}
      />
      <TextInput
        value={bankOpening}
        onChangeText={setBankOpening}
        placeholder={t("الرصيد الافتتاحي", "Opening balance")}
        keyboardType="decimal-pad"
        style={styles.input}
      />
      <Pressable onPress={addBank} style={styles.primary}>
        <Text style={styles.primaryText}>
          {t("إضافة الحساب", "Add account")}
        </Text>
      </Pressable>
      <Text style={styles.panelSection}>
        {t("الحسابات البنكية", "Bank accounts")}
      </Text>
      {bankAccounts.map((account: any) => (
        <View key={account.id} style={styles.rowLine}>
          {editingId === account.id ? (
            <>
              <TextInput
                value={editingName}
                onChangeText={setEditingName}
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
              />
              <Pressable onPress={() => rename(account.id)} style={styles.inlineAction}>
                <Text style={styles.action}>{t("حفظ", "Save")}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.rowName}>
                {account.name} ·{" "}
                {formatMoney(
                  accountBalances[account.id] ?? 0,
                  currency.symbol,
                  language,
                  numberStyle,
                )}
              </Text>
              <Pressable
                onPress={() => {
                  setEditingId(account.id);
                  setEditingName(account.name);
                }}
              >
                <Text style={styles.action}>{t("تعديل", "Edit")}</Text>
              </Pressable>
              <Pressable onPress={() => removeBank(account.id, account.name)} style={styles.inlineDelete}>
                <Text style={styles.delete}>{t("حذف", "Delete")}</Text>
              </Pressable>
            </>
          )}
        </View>
      ))}
    </View>
  );
}

function CategoriesPanel(props: any) {
  const {
    categories, categoryName, setCategoryName, categoryColor,
    setCategoryColor, categoryIcon, setCategoryIcon, saveCategory,
    deleteCategory, t,
  } = props;
  return (
    <View>
      <Text style={styles.panelText}>
        {t("رتّبي مصروفاتك ضمن تصنيفات واضحة لتسهيل البحث والتقارير.", "Organize spending into clear categories for easier search and reporting.")}
      </Text>
      <Text style={styles.panelSection}>{t("إضافة تصنيف جديد", "Add a new category")}</Text>
      <TextInput
        value={categoryName}
        onChangeText={setCategoryName}
        placeholder={t("اسم التصنيف", "Category name")}
        style={styles.input}
      />
      <View style={styles.choices}>
        {["#0F9B8E", "#3B82F6", "#C88A16", "#8B5CF6", "#D95D55"].map((color) => (
          <Pressable
            key={color}
            onPress={() => setCategoryColor(color)}
            style={[styles.dot, { backgroundColor: color }, categoryColor === color && styles.dotActive]}
          />
        ))}
      </View>
      <View style={styles.choices}>
        {["●", "◆", "▣", "✦", "★", "◉", "▲"].map((icon) => (
          <Pressable
            key={icon}
            onPress={() => setCategoryIcon(icon)}
            style={[styles.iconChoice, categoryIcon === icon && styles.iconActive]}
          >
            <Text style={{ color: "#303A34" }}>{icon}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={saveCategory} style={styles.primary}>
        <Text style={styles.primaryText}>{t("إضافة التصنيف", "Add category")}</Text>
      </Pressable>
      <Text style={styles.panelSection}>{t("التصنيفات الحالية", "Current categories")}</Text>
      {categories.map((category: any) => (
        <View key={category.id} style={styles.rowLine}>
          <Text style={styles.rowName}>{category.icon} {category.name}</Text>
          {!["food", "transport", "bills", "shopping", "health", "other"].includes(category.id) && (
            <Pressable onPress={() => deleteCategory(category.id)}>
              <Text style={styles.delete}>{t("حذف", "Delete")}</Text>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}

function AppearancePanel({
  language,
  setLanguage,
  numberStyle,
  setNumberStyle,
  paletteId,
  setPaletteId,
  fontScale,
  setFontScale,
  brightness,
  setBrightness,
  t,
  scale,
  palette,
}: any) {
  return (
    <View>
      <Text style={styles.panelSection}>{t("اللغة", "Language")}</Text>
      <View style={styles.choices}>
        <Pressable
          onPress={() => setLanguage("ar")}
          style={[
            styles.choiceButton,
            language === "ar" && styles.choiceActive,
          ]}
        >
          <Text>العربية</Text>
        </Pressable>
        <Pressable
          onPress={() => setLanguage("en")}
          style={[
            styles.choiceButton,
            language === "en" && styles.choiceActive,
          ]}
        >
          <Text>English</Text>
        </Pressable>
      </View>
      <Text style={styles.panelSection}>
        {t("شكل الأرقام", "Number style")}
      </Text>
      <View style={styles.choices}>
        <Pressable
          onPress={() => setNumberStyle("arabic-indic")}
          style={[
            styles.choiceButton,
            numberStyle === "arabic-indic" && styles.choiceActive,
          ]}
        >
          <Text>{t("عربية هندية ١٢٣", "Arabic-Indic ١٢٣")}</Text>
        </Pressable>
        <Pressable
          onPress={() => setNumberStyle("western")}
          style={[
            styles.choiceButton,
            numberStyle === "western" && styles.choiceActive,
          ]}
        >
          <Text>{t("غربية 123", "Western 123")}</Text>
        </Pressable>
      </View>
      <Text style={styles.panelSection}>{t("حجم الخط", "Font size")}</Text>
      <View style={styles.choices}>
        {[0.9, 1, 1.15].map((value) => (
          <Pressable
            key={value}
            onPress={() => setFontScale(value)}
            style={[
              styles.choiceButton,
              fontScale === value && styles.choiceActive,
            ]}
          >
            <Text style={{ fontSize: 14 * value }}>
              {value === 0.9
                ? t("صغير", "Small")
                : value === 1
                  ? t("قياسي", "Standard")
                  : t("كبير", "Large")}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.panelSection}>{t("الإضاءة", "Brightness")}</Text>
      <View style={styles.choices}>
        {(
          [
            ["system", "تلقائي"],
            ["light", "فاتح"],
            ["dark", "داكن"],
          ] as [BrightnessMode, string][]
        ).map(([value, label]) => (
          <Pressable
            key={value}
            onPress={() => setBrightness(value)}
            style={[
              styles.choiceButton,
              brightness === value && styles.choiceActive,
            ]}
          >
            <Text>
              {t(
                label,
                value === "system"
                  ? "System"
                  : value === "light"
                    ? "Light"
                    : "Dark",
              )}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.paletteHeadingWrap}>
        <Text style={styles.panelSection}>{t("ألوان التطبيق", "App colors")}</Text>
        <Text style={styles.paletteHint}>{t("اختر مجموعة لتتغير ألوان الشاشات فورًا.", "Choose a palette to update the app colors instantly.")}</Text>
      </View>
      {APP_PALETTES.map((option) => {
        const selected = paletteId === option.id;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={t(option.nameAr, option.nameEn)}
            onPress={() => setPaletteId(option.id as PaletteId)}
            style={[styles.paletteCard, selected && styles.paletteCardSelected, selected && { borderColor: palette.primary }]}
          >
            <View style={styles.paletteCardHeader}>
              <Text style={styles.paletteName}>{t(option.nameAr, option.nameEn)}</Text>
              {selected && <Text style={[styles.paletteCheck, { color: palette.dark }]}>✓</Text>}
            </View>
            <View style={styles.paletteSwatches}>
              {[option.dark, option.primary, option.accent, option.background, option.surface].map((color, index) => (
                <View key={`${option.id}-${index}`} style={[styles.paletteSwatch, { backgroundColor: color }]} />
              ))}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
function CurrencyPanel({ items, onSelect, query, setQuery, t, isEn }: any) {
  return (
    <View>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t("ابحث بالاسم أو الرمز", "Search currency")}
        style={styles.input}
      />
      {items.map((item: any) => (
        <Pressable
          key={item.code}
          onPress={() => onSelect(item.code)}
          style={styles.currencyRow}
        >
          <Text style={styles.rowName}>
            {localizedCurrencyName(item.code, item.name, isEn ? "en" : "ar")}
          </Text>
          <Text style={styles.action}>
            {item.code} {item.symbol}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
function BackupPanel({ onBackup, onRestore, t }: {
  onBackup: () => Promise<boolean>;
  onRestore: () => Promise<boolean>;
  t: (ar: string, en: string) => string;
}) {
  const { palette } = useThemeContext();
  const [busy, setBusy] = useState(false);
  const [lockEnabled, setLockEnabledState] = useState(false);
  const [lockSupported, setLockSupported] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    void Promise.all([getLockEnabled(), canUseDeviceAuthentication()])
      .then(([enabled, supported]) => {
        setLockEnabledState(enabled);
        setLockSupported(supported);
      })
      .catch(() => setLockSupported(false));
  }, []);
  const toggleLock = async (enabled: boolean) => {
    try {
      if (!lockSupported) {
        Alert.alert(t("المصادقة غير متاحة", "Authentication unavailable"), t("فعّل قفل الشاشة أو بصمة الجهاز أولاً.", "Set up a device screen lock or biometric first."));
        return;
      }
      if (!(await nativeBridge.authenticate())) return;
      await setLockEnabled(enabled);
      setLockEnabledState(enabled);
    } catch (error) {
      Alert.alert(t("تعذر تحديث القفل", "Could not update app lock"), error instanceof Error ? error.message : String(error));
    }
  };
  const run = async (action: () => Promise<boolean>) => {
    if (busy) return;
    setBusy(true);
    try {
      const completed = await action();
      if (!completed) Alert.alert(t("لم تكتمل العملية", "Operation not completed"), t("لم يتم اختيار ملف أو حفظه؛ بقيت البيانات الحالية كما هي.", "No file was selected or saved; your current data remains unchanged."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.backupPanel}>
      {Platform.OS === "android" && (
        <View style={styles.switchRow}>
          <Text style={styles.rowName}>{t("قفل التطبيق بالبصمة أو قفل الجهاز", "Lock with biometrics or device credential")}</Text>
          <Switch value={lockEnabled} onValueChange={(value) => void toggleLock(value)} disabled={!lockSupported} trackColor={{ true: palette.primary }} />
        </View>
      )}
      <Text style={styles.panelSection}>{t("النسخ الاحتياطي", "Backup and restore")}</Text>
      <Pressable disabled={busy} onPress={() => void run(onBackup)} style={[styles.primary, styles.backupCreate, busy && { opacity: 0.6 }]}>
        <Text style={styles.primaryText}>{busy ? t("جارٍ العمل…", "Working…") : t("إنشاء نسخة احتياطية", "Create backup")}</Text>
      </Pressable>
      <Pressable disabled={busy} onPress={() => void run(onRestore)} style={[styles.primary, styles.backupRestore, busy && { opacity: 0.6 }]}>
        <Text style={styles.primaryText}>{t("استعادة نسخة قديمة", "Restore an older backup")}</Text>
      </Pressable>
      <Text style={styles.backupHint}>{t("تُحفظ النسخ بصيغة JSON عادية، ويمكن استعادتها مباشرة دون كلمة مرور.", "Backups are saved as readable JSON and can be restored directly without a password.")}</Text>
    </View>
  );
}

const styles = withAppPalette(StyleSheet.create({
  eyebrow: { color: "#303A34", fontWeight: "700", textAlign: "right" },
  title: {
    color: "#17212B",
    fontWeight: "800",
    textAlign: "right",
    marginTop: 4,
    marginBottom: 12,
  },
  help: {
    backgroundColor: "#F3EFE5",
    padding: 13,
    borderRadius: 18,
    alignItems: "flex-end",
    marginBottom: 12,
  },
  helpTitle: { color: "#303A34", fontWeight: "800" },
  helpText: {
    color: "#606961",
    textAlign: "right",
    lineHeight: 20,
    marginTop: 5,
  },
  grid: {
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 16,
    marginTop: 18,
  },
  settingTile: {
    width: "31%",
    alignItems: "center",
    gap: 5,
    paddingVertical: 2,
  },
  settingTileIconBox: {
    width: 88,
    height: 88,
    maxWidth: "100%",
    borderWidth: 2,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  settingTileLabel: {
    width: "100%",
    minHeight: 36,
    fontWeight: "800",
    textAlign: "center",
    lineHeight: 19,
  },
  paletteHeadingWrap: { marginTop: 6, marginBottom: 7 },
  paletteHint: { color: "#68756F", fontSize: 12, textAlign: "right", lineHeight: 18 },
  paletteCard: { width: "100%", minHeight: 72, justifyContent: "center", backgroundColor: "#F8F7F2", borderColor: "#E8E0D2", borderWidth: 1, borderRadius: 15, padding: 12, marginBottom: 8 },
  paletteCardSelected: { borderWidth: 2, backgroundColor: "#E4EEE8" },
  paletteCardHeader: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", marginBottom: 9 },
  paletteName: { color: "#17212B", fontSize: 13, fontWeight: "800", textAlign: "right", flex: 1 },
  paletteCheck: { fontSize: 17, fontWeight: "900", paddingHorizontal: 3 },
  paletteSwatches: { flexDirection: "row-reverse", gap: 7 },
  paletteSwatch: { height: 16, flex: 1, borderRadius: 6, borderWidth: 1, borderColor: "#E8E0D2" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,.38)",
    justifyContent: "flex-end",
  },
  modal: {
    backgroundColor: "#FBF8F1",
    maxHeight: "92%",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  modalTitle: { color: "#17212B", fontWeight: "800" },
  close: { color: "#303A34", fontWeight: "800" },
  panelSection: {
    color: "#17212B",
    fontSize: 16,
    fontWeight: "800",
    textAlign: "right",
    marginTop: 14,
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#F8F7F2",
    borderColor: "#DDE5EE",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 9,
    textAlign: "right",
    color: "#17212B",
  },
  primary: {
    backgroundColor: "#E4EEE8",
    borderWidth: 1,
    borderColor: "#CADDD3",
    borderRadius: 12,
    padding: 13,
    alignItems: "center",
    marginBottom: 9,
  },
  primaryText: { color: "#28352E", fontWeight: "800" },
  rowLine: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F8F7F2",
    padding: 11,
    borderRadius: 11,
    marginBottom: 6,
  },
  rowName: { flex: 1, color: "#17212B", fontWeight: "700", textAlign: "right" },
  inlineAction: { backgroundColor: "#D7F1ED", borderColor: "#9AD8CE", borderWidth: 1, borderRadius: 9, paddingVertical: 7, paddingHorizontal: 12 },
  action: { color: "#303A34", fontWeight: "900" },
  inlineDelete: { backgroundColor: "#FDECEC", borderColor: "#F4C5C5", borderWidth: 1, borderRadius: 9, paddingVertical: 7, paddingHorizontal: 12 },
  delete: { color: "#D95D55", fontWeight: "800" },
  choices: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  choiceButton: {
    backgroundColor: "#F2EFE7",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  choiceActive: {
    backgroundColor: "#D7F1ED",
    borderWidth: 1,
    borderColor: "#303A34",
  },
  dot: { width: 29, height: 29, borderRadius: 15 },
  dotActive: { borderWidth: 3, borderColor: "#17212B" },
  iconChoice: {
    width: 35,
    height: 35,
    borderRadius: 10,
    backgroundColor: "#F2EFE7",
    alignItems: "center",
    justifyContent: "center",
  },
  iconActive: {
    borderWidth: 1,
    borderColor: "#303A34",
    backgroundColor: "#D7F1ED",
  },
  currencyRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    backgroundColor: "#F8F7F2",
    padding: 12,
    borderRadius: 11,
    marginBottom: 6,
  },
  panelText: {
    color: "#68756F",
    textAlign: "right",
    lineHeight: 22,
    marginBottom: 15,
  },
  balancePreview: {
    color: "#303A34",
    fontSize: 24,
    fontWeight: "900",
    textAlign: "right",
    marginVertical: 14,
  },
  history: { color: "#68756F", textAlign: "right", marginTop: 8 },
  backupPanel: { paddingTop: 4, paddingBottom: 12 },
  backupCreate: { minHeight: 64, justifyContent: "center", borderRadius: 17, marginTop: 12 },
  backupRestore: { minHeight: 64, justifyContent: "center", borderRadius: 17, backgroundColor: "#E4EEE8", marginTop: 8 },
  backupHint: { color: "#68756F", textAlign: "right", lineHeight: 21, marginTop: 10 },
  switchRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F8F7F2",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  aboutName: {
    color: "#303A34",
    fontSize: 28,
    fontWeight: "900",
    textAlign: "right",
    marginBottom: 10,
  },
  versionCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginTop: 8,
  },
  versionLabel: { fontSize: 13, fontWeight: "700" },
  versionValue: { fontSize: 16, fontWeight: "900" },
  updateStatus: { textAlign: "right", lineHeight: 20, marginTop: 11 },
  updateNotes: { textAlign: "right", lineHeight: 20, marginTop: 8 },
  updateButton: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginTop: 14,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  installHint: { textAlign: "right", lineHeight: 19, marginTop: 9 },
}));
