import { useState } from "react";
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useFinance, formatMoney, formatNumber, type EntryType } from "@/lib/finance-context";
import { shouldShowBackupReminder, useAppPreferences } from "@/lib/app-preferences";
import { findCurrency } from "@/lib/currencies";
import { CurrencyDropdown } from "@/components/currency-dropdown";
import { DatePickerField } from "@/components/date-picker-field";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/number-format";

const today = () => new Date().toISOString().slice(0, 10);

const dashboardStyles = StyleSheet.create({
  monthCard: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: "#ECE5D8", shadowColor: "#164E46", shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
  monthHeading: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" },
  monthTitle: { color: "#15584F", fontSize: 15, fontWeight: "800" },
  monthCaption: { color: "#8A918A", fontSize: 10 },
  monthTotals: { flexDirection: "row-reverse", gap: 10, marginTop: 13 },
  monthTotal: { flex: 1, backgroundColor: "#FBF8F1", borderRadius: 14, padding: 12, alignItems: "flex-end" },
  monthLabel: { color: "#737B74", fontSize: 11 },
  monthValue: { fontSize: 15, fontWeight: "900", marginTop: 5, maxWidth: "100%" },
  chartCaption: { color: "#626F68", fontSize: 11, fontWeight: "700", textAlign: "right", marginTop: 14, marginBottom: 9 },
  chartRow: { flexDirection: "row-reverse", alignItems: "center", gap: 10, marginBottom: 8 },
  chartLabel: { width: 68, color: "#737B74", fontSize: 10, textAlign: "right" },
  chartTrack: { flex: 1, height: 9, borderRadius: 8, backgroundColor: "#F1EEE5", overflow: "hidden", alignItems: "flex-end" },
  chartFill: { height: "100%", borderRadius: 8 },
});

function EntryModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { addEntry, accounts, categories, currency } = useFinance();
  const { t, textAlign } = useI18n();
  const [type, setType] = useState<EntryType>("debit");
  const [accountId, setAccountId] = useState("cash");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(today());
  const [category, setCategory] = useState("other");
  const [entryCurrencyCode, setEntryCurrencyCode] = useState(currency.code);

  const save = () => {
    const value = Number(amount.replace(",", "."));
    if (!value || value <= 0) return Alert.alert(t("المبلغ غير صحيح"), t("اكتب مبلغًا أكبر من صفر."));
    if (!note.trim()) return Alert.alert(t("أكمل البيان"), t("اكتب وصفًا مختصرًا للعملية."));
    addEntry({ type, account: accounts.find((account) => account.id === accountId)?.kind ?? "cash", accountId, amount: value, note: note.trim(), date: date || today(), category: type === "credit" ? category : undefined, currencyCode: entryCurrencyCode });
    setAmount(""); setNote(""); setDate(today()); setCategory("other"); setEntryCurrencyCode(currency.code); onClose();
  };

  return <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}><View style={styles.modalBackdrop}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: "flex-end" }}><View style={styles.modalCard}>
      <View style={styles.modalHeader}><Text style={[styles.modalTitle, { textAlign }]}>{t("إضافة حركة")}</Text><Pressable onPress={onClose}><Text style={styles.close}>{t("إغلاق")}</Text></Pressable></View>
      <Text style={styles.label}>{t("نوع العملية")}</Text>
      <View style={styles.segmentRow}>{([["debit", "مدين · دخل"], ["credit", "دائن · مصروف"]] as [EntryType, string][]).map(([value, label]) => <Pressable key={value} onPress={() => setType(value)} style={[styles.segment, type === value && styles.segmentActive]}><Text style={[styles.segmentText, type === value && styles.segmentTextActive]}>{label}</Text></Pressable>)}</View>
      <Text style={styles.label}>{t("الحساب")}</Text>
      <View style={styles.accountChoices}>{accounts.map((account) => <Pressable key={account.id} onPress={() => setAccountId(account.id)} style={[styles.accountChoice, accountId === account.id && styles.accountChoiceActive]}><Text style={[styles.accountChoiceText, accountId === account.id && styles.accountChoiceTextActive]}>{account.name}</Text></Pressable>)}</View>
      <CurrencyDropdown label={t("العملة")} value={entryCurrencyCode} onChange={setEntryCurrencyCode} /><Text style={styles.label}>{t("المبلغ")}</Text><TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.000" placeholderTextColor="#98A2B3" style={styles.input} />
      {type === "credit" && <><Text style={styles.label}>{t("تصنيف المصروف")}</Text><View style={styles.accountChoices}>{categories.map((item) => <Pressable key={item.id} onPress={() => setCategory(item.id)} style={[styles.accountChoice, category === item.id && styles.accountChoiceActive]}><Text style={[styles.accountChoiceText, category === item.id && styles.accountChoiceTextActive]}>{item.name}</Text></Pressable>)}</View></>}
      <Text style={styles.label}>{t("البيان")}</Text><TextInput value={note} onChangeText={setNote} placeholder={t("مثال: مشتريات المنزل", "Example: household shopping")} placeholderTextColor="#98A2B3" style={styles.input} />
      <DatePickerField label={t("تاريخ العملية")} value={date} onChange={setDate} />
      <Pressable onPress={save} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}><Text style={styles.primaryText}>{t("حفظ العملية")}</Text></Pressable>
    </View></ScrollView></View>
  </KeyboardAvoidingView></Modal>;
}

function TransferModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { accounts, accountBalancesByCurrency, transferBetweenAccounts, currency } = useFinance();
  const { t, textAlign, language, numberStyle } = useI18n();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("تحويل بين الحسابات");
  const [date, setDate] = useState(today());
  const [fromId, setFromId] = useState("cash");
  const [toId, setToId] = useState("bank");
  const [transferCurrencyCode, setTransferCurrencyCode] = useState(currency.code);
  const save = () => {
    const value = Number(amount.replace(",", "."));
    const sourceBalance = accountBalancesByCurrency[transferCurrencyCode]?.[fromId] ?? 0;
    if (!value || value <= 0) return Alert.alert(t("المبلغ غير صحيح"), t("اكتب مبلغًا أكبر من صفر."));
    if (fromId === toId) return Alert.alert(t("اختر حسابين مختلفين"), t("حساب المصدر والوجهة يجب أن يكونا مختلفين."));
    if (value > sourceBalance) return Alert.alert(t("الرصيد غير كافٍ"), `${t("المتاح في الحساب المصدر", "Available in source account")} ${formatNumber(sourceBalance, language, numberStyle)}.`);
    transferBetweenAccounts(fromId, toId, value, note.trim() || "تحويل بين الحسابات", date || today(), transferCurrencyCode);
    setAmount(""); setDate(today()); setTransferCurrencyCode(currency.code); onClose();
  };
  return <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}><View style={styles.modalBackdrop}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: "flex-end" }}><View style={styles.modalCard}><View style={styles.modalHeader}><Text style={[styles.modalTitle, { textAlign }]}>{t("تحويل بين الحسابات")}</Text><Pressable onPress={onClose}><Text style={styles.close}>{t("إغلاق")}</Text></Pressable></View><CurrencyDropdown label={t("العملة")} value={transferCurrencyCode} onChange={setTransferCurrencyCode} /><Text style={styles.label}>{t("من الحساب")}</Text><View style={styles.accountChoices}>{accounts.map((account) => <Pressable key={`from-${account.id}`} onPress={() => setFromId(account.id)} style={[styles.accountChoice, fromId === account.id && styles.accountChoiceActive]}><Text style={[styles.accountChoiceText, fromId === account.id && styles.accountChoiceTextActive]}>{account.name}</Text><Text style={styles.accountChoiceBalance}>{formatNumber(accountBalancesByCurrency[transferCurrencyCode]?.[account.id] ?? 0, language, numberStyle)}</Text></Pressable>)}</View><Text style={styles.label}>{t("إلى الحساب")}</Text><View style={styles.accountChoices}>{accounts.map((account) => <Pressable key={`to-${account.id}`} onPress={() => setToId(account.id)} style={[styles.accountChoice, toId === account.id && styles.accountChoiceActive]}><Text style={[styles.accountChoiceText, toId === account.id && styles.accountChoiceTextActive]}>{account.name}</Text></Pressable>)}</View><Text style={styles.label}>{t("المبلغ المحوّل")}</Text><TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.000" placeholderTextColor="#98A2B3" style={styles.input} /><Text style={styles.label}>{t("البيان")}</Text><TextInput value={note} onChangeText={setNote} placeholder={t("سبب التحويل")} placeholderTextColor="#98A2B3" style={styles.input} /><DatePickerField label={t("تاريخ العملية")} value={date} onChange={setDate} /><Pressable onPress={save} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}><Text style={styles.primaryText}>{t("تأكيد التحويل")}</Text></Pressable></View></ScrollView></View></KeyboardAvoidingView></Modal>;
}

export default function HomeScreen() {
  const { cashBalance, bankBalance, totalBalance, entries, accounts, bankAccounts, accountBalances, currency, currencyTotals, createBackup } = useFinance();
  const { lastBackupAt, reminderDays, markBackupComplete, snoozeBackupReminder } = useAppPreferences();
  const { t, language, numberStyle } = useI18n();
  const [backupDialogVisible, setBackupDialogVisible] = useState(false);
  const showBackupReminder = shouldShowBackupReminder(lastBackupAt, reminderDays);
  const handleBackup = () => setBackupDialogVisible(true);
  const submitBackup = async () => {
    const completed = await createBackup();
    if (completed) markBackupComplete();
    setBackupDialogVisible(false);
  };
  const money = (value: number): string => formatMoney(value, currency.symbol, language, numberStyle);
  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthEntries = entries.filter((entry) =>
    entry.date.startsWith(currentMonth) && (entry.currencyCode ?? currency.code) === currency.code
  );
  const monthIncome = monthEntries.filter((entry) => entry.type === "debit").reduce((sum, entry) => sum + entry.amount, 0);
  const monthExpense = monthEntries.filter((entry) => entry.type === "credit").reduce((sum, entry) => sum + entry.amount, 0);
  const lifetimeEntries = entries.filter((entry) => (entry.currencyCode ?? currency.code) === currency.code);
  const lifetimeIncome = lifetimeEntries.filter((entry) => entry.type === "debit").reduce((sum, entry) => sum + entry.amount, 0);
  const lifetimeExpense = lifetimeEntries.filter((entry) => entry.type === "credit").reduce((sum, entry) => sum + entry.amount, 0);
  const [showAdd, setShowAdd] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [showBankBalances, setShowBankBalances] = useState(false);
  return <ScreenContainer className="px-5 pt-5" containerClassName="bg-background">
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.eyebrow}>{t("دفتر مالي شخصي")}</Text><Text style={styles.title}>{t("ملخصك اليومي")}</Text>
      {showBackupReminder && <View style={styles.backupReminder}><Text style={styles.backupReminderTitle}>{t("تذكير النسخة الاحتياطية")}</Text><Text style={styles.backupReminderText}>{t("احفظ نسخة يدوية من سجلاتك حتى لا تضيع بياناتك.")}</Text><View style={styles.reminderActions}><Pressable onPress={handleBackup} style={styles.reminderPrimary}><Text style={styles.reminderPrimaryText}>{t("إنشاء نسخة الآن")}</Text></Pressable><Pressable onPress={snoozeBackupReminder} style={styles.reminderSecondary}><Text style={styles.reminderSecondaryText}>{t("تذكيري لاحقًا")}</Text></Pressable></View></View>}
      <View style={styles.totalCard}><Text style={styles.totalCaption}>{t("الرصيد الإجمالي")}</Text><Text style={styles.totalValue}>{money(totalBalance)}</Text><Text style={styles.totalHint}>{t("النقد + البنك")}</Text></View>
      <View style={dashboardStyles.monthCard}>
        <View style={dashboardStyles.monthHeading}><Text style={dashboardStyles.monthTitle}>{t("إجمالي الدخل والمصروفات", "Income and expenses totals")}</Text><Text style={dashboardStyles.monthCaption}>{currency.code}</Text></View>
        <View style={dashboardStyles.monthTotals}>
          <View style={dashboardStyles.monthTotal}><Text style={dashboardStyles.monthLabel}>{t("إجمالي الدخل", "Total income")}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={[dashboardStyles.monthValue, { color: "#167A68" }]}>{money(lifetimeIncome)}</Text></View>
          <View style={dashboardStyles.monthTotal}><Text style={dashboardStyles.monthLabel}>{t("إجمالي المصروفات", "Total expenses")}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={[dashboardStyles.monthValue, { color: "#B85A4D" }]}>{money(lifetimeExpense)}</Text></View>
        </View>
        <Text style={dashboardStyles.chartCaption}>{t("مقارنة حركة هذا الشهر", "This month’s activity")}</Text>
        {[[t("الدخل", "Income"), monthIncome, "#168675"], [t("المصروفات", "Expenses"), monthExpense, "#D18A38"]].map(([label, value, color]) => {
          const amount = value as number;
          return <View key={label as string} style={dashboardStyles.chartRow}><Text style={dashboardStyles.chartLabel}>{label as string}</Text><View style={dashboardStyles.chartTrack}><View style={[dashboardStyles.chartFill, { width: `${Math.max(amount === 0 ? 0 : 4, (amount / Math.max(monthIncome, monthExpense, 1)) * 100)}%`, backgroundColor: color as string }]} /></View></View>;
        })}
      </View>
      <View style={styles.balanceRow}><View style={[styles.smallCard, { borderTopColor: "#0F9B8E" }]}><Text style={styles.smallLabel}>{t("النقد المتوفر")}</Text><Text style={styles.smallValue}>{money(cashBalance)}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={t("عرض أرصدة البنوك", "Show bank balances")} onPress={() => setShowBankBalances((current) => !current)} style={[styles.smallCard, { borderTopColor: "#15584F" }]}><View style={styles.bankCardHeader}><Text style={styles.smallLabel}>{t("في البنك")}</Text><Text style={styles.bankChevron}>{showBankBalances ? "⌃" : "⌄"}</Text></View><Text style={styles.smallValue}>{money(bankBalance)}</Text></Pressable></View>{showBankBalances && <View style={styles.bankBalancesDropdown}><Text style={styles.bankDropdownTitle}>{t("أرصدة البنوك", "Bank balances")}</Text>{bankAccounts.map((account) => <View key={account.id} style={styles.bankBalanceRow}><Text style={styles.bankBalanceName}>{account.name}</Text><Text style={styles.bankBalanceValue}>{money(accountBalances[account.id] ?? 0)}</Text></View>)}</View>}<View style={styles.currencySummary}><Text style={styles.currencySummaryTitle}>{t("أرصدة العملات")}</Text>{Object.entries(currencyTotals).filter(([, value]) => value !== 0).map(([code, value]) => <View key={code} style={styles.currencyBalance}><Text style={styles.currencyCode}>{code}</Text><Text style={styles.currencyBalanceValue}>{formatMoney(value, findCurrency(code).symbol, language, numberStyle)}</Text></View>)}</View>
      <Pressable onPress={() => setShowAdd(true)} style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}><Text style={styles.addIcon}>＋</Text><View><Text style={styles.addTitle}>{t("إضافة حركة مالية")}</Text><Text style={styles.addSub}>{t("مدين أو دائن · نقدي أو بنكي")}</Text></View></Pressable>
      <Pressable onPress={() => setShowTransfer(true)} style={({ pressed }) => [styles.transferButton, pressed && styles.pressed]}><Text style={styles.transferIcon}>⇄</Text><View><Text style={styles.transferTitle}>{t("تحويل بين الحسابات")}</Text><Text style={styles.transferSub}>{t("اختر المصدر والوجهة وتابع الرصيد المتبقي")}</Text></View></Pressable>
      <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{t("آخر العمليات")}</Text><Text style={styles.count}>{entries.length} {t("عملية")}</Text></View>
      {entries.length === 0 ? <View style={styles.empty}><Text style={styles.emptyIcon}>دفتر</Text><Text style={styles.emptyTitle}>{t("لا توجد عمليات بعد")}</Text><Text style={styles.emptyText}>{t("ابدأ بتسجيل أول دخل أو مصروف لتظهر الأرصدة هنا.")}</Text></View> : entries.slice(0, 5).map((entry) => <View key={entry.id} style={styles.transaction}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: entry.type === "debit" ? "#0F9B8E" : "#D95D55" }} /><View style={styles.transactionInfo}><Text style={styles.transactionNote}>{entry.note}</Text><Text style={styles.transactionMeta}>{formatDate(entry.date, language, numberStyle)} · {accounts.find((account) => account.id === (entry.accountId ?? entry.account))?.name ?? (entry.account === "cash" ? "نقدي" : "بنكي")}</Text></View><Text style={[styles.transactionAmount, { color: entry.type === "debit" ? "#0F9B8E" : "#D95D55" }]}>{entry.type === "debit" ? "+" : "-"}{money(entry.amount)}</Text></View>)}
    </ScrollView><EntryModal visible={showAdd} onClose={() => setShowAdd(false)} /><TransferModal visible={showTransfer} onClose={() => setShowTransfer(false)} />
    <Modal visible={backupDialogVisible} transparent animationType="fade" onRequestClose={() => setBackupDialogVisible(false)}>
      <View style={{ flex: 1, backgroundColor: "rgba(23,54,93,0.4)", justifyContent: "center", padding: 24 }}>
        <View style={{ backgroundColor: "#FFFFFF", padding: 20, borderRadius: 18 }}>
          <Text style={{ color: "#15584F", fontSize: 17, fontWeight: "800", textAlign: "right", marginBottom: 8 }}>{t("إنشاء نسخة احتياطية", "Create a backup")}</Text>
          <Text style={{ color: "#68756F", textAlign: "right", marginVertical: 12 }}>{t("سيتم إنشاء ملف JSON عادي دون تشفير.", "A readable, unencrypted JSON file will be created.")}</Text>
          <Pressable onPress={() => void submitBackup()} style={{ backgroundColor: "#0F9B8E", padding: 13, borderRadius: 10, alignItems: "center" }}><Text style={{ color: "#FFFFFF", fontWeight: "800" }}>{t("حفظ النسخة", "Save backup")}</Text></Pressable>
          <Pressable onPress={() => { setBackupDialogVisible(false); }} style={{ padding: 12, alignItems: "center" }}><Text style={{ color: "#68756F" }}>{t("إلغاء", "Cancel")}</Text></Pressable>
        </View>
      </View>
    </Modal>
  </ScreenContainer>;
}

  const styles = StyleSheet.create({ backupReminder: { backgroundColor: "#FFF7E6", borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: "#F2D08A" }, backupReminderTitle: { color: "#8A5B00", fontSize: 14, fontWeight: "800", textAlign: "right" }, backupReminderText: { color: "#7B6A45", fontSize: 12, textAlign: "right", marginTop: 4 }, reminderActions: { flexDirection: "row-reverse", gap: 8, marginTop: 10 }, reminderPrimary: { backgroundColor: "#C88A16", borderRadius: 9, paddingVertical: 8, paddingHorizontal: 11 }, reminderPrimaryText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" }, reminderSecondary: { backgroundColor: "#FFFFFF", borderRadius: 9, paddingVertical: 8, paddingHorizontal: 11 }, reminderSecondaryText: { color: "#8A5B00", fontSize: 11, fontWeight: "700" },  eyebrow: { color: "#0F9B8E", fontSize: 13, fontWeight: "800", textAlign: "right", marginBottom: 4 }, title: { color: "#17212B", fontSize: 28, fontWeight: "900", textAlign: "right" }, totalCard: { backgroundColor: "#15584F", borderRadius: 24, padding: 23, alignItems: "flex-end", marginBottom: 12 }, totalCardTop: { width: "100%", flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }, totalPill: { color: "#C9E8E2", backgroundColor: "rgba(255,255,255,0.10)", borderRadius: 30, paddingHorizontal: 11, paddingVertical: 6, fontSize: 11, fontWeight: "800" }, totalSpark: { color: "#8FE0D1", fontSize: 22 }, totalDivider: { height: 1, width: "100%", backgroundColor: "rgba(255,255,255,0.16)", marginTop: 16, marginBottom: 10 }, totalFoot: { width: "100%", flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" }, totalFootText: { color: "#B8CDE0", fontSize: 11 }, totalFootIcon: { color: "#8FE0D1", fontSize: 18, fontWeight: "900" }, totalCaption: { color: "#C9D8E8", fontSize: 14 }, totalValue: { color: "#FFFFFF", fontSize: 31, fontWeight: "800", marginTop: 6 }, totalHint: { color: "#9EB5CB", fontSize: 12, marginTop: 5 }, balanceRow: { flexDirection: "row", gap: 10, marginBottom: 12 }, bankCardHeader: { flexDirection: "row-reverse", alignItems: "center", gap: 6 }, bankChevron: { color: "#15584F", fontSize: 16, fontWeight: "800" }, bankBalancesDropdown: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, marginBottom: 18, borderWidth: 1, borderColor: "#E8E0D2" }, bankDropdownTitle: { color: "#15584F", fontSize: 13, fontWeight: "800", textAlign: "right", marginBottom: 8 }, bankBalanceRow: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: "#F0F3F6" }, bankBalanceName: { color: "#17212B", fontSize: 13, fontWeight: "700" }, bankBalanceValue: { color: "#0F6E66", fontSize: 13, fontWeight: "800" }, currencySummary: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, marginBottom: 18, borderWidth: 1, borderColor: "#E8E0D2" }, currencySummaryTitle: { color: "#15584F", fontSize: 13, fontWeight: "800", textAlign: "right", marginBottom: 8 }, currencyBalance: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#F0F3F6" }, currencyCode: { color: "#68756F", fontSize: 11, fontWeight: "800" }, currencyBalanceValue: { color: "#17212B", fontSize: 13, fontWeight: "800" }, smallCard: { flex: 1, backgroundColor: "#FFFFFF", borderRadius: 19, padding: 16, borderTopWidth: 3, alignItems: "flex-end", borderWidth: 1, borderColor: "#F1EEE5", shadowColor: "#15584F", shadowOpacity: 0.04, shadowRadius: 8, elevation: 1 }, smallLabel: { color: "#68756F", fontSize: 12, marginBottom: 7 }, smallValue: { color: "#17212B", fontSize: 16, fontWeight: "800" },   transferButton: { backgroundColor: "#DCEEFF", borderRadius: 17, padding: 16, minHeight: 64, flexDirection: "row-reverse", alignItems: "center", gap: 12, borderWidth: 1, borderColor: "#B9D9F7", marginTop: 10 }, transferIcon: { color: "#15584F", fontSize: 26, fontWeight: "700" }, transferTitle: { color: "#15584F", fontSize: 14, fontWeight: "800", textAlign: "right" }, transferSub: { color: "#68756F", fontSize: 11, marginTop: 2, textAlign: "right" }, addButton: { width: "100%", minHeight: 68, backgroundColor: "#0F9B8E", borderRadius: 17, paddingVertical: 17, paddingHorizontal: 18, marginBottom: 12, flexDirection: "row-reverse", alignItems: "center", gap: 14, borderWidth: 1, borderColor: "#08796F", elevation: 4, shadowColor: "#0F9B8E", shadowOpacity: 0.24, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }, addIcon: { color: "#FFFFFF", fontSize: 29, fontWeight: "300" }, addTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "900", textAlign: "right" }, addSub: { color: "#D5F4EF", fontSize: 12, marginTop: 2, textAlign: "right" }, sectionHeader: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", marginTop: 6, marginBottom: 12 }, sectionTitle: { color: "#17212B", fontSize: 18, fontWeight: "800" }, count: { color: "#68756F", fontSize: 12, paddingTop: 4 }, transaction: { backgroundColor: "#FFFFFF", borderRadius: 17, padding: 15, marginBottom: 9, flexDirection: "row-reverse", alignItems: "center", gap: 11, borderWidth: 1, borderColor: "#F1EEE5" },  transactionInfo: { flex: 1 }, transactionNote: { color: "#17212B", fontSize: 14, fontWeight: "700", textAlign: "right" }, transactionMeta: { color: "#68756F", fontSize: 11, marginTop: 4, textAlign: "right" }, transactionAmount: { fontSize: 13, fontWeight: "800" }, empty: { backgroundColor: "#FFFFFF", padding: 28, borderRadius: 20, alignItems: "center" }, emptyIcon: { color: "#0F9B8E", fontWeight: "800", fontSize: 16 }, emptyTitle: { color: "#17212B", fontWeight: "800", fontSize: 16, marginTop: 9 }, emptyText: { color: "#68756F", textAlign: "center", fontSize: 13, marginTop: 6, lineHeight: 20 }, modalBackdrop: { flex: 1, backgroundColor: "rgba(23,54,93,0.38)", justifyContent: "flex-end" }, modalCard: { backgroundColor: "#FBF8F1", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 21, paddingBottom: 30 }, modalHeader: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }, modalTitle: { color: "#17212B", fontSize: 22, fontWeight: "800" }, close: { color: "#0F9B8E", fontWeight: "700" }, label: { color: "#68756F", fontSize: 12, fontWeight: "700", textAlign: "right", marginTop: 10, marginBottom: 6 }, segmentRow: { flexDirection: "row-reverse", gap: 8 }, segment: { flex: 1, padding: 12, borderRadius: 12, backgroundColor: "#F2EFE7", alignItems: "center" }, segmentActive: { backgroundColor: "#15584F" }, segmentText: { color: "#68756F", fontSize: 13, fontWeight: "700" }, segmentTextActive: { color: "#FFFFFF" }, input: { backgroundColor: "#FFFFFF", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, color: "#17212B", fontSize: 16, textAlign: "right", borderWidth: 1, borderColor: "#E8E0D2" },   accountChoices: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6 }, accountChoice: { backgroundColor: "#F2EFE7", borderRadius: 10, padding: 9, minWidth: "30%", alignItems: "flex-end" }, accountChoiceActive: { backgroundColor: "#15584F" }, accountChoiceText: { color: "#68756F", fontSize: 12, fontWeight: "700" }, accountChoiceTextActive: { color: "#FFFFFF" }, accountChoiceBalance: { color: "#68756F", fontSize: 10, marginTop: 3 }, primaryButton: { backgroundColor: "#0F9B8E", borderRadius: 14, padding: 15, alignItems: "center", marginTop: 18 },   transferHint: { backgroundColor: "#E1F5F1", borderRadius: 13, padding: 13, alignItems: "flex-end" }, transferHintText: { color: "#347D76", fontSize: 12 }, transferBalance: { color: "#0F6E66", fontSize: 13, fontWeight: "800", marginTop: 5 }, primaryText: { color: "#FFFFFF", fontWeight: "800", fontSize: 16 }, pressed: { opacity: 0.78, transform: [{ scale: 0.98 }] } });
