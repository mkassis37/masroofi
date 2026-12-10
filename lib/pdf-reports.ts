import { Alert, Platform } from "react-native";
import { nativeBridge } from "@/lib/native-bridge";
import { findCurrency } from "./currencies";
import { formatDate, formatNumber } from "./number-format";
import type { FinancialAccount, FinancialEntry } from "./finance-context";

type PdfRow = { rtl?: boolean; cells: string[] };

export async function generateAndSharePdf(
  title: string,
  subtitle: string,
  entries: FinancialEntry[],
  currencySymbol = "د.أ",
  language: "ar" | "en" = "ar",
  numberStyle: "arabic-indic" | "western" = language === "ar" ? "arabic-indic" : "western",
  accounts: FinancialAccount[] = [],
) {
  const rtl = language === "ar";
  // Logical order: date first, then description/account, then separate debit and credit columns.
  // The native renderer draws this sequence from the right for Arabic and from the left for English.
  const keys = ["date", "description", "account", "transfer", "debit", "credit"];
  const headers: Record<string, string> = rtl
    ? {
        date: "التاريخ",
        description: "البيان",
        account: "الحساب",
        transfer: "تحويل",
        debit: "مدين",
        credit: "دائن",
      }
    : {
        date: "Date",
        description: "Description",
        account: "Account",
        transfer: "Transfer",
        debit: "Debit",
        credit: "Credit",
      };
  const getAccountName = (id: string | undefined, fallback: string) =>
    accounts.find((account) => account.id === id)?.name ?? fallback;
  const rows: PdfRow[] = [
    { rtl, cells: keys.map((key) => headers[key]) },
    ...entries.map((entry) => {
      const code = entry.currencyCode ?? "JOD";
      const symbol = findCurrency(code).symbol || currencySymbol;
      const amount = `${formatNumber(entry.amount, language, numberStyle)} ${symbol} · ${code}`;
      const from = getAccountName(entry.fromAccountId, entry.fromAccountId ?? "");
      const to = getAccountName(entry.toAccountId, entry.toAccountId ?? "");
      const values: Record<string, string> = {
        date: formatDate(entry.date, language, numberStyle),
        description: entry.type === "transfer"
          ? `${entry.note} · ${rtl ? "تحويل" : "Transfer"}`
          : entry.note,
        account: entry.type === "transfer"
          ? `${from} → ${to}`
          : getAccountName(
              entry.accountId ?? (entry.account === "cash" ? "cash" : "bank"),
              entry.account === "cash" ? (rtl ? "نقدي" : "Cash") : (rtl ? "بنكي" : "Bank"),
            ),
        transfer: entry.type === "transfer" ? amount : "",
        debit: entry.type === "debit" ? amount : "",
        credit: entry.type === "credit" ? amount : "",
      };
      return { cells: keys.map((key) => values[key]) };
    }),
  ];
  const serializedRows = rows.map((row) => JSON.stringify(row));
  const fileName = `masroofi-report-${new Date().toISOString().slice(0, 10)}.pdf`;
  try {
    if (Platform.OS === "android") {
      const saved = await nativeBridge.createPdfFile(title, subtitle, serializedRows, fileName);
      if (saved) Alert.alert(language === "en" ? "PDF saved" : "تم حفظ PDF", saved.fileName);
      return;
    }
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const escaped = (value: string) => value.replace(/[&<>"']/g, (char) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
      })[char] ?? char);
      const printWindow = window.open("", "_blank");
      if (!printWindow) throw new Error("Allow pop-ups to print the PDF report.");
      const tableRows = rows.map((row, index) =>
        `<tr class="${index === 0 ? "header" : ""}">${row.cells.map((cell) =>
          `<${index === 0 ? "th" : "td"}>${escaped(cell)}</${index === 0 ? "th" : "td"}>`
        ).join("")}</tr>`
      ).join("");
      printWindow.document.write(`<!doctype html><html dir="${rtl ? "rtl" : "ltr"}"><head><title>${escaped(title)}</title><meta charset="utf-8"><style>
        body{font:12px sans-serif;margin:28px;color:#17212b}h1{color:#17365d;font-size:20px}p{line-height:1.8;margin-bottom:20px}
        table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #dce3eb;padding:8px 6px;vertical-align:top;overflow-wrap:anywhere;text-align:start}
        th{background:#17365d;color:#fff;font-weight:700}tbody tr:nth-child(even){background:#f5f7fa}
        @media print{body{margin:12mm}tr{break-inside:avoid}}
      </style></head><body><h1>${escaped(title)}</h1><p>${escaped(subtitle)}</p><table><tbody>${tableRows}</tbody></table></body></html>`);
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
