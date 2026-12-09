import { LAST_INSTITUTE_STORAGE_PREFIX } from "./constants"
import { instituteUuidSchema } from "./schema"

function getStorageKey(accountId: string): string {
  return `${LAST_INSTITUTE_STORAGE_PREFIX}${accountId}`
}

/**
 * Persists only the last selected institute UUID for an account.
 * Authentication tokens and sensitive membership data are never persisted here.
 */
export function readLastSelectedInstituteId(accountId: string): string | null {
  if (typeof window === "undefined" || !accountId) {
    return null
  }

  try {
    const raw = window.localStorage.getItem(getStorageKey(accountId))
    if (!raw) {
      return null
    }
    const parsed = instituteUuidSchema.safeParse(raw)
    if (!parsed.success) {
      window.localStorage.removeItem(getStorageKey(accountId))
      return null
    }
    return parsed.data
  } catch {
    return null
  }
}

export function saveLastSelectedInstituteId(
  accountId: string,
  instituteId: string
): void {
  if (typeof window === "undefined" || !accountId) {
    return
  }

  const parsed = instituteUuidSchema.safeParse(instituteId)
  if (!parsed.success) {
    return
  }

  try {
    window.localStorage.setItem(getStorageKey(accountId), parsed.data)
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function clearLastSelectedInstituteId(accountId: string): void {
  if (typeof window === "undefined" || !accountId) {
    return
  }

  try {
    window.localStorage.removeItem(getStorageKey(accountId))
  } catch {
    // Ignore storage errors.
  }
}

export function clearAllLastSelectedInstitutes(): void {
  if (typeof window === "undefined") {
    return
  }

  try {
    const keysToRemove: string[] = []
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i)
      if (key && key.startsWith(LAST_INSTITUTE_STORAGE_PREFIX)) {
        keysToRemove.push(key)
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key)
    }
  } catch {
    // Ignore storage errors.
  }
}
