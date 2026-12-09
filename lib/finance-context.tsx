import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  useCallback,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Alert, Platform, Share } from "react-native";
import { encryptBackupPayload, decryptBackupPayload, isEncryptedBackupPayload } from "./backup-crypto";
import { BACKUP_VERSION, isValidBackup } from "./backup-validation";
import { chooseEncryptedBackupFile, saveEncryptedBackupFile, writeEncryptedSafetyBackup } from "./backup-files";
import {
  calculateAccountBalances,
  calculateAccountBalancesByCurrency,
  calculateBalances,
  calculateCurrencyTotals,
} from "./finance-calculations";
import { DEFAULT_CURRENCY, findCurrency, type Currency } from "./currencies";
import { useAppPreferences } from "./app-preferences";
import { translate } from "./i18n";
import { formatDate, formatNumber } from "./number-format";

export type EntryType = "debit" | "credit" | "transfer";
export type Account = "cash" | "bank";
export type AccountKind = "cash" | "bank";
export type FinancialAccount = {
  id: string;
  name: string;
  kind: AccountKind;
  openingBalance: number;
  openingBalances?: Record<string, number>;
  createdAt: number;
};
export type FinancialEntry = {
  id: string;
  type: EntryType;
  amount: number;
  account: Account;
  accountId?: string;
  fromAccountId?: string;
  toAccountId?: string;
  note: string;
  date: string;
  category?: string;
  currencyCode?: string;
  createdAt: number;
};
export type ExpenseCategory = {
  id: string;
  name: string;
  color: string;
  icon: string;
};
export type YearRollover = {
  id: string;
  year: number;
  cashBalance: number;
  bankBalance: number;
  totalBalance: number;
  cashBalances?: Record<string, number>;
  bankBalances?: Record<string, number>;
  totalBalances?: Record<string, number>;
  createdAt: number;
};

export const DEFAULT_CATEGORIES: ExpenseCategory[] = [
  { id: "food", name: "طعام", color: "#0F9B8E", icon: "●" },
  { id: "transport", name: "مواصلات", color: "#3B82F6", icon: "◆" },
  { id: "bills", name: "فواتير", color: "#C88A16", icon: "▣" },
  { id: "shopping", name: "مشتريات", color: "#8B5CF6", icon: "✦" },
  { id: "health", name: "صحة", color: "#D95D55", icon: "★" },
  { id: "other", name: "أخرى", color: "#667085", icon: "◉" },
];

type FinanceContextValue = {
  entries: FinancialEntry[];
  accounts: FinancialAccount[];
  bankAccounts: FinancialAccount[];
  accountBalances: Record<string, number>;
  accountBalancesByCurrency: Record<string, Record<string, number>>;
  currencyTotals: Record<string, number>;
  openingCash: number;
  openingBank: number;
  cashBalance: number;
  bankBalance: number;
  totalBalance: number;
  loading: boolean;
  categories: ExpenseCategory[];
  addEntry: (entry: Omit<FinancialEntry, "id" | "createdAt">) => void;
  updateEntry: (
    id: string,
    patch: Partial<Omit<FinancialEntry, "id" | "createdAt">>,
  ) => void;
  deleteEntry: (id: string) => void;
  setOpeningBalances: (cash: number, bank: number) => void;
  addBankAccount: (name: string, openingBalance: number) => void;
  updateAccountOpeningBalance: (accountId: string, amount: number) => void;
  renameBankAccount: (accountId: string, name: string) => void;
  deleteBankAccount: (accountId: string) => boolean;
  transferBetweenAccounts: (
    fromAccountId: string,
    toAccountId: string,
    amount: number,
    note: string,
    date: string,
    currencyCode?: string,
  ) => void;
  exportEntries: (items?: FinancialEntry[]) => Promise<void>;
  createBackup: (password: string) => Promise<boolean>;
  restoreBackup: (password: string) => Promise<boolean>;
  getBackupPayload: () => string;
  restorePayload: (payload: string, safetyPassword: string) => Promise<boolean>;
  currency: Currency;
  setCurrency: (code: string) => void;
  addCategory: (name: string, color: string, icon: string) => void;
  deleteCategory: (categoryId: string) => boolean;
  yearlyRollovers: YearRollover[];
  rolloverYear: (year: number) => void;
};

const STORAGE_KEY = "masroofi-finance-v1";
const defaultBank = (): FinancialAccount => ({
  id: "bank",
  name: "البنك",
  kind: "bank",
  openingBalance: 0,
  openingBalances: {},
  createdAt: 0,
});
const defaultCash = (): FinancialAccount => ({
  id: "cash",
  name: "النقد",
  kind: "cash",
  openingBalance: 0,
  openingBalances: {},
  createdAt: 0,
});

function normalizeAccount(
  account: FinancialAccount,
  defaultCurrencyCode: string,
): FinancialAccount {
  const openingBalances = { ...(account.openingBalances ?? {}) };
  if (
    Object.keys(openingBalances).length === 0 &&
    Number.isFinite(account.openingBalance)
  )
    openingBalances[defaultCurrencyCode] = Number(account.openingBalance) || 0;
  return {
    ...account,
    openingBalance:
      typeof openingBalances[defaultCurrencyCode] === "number"
        ? openingBalances[defaultCurrencyCode]
        : Number(account.openingBalance) || 0,
    openingBalances,
  };
}

function normalizeEntry(
  entry: FinancialEntry,
  defaultCurrencyCode: string,
): FinancialEntry {
  return {
    ...entry,
    amount: Number(entry.amount),
    accountId: entry.accountId ?? (entry.account === "cash" ? "cash" : "bank"),
    currencyCode: entry.currencyCode ?? defaultCurrencyCode,
    category: entry.category ?? (entry.type === "credit" ? "other" : undefined),
  };
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isValidAmount(value: number) {
  return Number.isFinite(value) && value > 0;
}

function csvEscape(value: string | number) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function accountLabel(
  entry: FinancialEntry,
  accounts: FinancialAccount[],
  language: "ar" | "en",
) {
  if (entry.type === "transfer") {
    const from =
      accounts.find((account) => account.id === entry.fromAccountId)?.name ??
      translate("غير معروف", language, "Unknown");
    const to =
      accounts.find((account) => account.id === entry.toAccountId)?.name ??
      translate("غير معروف", language, "Unknown");
    return `${from} → ${to}`;
  }
  return (
    accounts.find(
      (account) => account.id === (entry.accountId ?? entry.account),
    )?.name ??
    (entry.account === "cash"
      ? translate("نقدي", language, "Cash")
      : translate("بنكي", language, "Bank"))
  );
}
const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const {
    language,
    numberStyle,
    updatedAt: preferencesUpdatedAt,
    applySyncedPreferences,
  } = useAppPreferences();
  const t = (ar: string, en?: string) => translate(ar, language, en);
  const [entries, setEntries] = useState<FinancialEntry[]>([]);
  const [accounts, setAccounts] = useState<FinancialAccount[]>([
    defaultCash(),
    defaultBank(),
  ]);
  const [categories, setCategories] =
    useState<ExpenseCategory[]>(DEFAULT_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [storageReady, setStorageReady] = useState(false);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const writeRevisionRef = useRef(0);
  const saveFailureNotifiedRef = useRef(false);
  const languageRef = useRef(language);
  languageRef.current = language;
  const [currencyCode, setCurrencyCode] = useState(DEFAULT_CURRENCY.code);
  const [yearlyRollovers, setYearlyRollovers] = useState<YearRollover[]>([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Partial<{
            entries: FinancialEntry[];
            accounts: FinancialAccount[];
            categories: ExpenseCategory[];
            currencyCode: string;
            openingCash: number;
            openingBank: number;
            yearlyRollovers: YearRollover[];
          }>;
          const legacyAccounts: FinancialAccount[] = [
            {
              id: "cash",
              name: "النقد",
              kind: "cash",
              openingBalance: Number(saved.openingCash) || 0,
              createdAt: 0,
            },
            { ...defaultBank(), openingBalance: Number(saved.openingBank) || 0 },
          ];
          const loadedCurrency = saved.currencyCode ?? DEFAULT_CURRENCY.code;
          setAccounts(
            (saved.accounts?.length ? saved.accounts : legacyAccounts).map(
              (account) => normalizeAccount(account, loadedCurrency),
            ),
          );
          setEntries(
            (saved.entries ?? []).map((entry) =>
              normalizeEntry(entry, loadedCurrency),
            ),
          );
          setCategories(
            saved.categories?.length ? saved.categories : DEFAULT_CATEGORIES,
          );
          setCurrencyCode(loadedCurrency);
          setYearlyRollovers(saved.yearlyRollovers ?? []);
        }
        if (active) setStorageReady(true);
      } catch (error) {
        if (active) {
          console.error("Masroofi: failed to load local financial data", error);
          Alert.alert(
            translate("تعذر تحميل البيانات", languageRef.current, "Could not load data"),
            translate(
              "لم يتم تحميل السجل المحلي، لذلك أوقفنا الحفظ التلقائي لحماية بياناتك من الاستبدال. أغلق التطبيق وافتحه مجددًا، وإذا استمرت المشكلة أنشئ نسخة احتياطية من أي مصدر متاح قبل المتابعة.",
              languageRef.current,
              "Your local ledger could not be loaded. Automatic saving has been paused to prevent overwriting your data. Restart the app; if the problem continues, make a backup from any available source before continuing.",
            ),
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading || !storageReady) return;

    const payload = JSON.stringify({
      entries,
      accounts,
      categories,
      currencyCode,
      yearlyRollovers,
    });
    const revision = ++writeRevisionRef.current;

    writeQueueRef.current = writeQueueRef.current
      .catch(() => undefined)
      .then(() => AsyncStorage.setItem(STORAGE_KEY, payload))
      .then(() => {
        if (revision === writeRevisionRef.current)
          saveFailureNotifiedRef.current = false;
      })
      .catch((error) => {
        console.error("Masroofi: failed to save local financial data", error);
        if (
          revision === writeRevisionRef.current &&
          !saveFailureNotifiedRef.current
        ) {
          saveFailureNotifiedRef.current = true;
          Alert.alert(
            translate("تعذر حفظ البيانات", language, "Could not save data"),
            translate(
              "لم يتم تأكيد حفظ آخر التعديلات على الجهاز. تحقق من مساحة التخزين وحاول مجددًا، وأنشئ نسخة احتياطية عند الإمكان.",
              language,
              "The latest changes could not be confirmed as saved. Check device storage and try again, and create a backup when possible.",
            ),
          );
        }
      });
  }, [
    entries,
    accounts,
    categories,
    currencyCode,
    yearlyRollovers,
    loading,
    storageReady,
    language,
  ]);

  const balanceAccounts = accounts.map(
    ({ id, kind, openingBalance, openingBalances }) => ({
      id,
      kind,
      openingBalance,
      openingBalances,
    }),
  );
  const accountBalancesByCurrency = useMemo(
    () =>
      calculateAccountBalancesByCurrency(
        entries,
        balanceAccounts,
        currencyCode,
      ),
    [entries, accounts, currencyCode],
  );
  const accountBalances = useMemo(
    () =>
      accountBalancesByCurrency[currencyCode] ??
      Object.fromEntries(accounts.map((account) => [account.id, 0])),
    [accountBalancesByCurrency, accounts, currencyCode],
  );
  const currencyTotals = useMemo(
    () => calculateCurrencyTotals(accountBalancesByCurrency),
    [accountBalancesByCurrency],
  );
  const cashBalance = accountBalances.cash ?? 0;
  const bankAccounts = accounts.filter((account) => account.kind === "bank");
  const bankBalance = bankAccounts.reduce(
    (sum, account) => sum + (accountBalances[account.id] ?? 0),
    0,
  );
  const totalBalance = cashBalance + bankBalance;

  const persistRestoredLedger = useCallback(async (
    restoredEntries: FinancialEntry[],
    restoredAccounts: FinancialAccount[],
    restoredCategories: ExpenseCategory[],
    restoredCurrencyCode: string,
    restoredYearlyRollovers: YearRollover[],
  ) => {
    const payload = JSON.stringify({
      entries: restoredEntries,
      accounts: restoredAccounts,
      categories: restoredCategories,
      currencyCode: restoredCurrencyCode,
      yearlyRollovers: restoredYearlyRollovers,
    });
    const write = writeQueueRef.current
      .catch(() => undefined)
      .then(() => AsyncStorage.setItem(STORAGE_KEY, payload));
    writeQueueRef.current = write;
    await write;
    setEntries(restoredEntries);
    setAccounts(restoredAccounts);
    setCategories(restoredCategories);
    setCurrencyCode(restoredCurrencyCode);
    setYearlyRollovers(restoredYearlyRollovers);
  }, []);

  const value = useMemo<FinanceContextValue>(
    () => ({
      entries,
      accounts,
      bankAccounts,
      accountBalances,
      accountBalancesByCurrency,
      currencyTotals,
      categories,
      currency: findCurrency(currencyCode),
      openingCash: accounts.find((a) => a.id === "cash")?.openingBalance ?? 0,
      openingBank: accounts.find((a) => a.id === "bank")?.openingBalance ?? 0,
      cashBalance,
      bankBalance,
      totalBalance,
      loading,
      addEntry: (entry) => {
        if (
          !isValidAmount(entry.amount) ||
          !entry.note.trim() ||
          !isValidDate(entry.date) ||
          !accounts.some(
            (account) => account.id === (entry.accountId ?? entry.account),
          )
        )
          return;
        setEntries((current) => [
          {
            ...entry,
            currencyCode: findCurrency(entry.currencyCode ?? currencyCode).code,
            id: `${Date.now()}-${Math.random()}`,
            createdAt: Date.now(),
          },
          ...current,
        ]);
      },
      updateEntry: (id, patch) =>
        setEntries((current) =>
          current.map((entry) =>
            entry.id === id &&
            isValidAmount(patch.amount ?? entry.amount) &&
            Boolean((patch.note ?? entry.note).trim()) &&
            isValidDate(patch.date ?? entry.date)
              ? { ...entry, ...patch, amount: patch.amount ?? entry.amount }
              : entry,
          ),
        ),
      deleteEntry: (id) =>
        setEntries((current) => current.filter((entry) => entry.id !== id)),
      setOpeningBalances: (cash, bank) =>
        setAccounts((current) =>
          current.map((account) =>
            account.id === "cash"
              ? {
                  ...account,
                  openingBalance:
                    currencyCode === DEFAULT_CURRENCY.code
                      ? Math.max(0, Number.isFinite(cash) ? cash : 0)
                      : account.openingBalance,
                  openingBalances: {
                    ...(account.openingBalances ?? {}),
                    [currencyCode]: Math.max(
                      0,
                      Number.isFinite(cash) ? cash : 0,
                    ),
                  },
                }
              : account.id === "bank"
                ? {
                    ...account,
                    openingBalance:
                      currencyCode === DEFAULT_CURRENCY.code
                        ? Math.max(0, Number.isFinite(bank) ? bank : 0)
                        : account.openingBalance,
                    openingBalances: {
                      ...(account.openingBalances ?? {}),
                      [currencyCode]: Math.max(
                        0,
                        Number.isFinite(bank) ? bank : 0,
                      ),
                    },
                  }
                : account,
          ),
        ),
      addBankAccount: (name, openingBalance) => {
        const cleanName = name.trim();
        if (
          !cleanName ||
          !Number.isFinite(openingBalance) ||
          openingBalance < 0
        )
          return;
        setAccounts((current) => [
          ...current,
          {
            id: `bank-${Date.now()}`,
            name: cleanName,
            kind: "bank",
            openingBalance,
            openingBalances: { [currencyCode]: openingBalance },
            createdAt: Date.now(),
          },
        ]);
      },
      updateAccountOpeningBalance: (accountId, amount) =>
        setAccounts((current) =>
          current.map((account) =>
            account.id === accountId
              ? {
                  ...account,
                  openingBalance:
                    currencyCode === DEFAULT_CURRENCY.code
                      ? Math.max(0, amount)
                      : account.openingBalance,
                  openingBalances: {
                    ...(account.openingBalances ?? {}),
                    [currencyCode]: Math.max(0, amount),
                  },
                }
              : account,
          ),
        ),
      renameBankAccount: (accountId, name) => {
        const cleanName = name.trim();
        if (!cleanName) return;
        setAccounts((current) =>
          current.map((account) =>
            account.id === accountId && account.kind === "bank"
              ? { ...account, name: cleanName }
              : account,
          ),
        );
      },
      deleteBankAccount: (accountId) => {
        if (
          accountId === "bank" ||
          entries.some(
            (entry) =>
              entry.accountId === accountId ||
              entry.fromAccountId === accountId ||
              entry.toAccountId === accountId,
          )
        )
          return false;
        setAccounts((current) =>
          current.filter((account) => account.id !== accountId),
        );
        return true;
      },
      transferBetweenAccounts: (
        fromAccountId,
        toAccountId,
        amount,
        note,
        date,
        transferCurrencyCode = currencyCode,
      ) => {
        const sourceBalance =
          accountBalancesByCurrency[transferCurrencyCode]?.[fromAccountId] ?? 0;
        if (
          fromAccountId === toAccountId ||
          !isValidAmount(amount) ||
          amount > sourceBalance ||
          !note.trim() ||
          !isValidDate(date) ||
          !accounts.some((account) => account.id === fromAccountId) ||
          !accounts.some((account) => account.id === toAccountId)
        )
          return;
        setEntries((current) => [
          {
            id: `${Date.now()}-${Math.random()}`,
            type: "transfer",
            amount,
            account:
              accounts.find((account) => account.id === fromAccountId)?.kind ??
              "cash",
            accountId: fromAccountId,
            fromAccountId,
            toAccountId,
            note: note.trim(),
            date,
            currencyCode: findCurrency(transferCurrencyCode).code,
            createdAt: Date.now(),
          },
          ...current,
        ]);
      },
      setCurrency: (code) => setCurrencyCode(findCurrency(code).code),
      addCategory: (name, color, icon) => {
        const cleanName = name.trim();
        if (
          !cleanName ||
          !color ||
          !icon ||
          categories.some((category) => category.name === cleanName)
        )
          return;
        setCategories((current) => [
          ...current,
          { id: `category-${Date.now()}`, name: cleanName, color, icon },
        ]);
      },
      deleteCategory: (categoryId) => {
        if (
          DEFAULT_CATEGORIES.some((category) => category.id === categoryId) ||
          entries.some((entry) => entry.category === categoryId)
        )
          return false;
        setCategories((current) =>
          current.filter((category) => category.id !== categoryId),
        );
        return true;
      },
      yearlyRollovers,
      rolloverYear: (year) => {
        if (yearlyRollovers.some((item) => item.year === year)) return;
        setYearlyRollovers((current) => [
          ...current,
          {
            id: `rollover-${year}`,
            year,
            cashBalance,
            bankBalance,
            totalBalance,
            cashBalances: Object.fromEntries(
              Object.entries(accountBalancesByCurrency).map(
                ([code, balances]) => [code, balances.cash ?? 0],
              ),
            ),
            bankBalances: Object.fromEntries(
              Object.entries(accountBalancesByCurrency).map(
                ([code, balances]) => [
                  code,
                  Object.entries(balances)
                    .filter(([id]) => id !== "cash")
                    .reduce((sum, [, amount]) => sum + amount, 0),
                ],
              ),
            ),
            totalBalances: { ...currencyTotals },
            createdAt: Date.now(),
          },
        ]);
      },
      exportEntries: async (items = entries) => {
        const header = (
          language === "en"
            ? [
                "Date",
                "Type",
                "Account",
                "Currency",
                "Category",
                "Description",
                "Amount",
              ]
            : [
                "التاريخ",
                "النوع",
                "الحساب",
                "العملة",
                "التصنيف",
                "البيان",
                "المبلغ",
              ]
        )
          .map(csvEscape)
          .join(",");
        const rows = items.map((entry) =>
          [
            entry.date,
            entry.type === "debit"
              ? t("مدين", "Debit")
              : entry.type === "credit"
                ? t("دائن", "Credit")
                : t("تحويل", "Transfer"),
            accountLabel(entry, accounts, language),
            entry.currencyCode ?? currencyCode,
            categories.find((category) => category.id === entry.category)
              ?.name ?? "-",
            entry.note,
            formatNumber(entry.amount, "en", "western"),
          ]
            .map(csvEscape)
            .join(","),
        );
        await Share.share({
          title: t("سجل مصروفي", "Masroofi ledger"),
          message: [header, ...rows].join("\n"),
        });
      },
      getBackupPayload: () =>
        JSON.stringify({
          schemaVersion: BACKUP_VERSION,
          exportedAt: new Date().toISOString(),
          entries,
          accounts,
          categories,
          currencyCode,
          yearlyRollovers,
          preferences: {
            language,
            numberStyle,
            updatedAt: preferencesUpdatedAt,
          },
        }),
      restorePayload: async (text, safetyPassword) => {
        try {
          const parsed = JSON.parse(text) as unknown;
          if (!isValidBackup(parsed)) return false;
          const backup = parsed as {
            entries: FinancialEntry[];
            accounts: FinancialAccount[];
            categories?: ExpenseCategory[];
            currencyCode?: string;
            yearlyRollovers?: YearRollover[];
            preferences?: { language?: "ar" | "en"; numberStyle?: "arabic-indic" | "western"; updatedAt?: number };
          };
          const restoredCurrency = backup.currencyCode ?? DEFAULT_CURRENCY.code;
          const current = JSON.stringify({
            schemaVersion: BACKUP_VERSION,
            exportedAt: new Date().toISOString(),
            entries,
            accounts,
            categories,
            currencyCode,
            yearlyRollovers,
            preferences: { language, numberStyle, updatedAt: preferencesUpdatedAt },
          });
          await writeEncryptedSafetyBackup(await encryptBackupPayload(current, safetyPassword));
          await persistRestoredLedger(
            backup.entries.map((entry) => normalizeEntry(entry, restoredCurrency)),
            backup.accounts.map((account) => normalizeAccount(account, restoredCurrency)),
            backup.categories?.length ? backup.categories : DEFAULT_CATEGORIES,
            restoredCurrency,
            backup.yearlyRollovers ?? [],
          );
          if (backup.preferences) {
            applySyncedPreferences(
              backup.preferences.language ?? language,
              backup.preferences.numberStyle ?? numberStyle,
              backup.preferences.updatedAt ?? Date.now(),
            );
          }
          return true;
        } catch {
          return false;
        }
      },
      createBackup: async (password) => {
        const payload = JSON.stringify({
          schemaVersion: BACKUP_VERSION,
          exportedAt: new Date().toISOString(),
          entries,
          accounts,
          categories,
          currencyCode,
          yearlyRollovers,
          preferences: { language, numberStyle, updatedAt: preferencesUpdatedAt },
        }, null, 2);
        try {
          const encrypted = await encryptBackupPayload(payload, password);
          const fileName = `masroofi-backup-${new Date().toISOString().slice(0, 10)}.json`;
          const saved = await saveEncryptedBackupFile(encrypted, fileName);
          if (saved) {
            Alert.alert(t("تم إنشاء النسخة", "Backup created"), t("حُفظت نسخة مشفرة بكلمة المرور التي اخترتها.", "An encrypted backup was saved using your password."));
          }
          return saved;
        } catch (error) {
          Alert.alert(
            t("تعذر إنشاء النسخة", "Backup failed"),
            error instanceof Error ? error.message : String(error),
          );
          return false;
        }
      },
      restoreBackup: async (password) => {
        try {
          const encrypted = await chooseEncryptedBackupFile();
          if (!encrypted) return false;
          const wasEncrypted = isEncryptedBackupPayload(encrypted);
          const text = await decryptBackupPayload(encrypted, password);
          const parsed = JSON.parse(text) as unknown;
          if (!isValidBackup(parsed)) throw new Error(t("ملف النسخة غير صالح أو غير متوافق.", "The backup file is invalid or unsupported."));
          return await new Promise<boolean>((resolve) => {
            const restoreWarning = wasEncrypted
              ? t("سيطلب مصروفي اختيار مكان لحفظ نسخة أمان مشفرة قبل الاستبدال. إذا ألغيت الحفظ فلن تتغير البيانات الحالية.", "Masroofi will ask where to save an encrypted safety copy before replacing data. Canceling the save leaves current data unchanged.")
              : t("هذا ملف JSON قديم غير مشفر. كلمة المرور التي أدخلتها ستُستخدم لتشفير نسخة الأمان فقط؛ بيانات الملف نفسه غير محمية.", "This is an older unencrypted JSON file. The password you entered protects only the safety copy; the selected file itself is not encrypted.");
            Alert.alert(
              t("استبدال البيانات الحالية؟", "Replace current data?"),
              restoreWarning,
              [
                { text: t("إلغاء", "Cancel"), style: "cancel", onPress: () => resolve(false) },
                {
                  text: t("استعادة", "Restore"),
                  style: "destructive",
                  onPress: () => {
                    void (async () => {
                      try {
                        const current = JSON.stringify({
                          schemaVersion: BACKUP_VERSION,
                          exportedAt: new Date().toISOString(),
                          entries,
                          accounts,
                          categories,
                          currencyCode,
                          yearlyRollovers,
                          preferences: { language, numberStyle, updatedAt: preferencesUpdatedAt },
                        });
                        await writeEncryptedSafetyBackup(await encryptBackupPayload(current, password));
                        const backup = parsed as {
                          entries: FinancialEntry[];
                          accounts: FinancialAccount[];
                          categories?: ExpenseCategory[];
                          currencyCode?: string;
                          yearlyRollovers?: YearRollover[];
                          preferences?: { language?: "ar" | "en"; numberStyle?: "arabic-indic" | "western"; updatedAt?: number };
                        };
                        const restoredCurrency = backup.currencyCode ?? DEFAULT_CURRENCY.code;
                        await persistRestoredLedger(
                          backup.entries.map((entry) => normalizeEntry(entry, restoredCurrency)),
                          backup.accounts.map((account) => normalizeAccount(account, restoredCurrency)),
                          backup.categories?.length ? backup.categories : DEFAULT_CATEGORIES,
                          restoredCurrency,
                          backup.yearlyRollovers ?? [],
                        );
                        if (backup.preferences) {
                          applySyncedPreferences(
                            backup.preferences.language ?? language,
                            backup.preferences.numberStyle ?? numberStyle,
                            backup.preferences.updatedAt ?? Date.now(),
                          );
                        }
                        Alert.alert(t("تمت الاستعادة", "Restore complete"), wasEncrypted
                          ? t("أُعيد تحميل البيانات من النسخة المشفرة.", "Data was restored from the encrypted backup.")
                          : t("أُعيد تحميل البيانات من نسخة JSON القديمة غير المشفرة.", "Data was restored from the older unencrypted JSON backup."));
                        resolve(true);
                      } catch (error) {
                        Alert.alert(t("تعذرت الاستعادة", "Restore failed"), error instanceof Error ? error.message : String(error));
                        resolve(false);
                      }
                    })();
                  },
                },
              ],
              { cancelable: false },
            );
          });
        } catch (error) {
          Alert.alert(t("تعذرت قراءة النسخة", "Could not read backup"), error instanceof Error ? error.message : String(error));
          return false;
        }
      },
    }),
    [
      entries,
      accounts,
      bankAccounts,
      accountBalances,
      accountBalancesByCurrency,
      currencyTotals,
      categories,
      cashBalance,
      bankBalance,
      totalBalance,
      loading,
      currencyCode,
      yearlyRollovers,
      language,
      numberStyle,
      preferencesUpdatedAt,
      applySyncedPreferences,
      persistRestoredLedger,
    ],
  );

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context)
    throw new Error("useFinance must be used inside FinanceProvider");
  return context;
}
export { formatNumber } from "./number-format";
export function formatMoney(
  value: number,
  symbol = "د.أ",
  language: "ar" | "en" = "ar",
  numberStyle: "arabic-indic" | "western" = language === "ar"
    ? "arabic-indic"
    : "western",
) {
  return `${formatNumber(value, language, numberStyle)} ${symbol}`;
}
export function typeLabel(type: EntryType) {
  return type === "debit" ? "مدين" : type === "credit" ? "دائن" : "تحويل";
}
export { calculateBalances };
