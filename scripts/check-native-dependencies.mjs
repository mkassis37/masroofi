import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const isExpoPackage = (name) => name === "expo" || name.startsWith("expo-") || name.startsWith("@expo/");

export function findExpoPackagesInLockfile(lockfile) {
  const lines = lockfile.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === "packages:");
  if (start < 0) throw new Error("pnpm-lock.yaml has no packages section");

  const matches = [];
  for (const line of lines.slice(start + 1)) {
    if (line && !/^\s/.test(line) && /^[^#][^:]*:\s*$/.test(line)) break;
    const match = line.match(/^  (.+):\s*$/);
    if (!match) continue;
    const key = match[1].replace(/^['"]|['"]$/g, "");
    const packageName = key.match(/^(@[^/]+\/[^@]+|[^@]+)@/)?.[1] ?? key;
    if (isExpoPackage(packageName)) matches.push(key);
  }
  return matches;
}

function main() {
  const manifest = JSON.parse(readFileSync("package.json", "utf8"));
  const declared = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies, ...manifest.optionalDependencies });
  const failures = [];

  for (const name of declared.filter(isExpoPackage)) failures.push(`Declared package: ${name}`);

  const lock = readFileSync("pnpm-lock.yaml", "utf8");
  for (const key of findExpoPackagesInLockfile(lock)) failures.push(`Lockfile package: ${key}`);

  const virtualStore = join("node_modules", ".pnpm");
  try {
    for (const entry of readdirSync(virtualStore)) {
      if (/^(?:expo(?:-|@)|@expo\+)/.test(entry)) failures.push(`Installed package: ${entry}`);
    }
  } catch {
    failures.push("node_modules/.pnpm is missing; install dependencies before this check");
  }

  const runtimeFiles = [
    "App.tsx",
    "babel.config.js",
    "metro.config.js",
    "constants",
    "components",
    "hooks",
    "lib",
    "screens",
    "android",
    ".github/workflows",
  ];
  const forbiddenRuntime = /(?:EXPO_PUBLIC_|EXPO_TOKEN|EAS_PROJECT_ID|from\s*["'](?:expo(?:-|\/)|@expo\/)|require\(\s*["'](?:expo(?:-|\/)|@expo\/))/;
  function inspect(path) {
    let entries;
    try { entries = readdirSync(path, { withFileTypes: true }); }
    catch { return; }
    for (const entry of entries) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      const child = join(path, entry.name);
      if (entry.isDirectory()) inspect(child);
      else if (/\.(?:[cm]?[jt]sx?)$/.test(entry.name)) {
        const source = readFileSync(child, "utf8");
        if (forbiddenRuntime.test(source)) failures.push(`Runtime reference: ${child}`);
      }
    }
  }
  for (const path of runtimeFiles) inspect(path);

  if (failures.length) {
    console.error("Native dependency check failed:\n- " + failures.join("\n- "));
    process.exitCode = 1;
  } else {
    console.log("PASS: no declared, locked, or installed Expo packages and no Expo runtime imports/config remain.");
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
