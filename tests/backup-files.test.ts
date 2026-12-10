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

describe("plain JSON safety file creation", () => {
  beforeEach(() => createBackupFile.mockReset());

  it("requires a SAF destination before allowing data replacement", async () => {
    createBackupFile.mockResolvedValue(null);

    await expect(writeSafetyBackup('{"entries":[],"accounts":[]}'))
      .rejects.toThrow(/Existing data was not changed/);
  });

  it("saves the safety copy as a named recoverable file", async () => {
    createBackupFile.mockResolvedValue({
      uri: "content://provider/safety.json",
      mimeType: "application/json",
      fileName: "masroofi-safety-2026-12-09.json",
    });

    await expect(writeSafetyBackup('{"entries":[],"accounts":[]}' )).resolves.toBeUndefined();
    expect(createBackupFile).toHaveBeenCalledWith(
      '{"entries":[],"accounts":[]} ',
      '{"entries":[],"accounts":[]} ',
      expect.stringMatching(/^masroofi-safety-\d{4}-\d{2}-\d{2}\.json$/),
    );
  });
});
