import { beforeEach, describe, expect, it, vi } from "vitest";

const { createBackupFile } = vi.hoisted(() => ({ createBackupFile: vi.fn() }));

vi.mock("react-native", () => ({ Platform: { OS: "android" } }));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { setItem: vi.fn() },
}));
vi.mock("@/lib/native-bridge", () => ({
  nativeBridge: { createBackupFile },
}));

import { writeSafetyBackup } from "../lib/backup-files";

const jsonPayload = '{"entries":[],"accounts":[]}';

describe("plain JSON safety file creation", () => {
  beforeEach(() => createBackupFile.mockReset());

  it("requires a SAF destination before allowing data replacement", async () => {
    createBackupFile.mockResolvedValue(null);

    await expect(writeSafetyBackup(jsonPayload)).rejects.toThrow(
      /Existing data was not changed/,
    );
  });

  it("saves the readable JSON safety copy as a named file", async () => {
    createBackupFile.mockResolvedValue({
      uri: "content://provider/safety.json",
      mimeType: "application/json",
      fileName: "masroofi-safety-2026-12-09.json",
    });

    await expect(writeSafetyBackup(jsonPayload)).resolves.toBeUndefined();
    expect(createBackupFile).toHaveBeenCalledWith(
      jsonPayload,
      expect.any(String),
    );
    const savedName = createBackupFile.mock.calls[0][1] as string;
    expect(savedName).toContain("masroofi-safety-");
    expect(savedName.endsWith(".json")).toBe(true);
  });
});
