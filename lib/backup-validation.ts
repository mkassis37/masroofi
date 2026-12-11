import { findCurrency } from "./currencies";
import type {
  ExpenseCategory,
  FinancialAccount,
  FinancialEntry,
  YearRollover,
} from "./finance-context";

export const BACKUP_VERSION = 2;

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isValidBalanceMap(value: unknown): boolean {
  if (value === undefined) return true;
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  return Object.entries(value).every(([code, amount]) =>
    findCurrency(code).code === code && typeof amount === "number" && Number.isFinite(amount),
  );
}

export function isValidBackup(value: unknown): value is {
  entries: FinancialEntry[];
  accounts: FinancialAccount[];
  categories?: ExpenseCategory[];
  currencyCode?: string;
  yearlyRollovers?: YearRollover[];
  preferences?: {
    language?: "ar" | "en";
    numberStyle?: "arabic-indic" | "western";
    updatedAt?: number;
  };
} {
  if (!value || typeof value !== "object") return false;
  const candidate = value as {
    schemaVersion?: unknown;
    entries?: unknown;
    accounts?: unknown;
    categories?: unknown;
    currencyCode?: unknown;
    yearlyRollovers?: unknown;
    preferences?: unknown;
  };
  if (!Array.isArray(candidate.entries) || !Array.isArray(candidate.accounts)) return false;
  if (candidate.schemaVersion !== undefined && ![1, BACKUP_VERSION].includes(Number(candidate.schemaVersion))) return false;
  if (candidate.categories !== undefined && !Array.isArray(candidate.categories)) return false;
  if (candidate.yearlyRollovers !== undefined && !Array.isArray(candidate.yearlyRollovers)) return false;
  if (candidate.preferences !== undefined) {
    if (typeof candidate.preferences !== "object" || candidate.preferences === null || Array.isArray(candidate.preferences)) return false;
    const preferences = candidate.preferences as Record<string, unknown>;
    if (preferences.language !== undefined && !["ar", "en"].includes(String(preferences.language))) return false;
    if (preferences.numberStyle !== undefined && !["arabic-indic", "western"].includes(String(preferences.numberStyle))) return false;
    if (preferences.updatedAt !== undefined && (typeof preferences.updatedAt !== "number" || !Number.isFinite(preferences.updatedAt))) return false;
  }
  if (candidate.currencyCode !== undefined &&
      (typeof candidate.currencyCode !== "string" || !candidate.currencyCode.trim())) return false;

  const accountIds = new Set(candidate.accounts.map((account) => (account as Partial<FinancialAccount>)?.id));
  if (accountIds.size !== candidate.accounts.length || accountIds.has(undefined)) return false;
  if (!accountIds.has("cash") || !accountIds.has("bank")) return false;
  const categoryIds = Array.isArray(candidate.categories)
    ? new Set(candidate.categories.map((category) => (category as Partial<ExpenseCategory> | null)?.id))
    : null;

  const entryIds = new Set(candidate.entries.map((entry) => (entry as Partial<FinancialEntry>)?.id));
  if (entryIds.size !== candidate.entries.length || entryIds.has(undefined)) return false;
  if (candidate.currencyCode && findCurrency(candidate.currencyCode).code !== candidate.currencyCode) return false;

  return (
    candidate.entries.every((entry) => {
      if (!entry || typeof entry !== "object") return false;
      const item = entry as Partial<FinancialEntry>;
      return (
        typeof item.id === "string" &&
        ["debit", "credit", "transfer"].includes(item.type ?? "") &&
        Number.isFinite(Number(item.amount)) &&
        Number(item.amount) > 0 &&
        typeof item.note === "string" &&
        isValidDate(item.date ?? "") &&
        (item.createdAt === undefined || (typeof item.createdAt === "number" && Number.isFinite(item.createdAt))) &&
        (item.category === undefined || typeof item.category === "string" &&
          (!categoryIds || categoryIds.has(item.category))) &&
        (item.currencyCode === undefined ||
          (typeof item.currencyCode === "string" && findCurrency(item.currencyCode).code === item.currencyCode)) &&
        (item.type === "transfer"
          ? typeof item.fromAccountId === "string" &&
            typeof item.toAccountId === "string" &&
            item.fromAccountId !== item.toAccountId &&
            accountIds.has(item.fromAccountId) && accountIds.has(item.toAccountId)
          : accountIds.has(item.accountId ?? (item.account === "cash" ? "cash" : item.account === "bank" ? "bank" : undefined)))
      );
    }) &&
    candidate.accounts.every((account) => {
      if (!account || typeof account !== "object") return false;
      const item = account as Partial<FinancialAccount>;
      return (
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        ["cash", "bank"].includes(item.kind ?? "") &&
        (item.id !== "cash" || item.kind === "cash") &&
        (item.id !== "bank" || item.kind === "bank") &&
        Number.isFinite(Number(item.openingBalance)) &&
        isValidBalanceMap(item.openingBalances)
      );
    }) &&
    (candidate.categories === undefined || candidate.categories.every((category) => {
      if (!category || typeof category !== "object") return false;
      const item = category as Partial<ExpenseCategory>;
      return typeof item.id === "string" && typeof item.name === "string" &&
        typeof item.color === "string" && (item.icon === undefined || typeof item.icon === "string");
    })) &&
    (candidate.yearlyRollovers === undefined || candidate.yearlyRollovers.every((rollover) => {
      if (!rollover || typeof rollover !== "object") return false;
      const item = rollover as Partial<YearRollover>;
      return typeof item.id === "string" && typeof item.year === "number" && Number.isInteger(item.year) &&
        typeof item.cashBalance === "number" && Number.isFinite(item.cashBalance) &&
        typeof item.bankBalance === "number" && Number.isFinite(item.bankBalance) &&
        typeof item.totalBalance === "number" && Number.isFinite(item.totalBalance) &&
        typeof item.createdAt === "number" && Number.isFinite(item.createdAt) &&
        isValidBalanceMap(item.cashBalances) &&
        isValidBalanceMap(item.bankBalances) &&
        isValidBalanceMap(item.totalBalances);
    }))
  );
}
