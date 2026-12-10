import { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import {
  useFinance,
  formatMoney,
  type EntryType,
  type FinancialEntry,
} from "@/lib/finance-context";
import { generateAndSharePdf } from "@/lib/pdf-reports";
import { findCurrency } from "@/lib/currencies";
import { CurrencyDropdown } from "@/components/currency-dropdown";
import { DatePickerField } from "@/components/date-picker-field";
import { useI18n } from "@/lib/i18n";
import { useAppPreferences } from "@/lib/app-preferences";
import { formatDate } from "@/lib/number-format";

function EditEntryModal({
  entry,
  onClose,
}: {
  entry: FinancialEntry | null;
  onClose: () => void;
}) {
  const { updateEntry, categories, accounts } = useFinance();
  const { t } = useI18n();
  const [amount, setAmount] = useState(entry ? String(entry.amount) : "");
  const [note, setNote] = useState(entry?.note ?? "");
  const [date, setDate] = useState(entry?.date ?? "");
  const [type, setType] = useState<EntryType>(entry?.type ?? "debit");
  const [category, setCategory] = useState(entry?.category ?? "other");
  const [accountId, setAccountId] = useState(
    entry?.accountId ?? (entry?.account === "bank" ? "bank" : "cash"),
  );
  const [fromId, setFromId] = useState(entry?.fromAccountId ?? "cash");
  const [toId, setToId] = useState(entry?.toAccountId ?? "bank");
  if (!entry) return null;
  const save = () => {
    const value = Number(amount.replace(",", "."));
    if (!Number.isFinite(value) || value <= 0)
      return Alert.alert(t("المبلغ غير صحيح"), t("اكتب مبلغًا أكبر من صفر."));
    if (!note.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date))
      return Alert.alert(
        t("بيانات غير مكتملة"),
        t("أكمل البيان والتاريخ بصيغة YYYY-MM-DD."),
      );
    if (entry.type === "transfer") {
      if (fromId === toId)
        return Alert.alert(
          t("اختر حسابين مختلفين"),
          t("حساب المصدر والوجهة يجب أن يكونا مختلفين."),
        );
      updateEntry(entry.id, {
        amount: value,
        note: note.trim(),
        date,
        accountId: fromId,
        account:
          accounts.find((account) => account.id === fromId)?.kind ?? "cash",
        fromAccountId: fromId,
        toAccountId: toId,
      });
    } else {
      updateEntry(entry.id, {
        type,
        amount: value,
        note: note.trim(),
        date,
        accountId,
        account:
          accounts.find((account) => account.id === accountId)?.kind ?? "cash",
        category: type === "credit" ? category : undefined,
      });
    }
    onClose();
  };
  return (
    <Modal
      visible={Boolean(entry)}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={styles.modalContent}
          >
            <View style={styles.modal}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {entry.type === "transfer"
                    ? t("تعديل التحويل بين الحسابات")
                    : t("تعديل العملية")}
                </Text>
                <Pressable onPress={onClose}>
                  <Text style={styles.close}>{t("إغلاق")}</Text>
                </Pressable>
              </View>
              {entry.type !== "transfer" && (
                <>
                  <Text style={styles.label}>{t("نوع العملية")}</Text>
                  <View style={styles.typeWrap}>
                    {(
                      [
                        ["debit", t("مدين · دخل")],
                        ["credit", t("دائن · مصروف")],
                      ] as const
                    ).map(([value, label]) => (
                      <Pressable
                        key={value}
                        onPress={() => setType(value)}
                        style={[
                          styles.typeChoice,
                          type === value && styles.typeChoiceActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.typeText,
                            type === value && styles.typeTextActive,
                          ]}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text style={styles.label}>{t("نوع الحساب")}</Text>
                  <View style={styles.accountWrap}>
                    {accounts.map((account) => (
                      <Pressable
                        key={`edit-account-${account.id}`}
                        onPress={() => setAccountId(account.id)}
                        style={[
                          styles.account,
                          accountId === account.id && styles.accountActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.accountText,
                            accountId === account.id &&
                              styles.accountTextActive,
                          ]}
                        >
                          {account.name} ·{" "}
                          {account.kind === "cash"
                            ? t("نقدي", "Cash")
                            : t("بنك", "Bank")}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
              {entry.type === "transfer" && (
                <>
                  <Text style={styles.label}>{t("من الحساب")}</Text>
                  <View style={styles.accountWrap}>
                    {accounts.map((account) => (
                      <Pressable
                        key={`edit-from-${account.id}`}
                        onPress={() => setFromId(account.id)}
                        style={[
                          styles.account,
                          fromId === account.id && styles.accountActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.accountText,
                            fromId === account.id && styles.accountTextActive,
                          ]}
                        >
                          {account.name} ·{" "}
                          {account.kind === "cash"
                            ? t("نقدي", "Cash")
                            : t("بنك", "Bank")}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text style={styles.label}>{t("إلى الحساب")}</Text>
                  <View style={styles.accountWrap}>
                    {accounts.map((account) => (
                      <Pressable
                        key={`edit-to-${account.id}`}
                        onPress={() => setToId(account.id)}
                        style={[
                          styles.account,
                          toId === account.id && styles.accountActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.accountText,
                            toId === account.id && styles.accountTextActive,
                          ]}
                        >
                          {account.name} ·{" "}
                          {account.kind === "cash"
                            ? t("نقدي", "Cash")
                            : t("بنك", "Bank")}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
              <Text style={styles.label}>{t("المبلغ")}</Text>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                style={styles.input}
              />
              <Text style={styles.label}>{t("البيان")}</Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                style={styles.input}
              />
              <DatePickerField
                label={t("التاريخ")}
                value={date}
                onChange={setDate}
              />
              {type === "credit" && (
                <>
                  <Text style={styles.label}>{t("التصنيف")}</Text>
                  <View style={styles.categoryWrap}>
                    {categories.map((item) => (
                      <Pressable
                        key={item.id}
                        onPress={() => setCategory(item.id)}
                        style={[
                          styles.category,
                          category === item.id && {
                            backgroundColor: item.color,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.categoryText,
                            category === item.id && { color: "#FFF" },
                          ]}
                        >
                          {item.name}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
              <Pressable onPress={save} style={styles.primary}>
                <Text style={styles.primaryText}>{t("حفظ التعديل")}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export default function EntriesScreen() {
  const {
    entries,
    deleteEntry,
    exportEntries,
    accounts,
    categories,
    currency,
  } = useFinance();
  const { t, language, numberStyle } = useI18n();
  const { ledgerSortDirection, setLedgerSortDirection } = useAppPreferences();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | EntryType>("all");
  const [currencyFilter, setCurrencyFilter] = useState("all");
  const [accountFilter, setAccountFilter] = useState<"all" | "cash" | "bank">(
    "all",
  );
  const [bankFilter, setBankFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editing, setEditing] = useState<FinancialEntry | null>(null);
  const filtered = useMemo(
    () =>
      entries
        .filter((entry) => {
          const account = accounts.find(
            (item) => item.id === (entry.accountId ?? entry.account),
          );
          const transferMatches =
            entry.type === "transfer"
              ? accounts.some(
                  (item) =>
                    (item.id === entry.fromAccountId ||
                      item.id === entry.toAccountId) &&
                    (item.kind === accountFilter || item.id === bankFilter),
                )
              : account?.kind === accountFilter;
          return (
            (filter === "all" || entry.type === filter) &&
            (currencyFilter === "all" ||
              (entry.currencyCode ?? currency.code) === currencyFilter) &&
            (accountFilter === "all" || transferMatches) &&
            (bankFilter === "all" ||
              (entry.type === "transfer"
                ? entry.fromAccountId === bankFilter ||
                  entry.toAccountId === bankFilter
                : account?.id === bankFilter)) &&
            `${entry.note} ${entry.date} ${entry.category ?? ""} ${entry.currencyCode ?? currency.code}`
              .toLocaleLowerCase()
              .includes(query.toLocaleLowerCase())
          );
        })
        .sort((left, right) => {
          const result =
            right.date.localeCompare(left.date) ||
            right.createdAt - left.createdAt;
          return ledgerSortDirection === "desc" ? result : -result;
        }),
    [
      entries,
      accounts,
      filter,
      currencyFilter,
      accountFilter,
      bankFilter,
      currency.code,
      query,
      ledgerSortDirection,
    ],
  );
  const remove = (id: string) =>
    Alert.alert(t("حذف العملية؟"), t("لن يمكن التراجع عن هذا الإجراء."), [
      { text: t("إلغاء", "Cancel"), style: "cancel" },
      {
        text: t("حذف", "Delete"),
        style: "destructive",
        onPress: () => deleteEntry(id),
      },
    ]);
  const toggleSelected = (id: string) =>
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  const exportSelected = () =>
    generateAndSharePdf(
      t("تقرير العمليات المحددة", "Selected transactions report"),
      `${t("عدد العمليات", "Transactions")}: ${selectedIds.length}`,
      entries.filter((entry) => selectedIds.includes(entry.id)),
      currency.symbol,
      language,
      numberStyle,
    );
  return (
    <ScreenContainer className="px-5 pt-5">
      <FlatList
        style={styles.list}
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View>
                  <View style={styles.header}>
                    <Text style={styles.eyebrow}>{t("السجل المالي")}</Text>
                    <Text style={styles.title}>{t("الدفتر")}</Text>
                  </View>
                  <View style={styles.entryCounter}>
                    <View>
                      <Text style={styles.counterLabel}>{t("العمليات الظاهرة", "Visible transactions")}</Text>
                      <Text style={styles.counterSub}>{t("من إجمالي السجل", "From your full ledger")}</Text>
                    </View>
                    <Text style={styles.counterValue}>{filtered.length} <Text style={styles.counterTotal}>/ {entries.length}</Text></Text>
                  </View>
                  <View style={styles.searchWrap}>
                    <TextInput
                      value={query}
                      onChangeText={setQuery}
                      placeholder={t("ابحث عن البيان أو التاريخ")}
                      placeholderTextColor="#98A2B3"
                      style={styles.search}
                      accessibilityLabel={t("البحث عن البيان")}
                    />
                    <Pressable onPress={() => setQuery("")} style={styles.clear}>
                      <Text style={styles.clearText}>{t("مسح")}</Text>
                    </Pressable>
                  </View>
                  <View style={styles.filters}>
                    {(
                      [
                        ["all", t("الكل", "All")],
                        ["debit", t("مدين", "Debit")],
                        ["credit", t("دائن", "Credit")],
                        ["transfer", t("تحويل", "Transfer")],
                      ] as const
                    ).map(([value, label]) => (
                      <Pressable
                        key={value}
                        onPress={() => setFilter(value)}
                        style={[styles.filter, filter === value && styles.filterActive]}
                      >
                        <Text
                          style={[
                            styles.filterText,
                            filter === value && styles.filterTextActive,
                          ]}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={styles.filters}>
                    {(
                      [
                        ["all", t("كل الحسابات", "All accounts")],
                        ["cash", t("نقدي", "Cash")],
                        ["bank", t("بنك", "Bank")],
                      ] as const
                    ).map(([value, label]) => (
                      <Pressable
                        key={value}
                        onPress={() => setAccountFilter(value)}
                        style={[
                          styles.filter,
                          accountFilter === value && styles.filterActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterText,
                            accountFilter === value && styles.filterTextActive,
                          ]}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={styles.bankFilterRow}>
                    <Text style={styles.sortLabel}>{t("البنك", "Bank")}</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.bankChoices}
                    >
                      {[
                        ["all", t("كل البنوك", "All banks")],
                        ...accounts
                          .filter((item) => item.kind === "bank")
                          .map((item) => [item.id, item.name] as const),
                      ].map(([value, label]) => (
                        <Pressable
                          key={value}
                          onPress={() => setBankFilter(value)}
                          style={[
                            styles.bankChoice,
                            bankFilter === value && styles.filterActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.filterText,
                              bankFilter === value && styles.filterTextActive,
                            ]}
                          >
                            {label}
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                  <View style={styles.sortRow}>
                    <Text style={styles.sortLabel}>{t("ترتيب التاريخ", "Date order")}</Text>
                    <Pressable
                      onPress={() =>
                        setLedgerSortDirection(
                          ledgerSortDirection === "desc" ? "asc" : "desc",
                        )
                      }
                      style={styles.sortButton}
                    >
                      <Text style={styles.sortButtonText}>
                        {ledgerSortDirection === "desc"
                          ? t("الأحدث أولًا", "Newest first")
                          : t("الأقدم أولًا", "Oldest first")}
                      </Text>
                    </Pressable>
                  </View>
                  <CurrencyDropdown
                    value={currencyFilter}
                    onChange={setCurrencyFilter}
                    allowAll
                    label={t("تصفية حسب العملة")}
                  />
                  <View style={styles.actionsRow}>
                    <Pressable
                      onPress={() => exportEntries(filtered)}
                      style={styles.action}
                    >
                      <Text style={styles.actionText}>{t("استخراج السجل")}</Text>
                    </Pressable>
                    <Pressable
                      onPress={exportSelected}
                      disabled={!selectedIds.length}
                      style={[styles.action, !selectedIds.length && styles.actionDisabled]}
                    >
                      <Text
                        style={[
                          styles.actionText,
                          !selectedIds.length && styles.actionDisabledText,
                        ]}
                      >
                        {t("PDF المحدد", "Selected PDF")} ({selectedIds.length})
                      </Text>
                    </Pressable>
                  </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t("لا توجد نتائج")}</Text>
            <Text style={styles.emptyText}>
              {t("اكتب جزءًا من البيان للبحث داخل السجل.")}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const selected = selectedIds.includes(item.id);
          const accountName =
            item.type === "transfer"
              ? `${accounts.find((account) => account.id === item.fromAccountId)?.name ?? ""} → ${accounts.find((account) => account.id === item.toAccountId)?.name ?? ""}`
              : (accounts.find(
                  (account) => account.id === (item.accountId ?? item.account),
                )?.name ??
                (item.account === "cash"
                  ? t("نقدي", "Cash")
                  : t("بنكي", "Bank")));
          const categoryName = categories.find(
            (category) => category.id === item.category,
          )?.name;
          const entryCurrency = findCurrency(
            item.currencyCode ?? currency.code,
          );
          return (
            <View style={[styles.row, selected && styles.rowSelected]}>
              <View style={styles.entryTop}>
                <View style={styles.entryTitleGroup}>
                  <View style={[styles.badge, {
                    backgroundColor: item.type === "debit" ? "#E1F5F1" : item.type === "credit" ? "#FCE8E6" : "#E8EDF3",
                  }]}>
                    <Text style={[styles.badgeText, {
                      color: item.type === "debit" ? "#0F9B8E" : item.type === "credit" ? "#D95D55" : "#17365D",
                    }]}>
                      {item.type === "debit" ? t("مدين", "Debit") : item.type === "credit" ? t("دائن", "Credit") : t("تحويل", "Transfer")}
                    </Text>
                  </View>
                  <Text style={styles.note}>{item.note}</Text>
                </View>
                <Pressable
                  onPress={() => toggleSelected(item.id)}
                  style={[styles.checkbox, selected && styles.checkboxSelected]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={t("تحديد العملية")}
                >
                  <Text style={styles.checkmark}>{selected ? "✓" : ""}</Text>
                </Pressable>
              </View>
              <View style={styles.entryDetails}>
                <Text style={[styles.amount, { color: item.type === "debit" ? "#0F9B8E" : "#D95D55" }]}>
                  {item.type === "debit" ? "+" : item.type === "credit" ? "-" : ""}
                  {formatMoney(item.amount, entryCurrency.symbol, language, numberStyle)}
                </Text>
                <Text style={styles.meta}>
                  {formatDate(item.date, language, numberStyle)} · {accountName}
                  {categoryName ? ` · ${categoryName}` : ""}
                </Text>
              </View>
              <View style={styles.entryFooter}>
                <Pressable onPress={() => setEditing(item)} style={styles.entryAction}>
                  <Text style={styles.edit}>{t("تعديل")}</Text>
                </Pressable>
                <Pressable onPress={() => remove(item.id)} style={styles.entryAction}>
                  <Text style={styles.delete}>{t("حذف")}</Text>
                </Pressable>
              </View>
            </View>
          );
        }}
      />
      <EditEntryModal
        key={editing?.id ?? "none"}
        entry={editing}
        onClose={() => setEditing(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, minHeight: 0 },
  listContent: { paddingBottom: 28 },
  header: { marginBottom: 14 },
  entryCounter: { backgroundColor: "#17365D", borderRadius: 18, paddingHorizontal: 16, paddingVertical: 13, marginBottom: 12, flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" },
  counterLabel: { color: "#FFFFFF", fontSize: 13, fontWeight: "800", textAlign: "right" },
  counterSub: { color: "#B9CADD", fontSize: 10, marginTop: 3, textAlign: "right" },
  counterValue: { color: "#FFFFFF", fontSize: 22, fontWeight: "900" },
  counterTotal: { color: "#B9CADD", fontSize: 12, fontWeight: "700" },
  eyebrow: {
    color: "#0F9B8E",
    fontSize: 14,
    fontWeight: "700",
    textAlign: "right",
  },
  title: {
    color: "#17212B",
    fontSize: 30,
    fontWeight: "800",
    textAlign: "right",
    marginTop: 4,
  },
  searchWrap: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#E7EDF3",
    minHeight: 52,
    shadowColor: "#17365D",
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  search: { flex: 1, padding: 13, textAlign: "right", color: "#17212B" },
  clear: { paddingHorizontal: 12 },
  clearText: { color: "#0F9B8E", fontWeight: "800", fontSize: 12 },
  filters: { flexDirection: "row-reverse", gap: 7, marginVertical: 10 },
  filter: {
    flex: 1,
    backgroundColor: "#E8EDF3",
    borderRadius: 13,
    paddingVertical: 11,
    alignItems: "center",
  },
  filterActive: { backgroundColor: "#17365D", shadowColor: "#17365D", shadowOpacity: 0.12, shadowRadius: 5, elevation: 2 },
  filterText: { color: "#667085", fontSize: 12, fontWeight: "700" },
  filterTextActive: { color: "#FFFFFF" },
  bankFilterRow: { marginBottom: 10 },
  bankChoices: { flexDirection: "row-reverse", gap: 7, paddingVertical: 7 },
  bankChoice: {
    backgroundColor: "#E8EDF3",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  sortRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sortLabel: { color: "#667085", fontSize: 12, fontWeight: "700" },
  sortButton: {
    backgroundColor: "#E8EDF3",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  sortButtonText: { color: "#17365D", fontSize: 12, fontWeight: "800" },
  actionsRow: { flexDirection: "row-reverse", gap: 8 },
  action: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#0F9B8E",
    borderRadius: 12,
    padding: 11,
    alignItems: "center",
  },
  actionText: { color: "#0F9B8E", fontWeight: "800", fontSize: 12 },
  actionDisabled: { borderColor: "#D8E2EC" },
  actionDisabledText: { color: "#98A2B3" },
  row: {
    backgroundColor: "#FFFFFF", borderRadius: 20, padding: 16,
    marginTop: 10, marginHorizontal: 1, gap: 13,
    borderWidth: 1, borderColor: "#E9EEF3",
    shadowColor: "#17365D", shadowOpacity: 0.035, shadowRadius: 8, elevation: 1,
  },
  entryTop: { flexDirection: "row-reverse", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  entryTitleGroup: { flex: 1, flexDirection: "row-reverse", alignItems: "center", gap: 9 },
  entryDetails: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, paddingTop: 2 },
  entryFooter: { flexDirection: "row-reverse", justifyContent: "flex-start", gap: 9, borderTopWidth: 1, borderTopColor: "#F0F2F5", paddingTop: 9 },
  entryAction: { minWidth: 62, alignItems: "center", paddingVertical: 7, paddingHorizontal: 12, borderRadius: 9, backgroundColor: "#F6F8FA" },
  rowSelected: { borderWidth: 1, borderColor: "#0F9B8E" },
  checkbox: {
    width: 23,
    height: 23,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: "#C5D0DC",
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxSelected: { backgroundColor: "#0F9B8E", borderColor: "#0F9B8E" },
  checkmark: { color: "#FFFFFF", fontWeight: "900" },
  badge: { borderRadius: 9, paddingHorizontal: 7, paddingVertical: 6 },
  badgeText: { fontSize: 10, fontWeight: "800" },
  note: {
    color: "#17212B",
    textAlign: "right",
    fontSize: 16,
    lineHeight: 23,
    fontWeight: "800",
    flex: 1,
  },
  meta: { color: "#667085", textAlign: "right", fontSize: 12, lineHeight: 19, flexShrink: 1 },
  amount: { fontSize: 17, fontWeight: "900", textAlign: "right" },
  edit: { color: "#0F9B8E", fontSize: 13, fontWeight: "800" },
  delete: { color: "#C26A70", fontSize: 13, fontWeight: "700" },
  empty: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 28,
    alignItems: "center",
    marginTop: 25,
  },
  emptyTitle: { color: "#17212B", fontWeight: "800", fontSize: 16 },
  emptyText: { color: "#667085", marginTop: 6 },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.35)",
    justifyContent: "flex-end",
  },
  modalContent: { flexGrow: 1, justifyContent: "flex-end" },
  modal: {
    backgroundColor: "#F6F8FB",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 20,
    minHeight: 450,
  },
  modalHeader: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: { color: "#17212B", fontSize: 21, fontWeight: "800" },
  close: { color: "#0F9B8E", fontWeight: "700" },
  label: {
    color: "#667085",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "right",
    marginTop: 10,
    marginBottom: 5,
  },
  typeWrap: { flexDirection: "row-reverse", gap: 8, marginBottom: 4 },
  typeChoice: {
    flex: 1,
    backgroundColor: "#E8EDF3",
    borderRadius: 10,
    padding: 11,
    alignItems: "center",
  },
  typeChoiceActive: { backgroundColor: "#17365D" },
  typeText: { color: "#667085", fontSize: 12, fontWeight: "700" },
  typeTextActive: { color: "#FFFFFF" },
  input: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E1E7EF",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    textAlign: "right",
    color: "#17212B",
  },
  accountWrap: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 7 },
  account: {
    backgroundColor: "#E8EDF3",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  accountActive: { backgroundColor: "#17365D" },
  accountText: { color: "#667085", fontSize: 12, fontWeight: "700" },
  accountTextActive: { color: "#FFFFFF" },
  categoryWrap: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 7,
    marginBottom: 16,
  },
  category: {
    backgroundColor: "#E8EDF3",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  categoryText: { color: "#667085", fontSize: 12, fontWeight: "700" },
  primary: {
    backgroundColor: "#17365D",
    borderRadius: 13,
    padding: 14,
    alignItems: "center",
  },
  primaryText: { color: "#FFFFFF", fontWeight: "800" },
});
