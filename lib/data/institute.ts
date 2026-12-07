// Mock data for now. Replace the bodies of these getters with real
// database queries; pages only depend on the function signatures.

export type Institute = {
  id: string
  name: string
  initials: string
}

export type CurrentUser = {
  name: string
  email: string
  role: string
  initials: string
}

/** Institutes the signed-in user belongs to; the first is the current one. */
export async function getUserInstitutes(): Promise<Institute[]> {
  return [
    { id: "bright-academy", name: "Bright Academy", initials: "BA" },
    { id: "pioneer-academy", name: "Pioneer Academy", initials: "PA" },
  ]
}

export async function getCurrentUser(): Promise<CurrentUser> {
  return {
    name: "Institute Owner",
    email: "owner@brightacademy.in",
    role: "Owner",
    initials: "IO",
  }
}
