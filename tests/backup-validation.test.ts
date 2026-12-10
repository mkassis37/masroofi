import { describe, expect, it } from "vitest";
import { BACKUP_VERSION, isValidBackup } from "../lib/backup-validation";

const cash = {
  id: "cash",
  name: "النقد",
  kind: "cash",
  openingBalance: 0,
  createdAt: 0,
};

const bank = {
  id: "bank",
  name: "البنك",
  kind: "bank",
  openingBalance: 0,
  createdAt: 0,
};

const validBackup = {
  schemaVersion: BACKUP_VERSION,
  entries: [],
  accounts: [cash, bank],
};

describe("backup validation", () => {
  it("accepts a valid empty ledger with the default account structure", () => {
    expect(isValidBackup(validBackup)).toBe(true);
  });

  it("rejects an empty account list instead of erasing account structure", () => {
    expect(isValidBackup({ ...validBackup, accounts: [] })).toBe(false);
  });

  it("requires both protected default account IDs and their matching kinds", () => {
    expect(isValidBackup({ ...validBackup, accounts: [cash] })).toBe(false);
    expect(isValidBackup({ ...validBackup, accounts: [{ ...cash, kind: "bank" }, bank] })).toBe(false);
    expect(isValidBackup({ ...validBackup, accounts: [cash, { ...bank, kind: "cash" }] })).toBe(false);
  });

  it("rejects an empty active currency instead of restoring a broken ledger", () => {
    expect(isValidBackup({ ...validBackup, currencyCode: "" })).toBe(false);
  });

  it("rejects malformed entry timestamps and missing category references", () => {
    const entry = {
      id: "entry-1",
      type: "debit",
      amount: 10,
      account: "cash",
      accountId: "cash",
      note: "Groceries",
      date: "2026-12-09",
      createdAt: 100,
      category: "food",
    };
    expect(isValidBackup({ ...validBackup, categories: [{ id: "food", name: "Food", color: "green", icon: "*" }], entries: [entry] })).toBe(true);
    expect(isValidBackup({ ...validBackup, entries: [{ ...entry, createdAt: "bad" }] })).toBe(false);
    expect(isValidBackup({ ...validBackup, categories: [{ id: "transport", name: "Transport", color: "blue", icon: "*" }], entries: [entry] })).toBe(false);
  });
  it("accepts the readable JSON export produced by the previous Expo app", () => {
    const legacyExport = {
      schemaVersion: 2,
      exportedAt: "2026-12-09T10:00:00.000Z",
      entries: [{
        id: "legacy-entry-1",
        type: "credit",
        amount: 12.345,
        account: "cash",
        accountId: "cash",
        note: "مشتريات المنزل",
        date: "2026-11-20",
        category: "food",
        currencyCode: "JOD",
        createdAt: 1795168800000,
      }],
      accounts: [
        { ...cash, openingBalance: 30, openingBalances: { JOD: 30 } },
        { ...bank, openingBalance: 80, openingBalances: { JOD: 80 } },
        {
          id: "bank-2",
          name: "البنك الثاني",
          kind: "bank",
          openingBalance: 5,
          openingBalances: { JOD: 5 },
          createdAt: 100,
        },
      ],
      categories: [{ id: "food", name: "طعام", color: "#0F9B8E", icon: "●" }],
      currencyCode: "JOD",
      yearlyRollovers: [],
      preferences: {
        language: "ar",
        numberStyle: "western",
        updatedAt: 1795168800000,
      },
    };

    const text = JSON.stringify(legacyExport, null, 2);
    expect(text).toContain('"amount": 12.345');
    expect(isValidBackup(JSON.parse(text))).toBe(true);
  });

});
