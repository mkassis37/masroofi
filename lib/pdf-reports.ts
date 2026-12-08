import { Alert } from "react-native";
import type { FinancialEntry } from "./finance-context";

export async function generateAndSharePdf(
  _title: string,
  _subtitle: string,
  _entries: FinancialEntry[],
  _currencySymbol = "د.أ",
  language: "ar" | "en" = "ar",
  _numberStyle: "arabic-indic" | "western" = language === "ar" ? "arabic-indic" : "western",
) {
  Alert.alert(
    language === "en" ? "PDF export temporarily unavailable" : "تصدير PDF غير متاح مؤقتاً",
    language === "en"
      ? "PDF export is paused during the native migration. Your financial records remain unchanged."
      : "تم إيقاف تصدير PDF مؤقتاً أثناء الانتقال إلى النسخة الأصلية. سجلاتك المالية لم تتغير.",
  );
}
