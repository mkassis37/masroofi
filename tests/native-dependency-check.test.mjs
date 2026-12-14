import { describe, expect, it } from "vitest";
import { findExpoPackagesInLockfile } from "../scripts/check-native-dependencies.mjs";

describe("native dependency lockfile scan", () => {
  it("detects scoped and unscoped Expo packages across blank lines", () => {
    const lockfile = `lockfileVersion: '9.0'
packages:

  expo@54.0.0:
    resolution: {integrity: sha512-example}

  '@expo/config@10.0.0':
    resolution: {integrity: sha512-example}

  react-native@0.81.5:
    resolution: {integrity: sha512-example}

snapshots:
  expo@54.0.0: {}
`;

    expect(findExpoPackagesInLockfile(lockfile)).toEqual([
      "expo@54.0.0",
      "@expo/config@10.0.0",
    ]);
  });

  it("does not confuse ordinary packages or snapshot entries for package records", () => {
    const lockfile = `packages:
  react-native@0.81.5:
    resolution: {integrity: sha512-example}
snapshots:
  expo@54.0.0: {}
`;

    expect(findExpoPackagesInLockfile(lockfile)).toEqual([]);
  });
});
