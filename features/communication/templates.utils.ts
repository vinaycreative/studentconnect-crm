import type { TemplateApprovalStatus } from "./communication.types"
import type { TemplateStatus } from "./templates.types"

export function getTemplateStatusBadge(status: TemplateStatus): {
  label: string
  tone: "success" | "warning" | "danger" | "neutral"
} {
  switch (status) {
    case "active":
      return { label: "Active", tone: "success" }
    case "draft":
      return { label: "Draft", tone: "warning" }
    case "disabled":
      return { label: "Disabled", tone: "neutral" }
    case "archived":
      return { label: "Archived", tone: "neutral" }
  }
}

export function getApprovalStatusBadge(status: TemplateApprovalStatus): {
  label: string
  tone: "success" | "warning" | "danger" | "neutral"
} {
  switch (status) {
    case "approved":
      return { label: "Approved", tone: "success" }
    case "pending_approval":
      return { label: "Pending approval", tone: "warning" }
    case "rejected":
      return { label: "Rejected", tone: "danger" }
    case "revoked":
      return { label: "Revoked", tone: "danger" }
    case "paused":
      return { label: "Paused", tone: "warning" }
    case "not_submitted":
      return { label: "Not submitted", tone: "neutral" }
  }
}

export function formatTemplatePlaceholder(variableId: string): string {
  return `{{${variableId}}}`
}
