import { websiteEditorConfigurationSchema } from "./editor-schema"

export const websiteSettingsConfigurationSchema = websiteEditorConfigurationSchema.superRefine((configuration, context) => {
  if (/<\s*\/?\s*[a-z][^>]*>/i.test(configuration.lead_generation.success_message)) {
    context.addIssue({ code: "custom", path: ["lead_generation", "success_message"], message: "HTML markup is not supported in the success message." })
  }
})

export function getWebsiteCanonicalPreview(hostname: string | null, path: string) {
  if (!hostname || !path.startsWith("/")) return null
  return `https://${hostname}${path}`
}

export function getWebsitePageTitlePreview(input: { page: string; pageLabel: string; websiteName: string; globalTitle: string | null; override: string | null | undefined }) {
  if (input.override?.trim()) return input.override.trim()
  if (input.page === "home") return input.globalTitle?.trim() || input.websiteName
  return `${input.pageLabel} | ${input.websiteName}`
}

export function getWebsiteWhatsAppPreviewLink(number: string | null, message: string) {
  const digits = number?.replace(/\D/g, "") ?? ""
  if (digits.length < 7 || digits.length > 15) return null
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}
