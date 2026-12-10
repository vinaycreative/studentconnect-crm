import { instituteQueryKeys } from "@/features/institutes/keys"

export const settingsQueryKeys = {
  institute: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "settings", "institute"),
}
