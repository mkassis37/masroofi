import { beforeEach, describe, expect, it, vi } from "vitest";

const { createPdfFile, alert } = vi.hoisted(() => ({
  createPdfFile: vi.fn(),
  alert: vi.fn(),
}));

vi.mock("react-native", () => ({
  Alert: { alert },
  Platform: { OS: "android" },
}));
vi.mock("@/lib/native-bridge", () => ({ nativeBridge: { createPdfFile } }));

import { generateAndSharePdf } from "../lib/pdf-reports";
import type { FinancialEntry } from "../lib/finance-context";

describe("PDF report export", () => {
  beforeEach(() => {
    createPdfFile.mockReset();
    alert.mockReset();
  });

  it("sends the report rows to the Android save/share bridge", async () => {
    createPdfFile.mockResolvedValue({
      uri: "content://documents/masroofi-report.pdf",
      mimeType: "application/pdf",
      fileName: "masroofi-report-2026-12-12.pdf",
    });
    const entries: FinancialEntry[] = [
      {
        id: "entry-1",
        type: "credit",
        amount: 12.5,
        account: "cash",
        accountId: "cash",
        note: "Market",
        date: "2026-12-12",
        createdAt: 1,
        currencyCode: "JOD",
      },
    ];

    await generateAndSharePdf(
      "Monthly report",
      "December 2026",
      entries,
      "د.أ",
      "en",
      "western",
      [{ id: "cash", name: "Cash", kind: "cash", openingBalance: 0, createdAt: 1 }],
    );

    expect(createPdfFile).toHaveBeenCalledOnce();
    const [title, subtitle, serializedRows, fileName] = createPdfFile.mock.calls[0] as [string, string, string[], string];
    expect(title).toBe("Monthly report");
    expect(subtitle).toBe("December 2026");
    expect(fileName).toMatch(/^masroofi-report-.*\.pdf$/);
    expect(JSON.parse(serializedRows[0]!).cells).toEqual([
      "Date", "Description", "Account", "Transfer", "Debit", "Credit",
    ]);
    expect(JSON.parse(serializedRows[1]!).cells).toContain("Market");
    expect(JSON.parse(serializedRows[1]!).cells.at(-1)).toContain("JOD");
    expect(alert).toHaveBeenCalledOnce();
  });
});
