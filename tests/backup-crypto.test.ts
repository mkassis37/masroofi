import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ Platform: { OS: "web" } }));
vi.mock("../lib/native-bridge", () => ({ nativeBridge: {} }));

import {
  decryptBackupPayload,
  encryptBackupPayload,
  isEncryptedBackupPayload,
} from "../lib/backup-crypto";

const sampleBackup = JSON.stringify({
  schemaVersion: 1,
  entries: [],
  accounts: [],
});

describe("backup encryption compatibility", () => {
  it("recognizes and preserves legacy unencrypted JSON", async () => {
    expect(isEncryptedBackupPayload(sampleBackup)).toBe(false);
    await expect(decryptBackupPayload(sampleBackup, "safety-password")).resolves.toBe(sampleBackup);
  });

  it("encrypts and decrypts a backup with AES-GCM", async () => {
    const encrypted = await encryptBackupPayload(sampleBackup, "test-password-123");
    expect(isEncryptedBackupPayload(encrypted)).toBe(true);
    await expect(decryptBackupPayload(encrypted, "test-password-123")).resolves.toBe(sampleBackup);
  });

  it("rejects an unknown encrypted format instead of treating it as plaintext", async () => {
    const unsupported = JSON.stringify({ format: "future-encryption-format", entries: [], accounts: [] });
    expect(isEncryptedBackupPayload(unsupported)).toBe(false);
    await expect(decryptBackupPayload(unsupported, "test-password-123")).rejects.toThrow(/Unsupported or damaged encrypted backup/);
  });
});
