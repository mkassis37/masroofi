import { Alert, Platform } from "react-native";
import { nativeBridge } from "@/lib/native-bridge";
import { formatDate, formatNumber } from "./number-format";
import type { FinancialEntry } from "./finance-context";

export async function generateAndSharePdf(
  title: string,
  subtitle: string,
  entries: FinancialEntry[],
  currencySymbol = "د.أ",
  language: "ar" | "en" = "ar",
  numberStyle: "arabic-indic" | "western" = language === "ar" ? "arabic-indic" : "western",
) {
  const typeLabel = (entry: FinancialEntry) => entry.type === "debit"
    ? (language === "en" ? "Debit" : "مدين")
    : entry.type === "credit"
      ? (language === "en" ? "Credit" : "دائن")
      : (language === "en" ? "Transfer" : "تحويل");
  const rows = entries.map((entry) =>
    `${formatDate(entry.date, language, numberStyle)}  ·  ${typeLabel(entry)}  ·  ${entry.note}  ·  ${formatNumber(entry.amount, language, numberStyle)} ${currencySymbol}`,
  );
  const fileName = `masroofi-report-${new Date().toISOString().slice(0, 10)}.pdf`;
  try {
    if (Platform.OS === "android") {
      const saved = await nativeBridge.createPdfFile(title, subtitle, rows, fileName);
      if (saved) Alert.alert(language === "en" ? "PDF saved" : "تم حفظ PDF", saved.fileName);
      return;
    }
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const escaped = (value: string) => value.replace(/[&<>"']/g, (char) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
      })[char] ?? char);
      const printWindow = window.open("", "_blank");
      if (!printWindow) throw new Error("Allow pop-ups to print the PDF report.");
      printWindow.document.write(`<html dir="${language === "ar" ? "rtl" : "ltr"}"><head><title>${escaped(title)}</title><meta charset="utf-8"><style>body{font:14px sans-serif;margin:28px;color:#17212b}h1{color:#17365d}p{line-height:1.8}article{border-bottom:1px solid #ddd;padding:8px 0;break-inside:avoid}</style></head><body><h1>${escaped(title)}</h1><p>${escaped(subtitle)}</p>${rows.map((row) => `<article>${escaped(row)}</article>`).join("")}</body></html>`);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
      return;
    }
    throw new Error("PDF export is currently supported on Android and in a web browser.");
  } catch (error) {
    Alert.alert(
      language === "en" ? "PDF export failed" : "تعذر تصدير PDF",
      error instanceof Error ? error.message : String(error),
    );
  }
}
