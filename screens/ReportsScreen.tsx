import { withAppPalette } from "@/lib/palette-styles";
import { useThemeContext } from "@/lib/theme-provider";
import { PdfActionButton } from "@/components/pdf-action-button";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { formatMoney, useFinance } from "@/lib/finance-context";
import { CURRENCIES } from "@/lib/currencies";
import { CurrencyDropdown } from "@/components/currency-dropdown";
import { generateAndSharePdf } from "@/lib/pdf-reports";
import { useI18n } from "@/lib/i18n";
import { formatDigits } from "@/lib/number-format";
import { DatePickerField } from "@/components/date-picker-field";

function totalsByCurrency(
  entries: { type: string; amount: number; currencyCode?: string }[],
  type: string,
) {
  return entries
    .filter((entry) => entry.type === type)
    .reduce<Record<string, number>>((totals, entry) => {
      const code = entry.currencyCode ?? "JOD";
      totals[code] = (totals[code] ?? 0) + entry.amount;
      return totals;
    }, {});
}

export default function ReportsScreen() {
  const { palette } = useThemeContext();
  const { entries, currency, categories, accounts } = useFinance();
  const { t, language, numberStyle } = useI18n();
  const [period, setPeriod] = useState<"month" | "year" | "custom">("month");
  const [currencyFilter, setCurrencyFilter] = useState(currency.code);
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const currentYear = now.getFullYear().toString();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const visible = useMemo(
    () =>
      entries.filter((entry) => {
        const inPeriod =
          period === "custom"
            ? entry.date >= startDate && entry.date <= endDate
            : period === "month"
              ? entry.date.startsWith(currentMonth)
              : entry.date.startsWith(currentYear);
        const inCurrency =
          currencyFilter === "all" ||
          (entry.currencyCode ?? currency.code) === currencyFilter;
        return inPeriod && inCurrency;
      }),
    [
      entries,
      period,
      currentMonth,
      currentYear,
      startDate,
      endDate,
      currencyFilter,
      currency.code,
    ],
  );
  const income = totalsByCurrency(visible, "debit");
  const expense = totalsByCurrency(visible, "credit");
  const transfers = totalsByCurrency(visible, "transfer");
  const lifetimeIncome = totalsByCurrency(entries, "debit");
  const lifetimeExpense = totalsByCurrency(entries, "credit");
  const lifetimeCurrencyCodes = Array.from(new Set([...Object.keys(lifetimeIncome), ...Object.keys(lifetimeExpense)]));
  const currencyCodes = Array.from(
    new Set([
      ...Object.keys(income),
      ...Object.keys(expense),
      ...Object.keys(transfers),
    ]),
  );
  const selectedCurrency = currencyFilter === "all" ? null : currencyFilter;
  const chartCurrency = selectedCurrency ?? currency.code;
  const money = (value: number, code = selectedCurrency ?? currency.code) =>
    formatMoney(
      value,
      CURRENCIES.find((item) => item.code === code)?.symbol ?? currency.symbol,
      language,
      numberStyle,
    );
  // A chart must never add amounts from different currencies into one denominator.
  const totalFor = (totals: Record<string, number>) =>
    totals[chartCurrency] ?? 0;
  const cashExpense = visible
    .filter((e) => e.type === "credit" && e.account === "cash")
    .reduce<Record<string, number>>((totals, entry) => {
      const code = entry.currencyCode ?? currency.code;
      totals[code] = (totals[code] ?? 0) + entry.amount;
      return totals;
    }, {});
  const bankExpense = visible
    .filter((e) => e.type === "credit" && e.account !== "cash")
    .reduce<Record<string, number>>((totals, entry) => {
      const code = entry.currencyCode ?? currency.code;
      totals[code] = (totals[code] ?? 0) + entry.amount;
      return totals;
    }, {});
  const categoryTotals = categories
    .map((category) => ({
      ...category,
      totals: totalsByCurrency(
        visible.filter((entry) => entry.category === category.id),
        "credit",
      ),
    }))
    .filter((category) =>
      Object.values(category.totals).some((value) => value > 0),
    );
  const exportPdf = () =>
    generateAndSharePdf(
      period === "custom"
        ? t("تقرير الفترة المحددة", "Custom date range report")
        : period === "month"
          ? t("التقرير الشهري", "Monthly report")
          : t("التقرير السنوي", "Annual report"),
      period === "custom"
        ? `${t("من", "From")}: ${formatDigits(startDate, numberStyle)} · ${t("إلى", "To")}: ${formatDigits(endDate, numberStyle)}`
        : period === "month"
          ? `${t("الفترة", "Period")}: ${formatDigits(currentMonth, numberStyle)}`
          : `${t("السنة", "Year")}: ${formatDigits(currentYear, numberStyle)}`,
      visible,
      currency.symbol,
      language,
      numberStyle,
      accounts,
    );
  return (
    <ScreenContainer className="px-5 pt-5">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 96 }}
      >
        <Text style={styles.eyebrow}>{t("صورة أوضح لأموالك")}</Text>
        <Text style={styles.title}>{t("التقارير")}</Text>
        <View style={styles.lifetimeCard}>
          <Text style={styles.lifetimeTitle}>{t("إجمالي الدخل والمصروفات", "Income and expenses totals")}</Text>
          {lifetimeCurrencyCodes.length === 0 ? (
            <Text style={styles.lifetimeEmpty}>{t("لا توجد عمليات بعد.", "No transactions yet.")}</Text>
          ) : lifetimeCurrencyCodes.map((code) => (
            <View key={code} style={styles.lifetimeCurrency}>
              <Text style={styles.lifetimeCode}>{code}</Text>
              <View style={styles.lifetimeMetrics}>
                <View style={styles.lifetimeMetric}>
                  <Text style={styles.lifetimeLabel}>{t("إجمالي الدخل", "Total income")}</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={styles.lifetimeValue}>{money(lifetimeIncome[code] ?? 0, code)}</Text>
                </View>
                <View style={styles.lifetimeMetric}>
                  <Text style={styles.lifetimeLabel}>{t("إجمالي المصروفات", "Total expenses")}</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={styles.lifetimeValue}>{money(lifetimeExpense[code] ?? 0, code)}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>
        <View style={styles.periods}>
          <Pressable
            onPress={() => setPeriod("month")}
            style={[styles.period, period === "month" && styles.active]}
          >
            <Text
              style={[
                styles.periodText,
                period === "month" && styles.activeText,
              ]}
            >
              {t("هذا الشهر")}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setPeriod("year")}
            style={[styles.period, period === "year" && styles.active]}
          >
            <Text
              style={[
                styles.periodText,
                period === "year" && styles.activeText,
              ]}
            >
              {t("هذه السنة")}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setPeriod("custom")}
            style={[styles.period, period === "custom" && styles.active]}
          >
            <Text
              style={[
                styles.periodText,
                period === "custom" && styles.activeText,
              ]}
            >
              {t("تاريخ أو فترة")}
            </Text>
          </Pressable>
        </View>
        {period === "custom" && (
          <View style={styles.dateRange}>
            <DatePickerField
              label={t("من تاريخ", "From date")}
              value={startDate}
              onChange={(value) =>
                setStartDate(value <= endDate ? value : endDate)
              }
            />
            <DatePickerField
              label={t("إلى تاريخ", "To date")}
              value={endDate}
              onChange={(value) =>
                setEndDate(value >= startDate ? value : startDate)
              }
            />
          </View>
        )}
        <CurrencyDropdown
          label={t("عملة التقرير", "Report currency")}
          value={currencyFilter}
          onChange={setCurrencyFilter}
          allowAll
        />
        {currencyCodes.length === 0 ? (
          <View style={styles.noData}>
            <Text style={styles.noDataText}>
              {t(
                "لا توجد عمليات ضمن الفترة والعملة المحددة.",
                "No transactions for the selected period and currency.",
              )}
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.summary}>
              <View style={styles.summaryItem}>
                <Text style={styles.label}>{t("الدخل / مدين")}</Text>
                {Object.entries(income).map(([code, value]) => (
                  <Text key={code} style={[styles.value, { color: palette.dark }]}>
                    {money(value, code)} · {code}
                  </Text>
                ))}
              </View>
              <View style={styles.divider} />
              <View style={styles.summaryItem}>
                <Text style={styles.label}>{t("المصروف / دائن")}</Text>
                {Object.entries(expense).map(([code, value]) => (
                  <Text key={code} style={[styles.value, { color: palette.danger }]}>
                    -{money(value, code)} · {code}
                  </Text>
                ))}
              </View>
              <View style={styles.divider} />
              <View style={styles.summaryItem}>
                <Text style={styles.label}>{t("التحويلات")}</Text>
                {Object.entries(transfers).map(([code, value]) => (
                  <Text key={code} style={[styles.value, { color: palette.dark }]}>
                    {money(value, code)} · {code}
                  </Text>
                ))}
              </View>
            </View>
            <Text style={styles.section}>{t("توزيع المصروفات")}</Text>
            <View style={styles.card}>
              <View style={styles.line}>
                <Text style={styles.lineValue}>
                  {Object.entries(cashExpense)
                    .map(([code, value]) => `${money(value, code)} · ${code}`)
                    .join("\n") || "-"}
                </Text>
                <Text style={styles.lineLabel}>{t("مصروف نقدي")}</Text>
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${totalFor(expense) ? Math.min(100, (totalFor(cashExpense) / totalFor(expense)) * 100) : 0}%`,
                      backgroundColor: palette.primary,
                    },
                  ]}
                />
              </View>
              <View style={styles.line}>
                <Text style={styles.lineValue}>
                  {Object.entries(bankExpense)
                    .map(([code, value]) => `${money(value, code)} · ${code}`)
                    .join("\n") || "-"}
                </Text>
                <Text style={styles.lineLabel}>{t("مصروف بنكي")}</Text>
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${totalFor(expense) ? Math.min(100, (totalFor(bankExpense) / totalFor(expense)) * 100) : 0}%`,
                      backgroundColor: palette.accent,
                    },
                  ]}
                />
              </View>
            </View>
            <View style={styles.categoryCard}>
              <Text style={styles.categoryTitle}>{t("نسبة كل تصنيف")}</Text>
              {categoryTotals.map((category) => (
                <View key={category.id} style={styles.categoryRow}>
                  <View style={styles.categoryTextWrap}>
                    <Text style={styles.categoryName}>
                      {category.icon} {category.name}
                    </Text>
                    <Text style={styles.categoryAmount}>
                      {Object.entries(category.totals)
                        .map(
                          ([code, value]) =>
                            `${money(value, code)} · ${formatDigits(totalFor(expense) ? Math.round((value / (expense[code] || 1)) * 100) : 0, numberStyle)}%`,
                        )
                        .join(" | ")}
                    </Text>
                  </View>
                  <View style={styles.categoryTrack}>
                    <View
                      style={[
                        styles.categoryFill,
                        {
                          width: `${totalFor(expense) ? Math.min(100, (totalFor(category.totals) / totalFor(expense)) * 100) : 0}%`,
                          backgroundColor: category.color,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
            <View style={styles.insight}>
              <Text style={styles.insightTitle}>{t("صافي الفترة")}</Text>
              {currencyCodes.map((code) => (
                <Text key={code} style={styles.insightValue}>
                  {money((income[code] ?? 0) - (expense[code] ?? 0), code)} ·{" "}
                  {code}
                </Text>
              ))}
              <Text style={styles.insightText}>
                {t(
                  "المدين ناقص الدائن لكل عملة، دون احتساب التحويلات بين الحسابات.",
                )}
              </Text>
            </View>
          </>
        )}
      </ScrollView>
      <View pointerEvents="box-none" style={styles.pdfActionPosition}>
        <PdfActionButton
          onPress={exportPdf}
          label={t("إنشاء PDF", "Create PDF")}
          subtitle={period === "custom" ? t("تقرير الفترة المحددة", "Selected date range") : period === "month" ? t("تقرير الشهر", "Monthly report") : t("تقرير السنة", "Yearly report")}
          accessibilityLabel={t("إنشاء ومشاركة تقرير PDF", "Create and share PDF report")}
          compact
          style={{ width: 148, minHeight: 56, borderWidth: 2, borderColor: palette.dark, borderRadius: 16, paddingHorizontal: 10 }}
        />
      </View>
    </ScreenContainer>
  );
}
const styles = withAppPalette(StyleSheet.create({
  pdfActionPosition: {
    position: "absolute",
    left: 0,
    bottom: 12,
    zIndex: 10,
  },
  eyebrow: {
    color: "#303A34",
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
    marginBottom: 18,
  },
  lifetimeCard: {
    backgroundColor: "#F8F7F2",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E8E0D2",
    padding: 15,
    marginBottom: 14,
  },
  lifetimeTitle: { color: "#252B27", fontSize: 15, fontWeight: "800", textAlign: "right", marginBottom: 8 },
  lifetimeEmpty: { color: "#68756F", fontSize: 12, textAlign: "right", paddingVertical: 8 },
  lifetimeCurrency: { borderTopWidth: 1, borderTopColor: "#EEE9DF", paddingTop: 9, marginTop: 4 },
  lifetimeCode: { color: "#59635D", fontSize: 11, fontWeight: "800", textAlign: "right", marginBottom: 6 },
  lifetimeMetrics: { flexDirection: "row-reverse", gap: 8 },
  lifetimeMetric: { flex: 1, backgroundColor: "#F6F3EB", borderRadius: 11, padding: 9, alignItems: "flex-end" },
  lifetimeLabel: { color: "#68756F", fontSize: 10, textAlign: "right" },
  lifetimeValue: { color: "#252B27", fontSize: 13, fontWeight: "800", marginTop: 4, maxWidth: "100%" },
  periods: {
    flexDirection: "row-reverse",
    backgroundColor: "#F2EFE7",
    padding: 4,
    borderRadius: 13,
    marginBottom: 10,
  },
  period: { flex: 1, padding: 10, alignItems: "center", borderRadius: 10 },
  dateRange: {
    backgroundColor: "#F8F7F2",
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
  },
  active: { backgroundColor: "#E4EEE8" },
  periodText: { color: "#68756F", fontWeight: "700" },
  activeText: { color: "#303A34" },
  summary: {
    flexDirection: "row-reverse",
    backgroundColor: "#F8F7F2",
    borderRadius: 18,
    padding: 18,
    alignItems: "flex-start",
  },
  summaryItem: { flex: 1, alignItems: "flex-end" },
  label: { color: "#68756F", fontSize: 12 },
  value: { fontSize: 14, fontWeight: "800", marginTop: 7, textAlign: "right" },
  divider: {
    width: 1,
    height: 38,
    backgroundColor: "#E8E0D2",
    marginHorizontal: 12,
  },
  section: {
    color: "#17212B",
    fontSize: 18,
    fontWeight: "800",
    textAlign: "right",
    marginTop: 25,
    marginBottom: 10,
  },
  card: { backgroundColor: "#F8F7F2", borderRadius: 18, padding: 18 },
  line: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  lineLabel: { color: "#17212B", fontWeight: "700" },
  lineValue: { color: "#68756F", fontSize: 12, textAlign: "left" },
  track: {
    height: 9,
    backgroundColor: "#F1EEE5",
    borderRadius: 8,
    marginBottom: 17,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 8 },
  insight: {
    backgroundColor: "#E1F5F1",
    borderRadius: 18,
    padding: 18,
    alignItems: "flex-end",
    marginTop: 14,
  },
  insightTitle: { color: "#303A34", fontSize: 13, fontWeight: "700" },
  insightValue: {
    color: "#303A34",
    fontSize: 20,
    fontWeight: "800",
    marginVertical: 4,
  },
  insightText: { color: "#5D665F", fontSize: 11, textAlign: "right" },
  categoryCard: {
    backgroundColor: "#F8F7F2",
    borderRadius: 18,
    padding: 18,
    marginTop: 14,
  },
  categoryTitle: {
    color: "#17212B",
    fontSize: 15,
    fontWeight: "800",
    textAlign: "right",
    marginBottom: 14,
  },
  categoryRow: { marginBottom: 13 },
  categoryTextWrap: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
  },
  categoryName: { color: "#17212B", fontWeight: "700" },
  categoryAmount: {
    color: "#68756F",
    fontSize: 11,
    textAlign: "right",
    flex: 1,
  },
  categoryTrack: {
    height: 10,
    backgroundColor: "#F1EEE5",
    borderRadius: 8,
    marginTop: 7,
    overflow: "hidden",
  },
  categoryFill: { height: "100%", borderRadius: 8 },
  noData: {
    backgroundColor: "#F8F7F2",
    borderRadius: 18,
    padding: 24,
    marginTop: 15,
  },
  noDataText: { color: "#68756F", textAlign: "right" },
}));
