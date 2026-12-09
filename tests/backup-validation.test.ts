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
});
