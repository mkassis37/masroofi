import type { ReactNode } from "react";

export async function getLockEnabled(): Promise<boolean> {
  return false;
}

export async function setLockEnabled(_enabled: boolean): Promise<void> {
  // Device lock is intentionally unavailable in the first bare-RN migration build.
}

export async function canUseDeviceAuthentication(): Promise<boolean> {
  return false;
}

export function AppLock({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
