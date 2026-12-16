import type { Mode } from "../records/types";

const tokenPrefix = "totonoiri-daily-claim";

function storage() {
  // Only share a recovery token across tabs when the browser can also lock it.
  return navigator.locks ? window.localStorage : window.sessionStorage;
}

export function readClaimToken(mode: Mode, day: string) {
  try {
    const [savedDay, token] = storage().getItem(`${tokenPrefix}-${mode}`)?.split(":") ?? [];
    return savedDay === day ? token : undefined;
  } catch {
    return undefined;
  }
}

export function storeClaimToken(mode: Mode, day: string, token: string) {
  try {
    storage().setItem(`${tokenPrefix}-${mode}`, `${day}:${token}`);
  } catch { /* The active claim can still be used; abandoned claims expire. */ }
}

export function clearClaimToken(mode: Mode, day: string, token: string) {
  try {
    if (readClaimToken(mode, day) === token) storage().removeItem(`${tokenPrefix}-${mode}`);
  } catch { /* Completed consultations are also enforced by the server. */ }
}

export async function lockClaim(mode: Mode, day: string): Promise<(() => void) | undefined> {
  const locks = navigator.locks;
  if (!locks) return () => {}; // The server lease still limits concurrent tabs.
  return new Promise((resolve, reject) => {
    void locks.request(`${tokenPrefix}-${mode}-${day}`, { ifAvailable: true }, (lock) => {
      if (!lock) return resolve(undefined);
      return new Promise<void>((release) => resolve(release));
    }).catch(reject);
  });
}
