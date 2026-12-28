import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { findNavItem, isNavItemActive, navGroups, settingsNavItem } from "@/config/navigation"
import {
  canAccessRequirement,
  type SelfAuthorizationResult,
} from "@/features/institutes"
import { HttpError } from "@/lib/http"

import {
  buildCommunicationQueryParams,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
} from "./api"
import {
  announcementStatusSchema,
  communicationPaginationParamsSchema,
  communicationPaginationSchema,
  communicationRequestStatusSchema,
  deliveryStatusSchema,
} from "./communication.schema"
import {
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_ROUTES,
  COMMUNICATION_SETTINGS_ROUTES,
  COMMUNICATION_USAGE_ROUTES,
} from "./constants"
import {
  classifyCommunicationError,
  getCommunicationErrorMessage,
  isCommunicationPermissionError,
  isCommunicationSubscriptionError,
} from "./errors"
import {
  getCommunicationSettingsNavItems,
  isCommunicationSettingsItemActive,
  resolveDefaultCommunicationSettingsHref,
} from "./components/communication-settings-layout"
import {
  LEGACY_COMMUNICATION_REDIRECTS,
  buildLegacyRedirectUrl,
  resolveLegacyCommunicationRedirect,
} from "./redirect"
import { communicationQueryKeys } from "./keys"

const INST_A = "11111111-1111-4111-8111-111111111111"
const INST_B = "22222222-2222-4222-8222-222222222222"

function makeAuth(permissions: string[], isOwner = false): SelfAuthorizationResult {
  return {
    institute_id: INST_A,
    is_owner: isOwner,
    branch_access: {
      branch_access_type: isOwner ? "all" : "selected",
      is_all_branches: isOwner,
      branch_ids: [],
      branches: [],
    },
    roles: [],
    effective_permissions: permissions,
  } as unknown as SelfAuthorizationResult
}

describe("communication foundation", () => {
  it("scopes all query keys under the active institute root", () => {
    const keyA = communicationQueryKeys.requests(INST_A)
    const keyB = communicationQueryKeys.requests(INST_B)
    assert.deepEqual(keyA.slice(0, 3), ["institute", INST_A, "communication"])
    assert.deepEqual(keyB.slice(0, 3), ["institute", INST_B, "communication"])
    assert.notDeepEqual(keyA, keyB)
  })

  it("validates institute IDs and cleans query parameters", () => {
    assert.equal(
      communicationInstitutePath(INST_A, "/communication/requests"),
      `/institutes/${INST_A}/communication/requests`
    )
    assert.throws(
      () => communicationInstitutePath("not-a-uuid", "/communication/requests"),
      (error: unknown) =>
        error instanceof HttpError && error.code === "VALIDATION_ERROR"
    )
    assert.deepEqual(
      buildCommunicationQueryParams({
        limit: 25,
        offset: 50,
        status: "  draft ",
        empty: "   ",
        ignored: undefined,
      }),
      { limit: 25, offset: 50, status: "draft" }
    )
    assert.equal(buildCommunicationQueryParams(undefined), undefined)
  })

  it("parses documented pagination, status, and data envelopes", () => {
    assert.deepEqual(communicationPaginationParamsSchema.parse({}), {
      limit: 20,
      offset: 0,
    })
    assert.equal(
      communicationPaginationParamsSchema.safeParse({ limit: 101 }).success,
      false
    )
    assert.equal(
      communicationPaginationSchema.safeParse({
        limit: 20,
        offset: 0,
        total: 3,
        has_more: false,
      }).success,
      true
    )
    assert.equal(announcementStatusSchema.safeParse("published").success, true)
    assert.equal(
      communicationRequestStatusSchema.safeParse("partially_completed").success,
      true
    )
    assert.equal(deliveryStatusSchema.safeParse("uncertain").success, true)
    assert.equal(deliveryStatusSchema.safeParse("unknown_state").success, false)

    const parsed = parseCommunicationDataEnvelope(
      communicationPaginationSchema,
      {
        data: { limit: 20, offset: 0, total: 0, has_more: false },
      }
    )
    assert.equal(parsed.total, 0)
  })

  it("separates permission denials from subscription restrictions", () => {
    const permissionError = new HttpError("Denied", {
      status: 403,
      code: "PERMISSION_DENIED",
    })
    const subscriptionError = new HttpError("Sub required", {
      status: 403,
      code: "SUBSCRIPTION_REQUIRED",
    })
    const entitlementError = new HttpError("Disabled", {
      status: 403,
      code: "ENTITLEMENT_DISABLED",
    })

    assert.equal(classifyCommunicationError(permissionError), "permission_denied")
    assert.equal(isCommunicationPermissionError(permissionError), true)
    assert.equal(isCommunicationSubscriptionError(permissionError), false)

    assert.equal(
      classifyCommunicationError(subscriptionError),
      "subscription_required"
    )
    assert.equal(isCommunicationPermissionError(subscriptionError), false)
    assert.equal(isCommunicationSubscriptionError(subscriptionError), true)

    assert.equal(
      classifyCommunicationError(entitlementError),
      "entitlement_disabled"
    )
    assert.equal(isCommunicationSubscriptionError(entitlementError), true)
    assert.match(
      getCommunicationErrorMessage(
        new HttpError("Blocked", {
          status: 409,
          code: "UNCERTAIN_DELIVERY_NOT_RETRYABLE",
        })
      ),
      /reconciliation/i
    )
  })

  it("registers approved Communication sidebar routes with exact active matching", () => {
    const group = navGroups.find((entry) => entry.label === "Communication")
    assert.ok(group, "Expected Communication nav group")
    assert.deepEqual(
      group.items.map((item) => item.title),
      ["Overview", "Messages", "Announcements", "History", "Settings"]
    )
    assert.deepEqual(
      group.items.map((item) => item.href),
      [
        "/communication",
        "/communication/messages",
        "/communication/announcements",
        "/communication/history",
        "/communication/settings",
      ]
    )

    assert.equal(isNavItemActive("/communication", "/communication", true), true)
    assert.equal(
      isNavItemActive("/communication/messages", "/communication", true),
      false
    )
    assert.equal(findNavItem("/communication")?.href, "/communication")
    assert.equal(
      findNavItem("/communication/messages")?.href,
      "/communication/messages"
    )
    assert.equal(
      findNavItem("/communication/history")?.title,
      "History"
    )
    assert.equal(
      findNavItem("/communication/settings")?.title,
      "Settings"
    )
    assert.equal(
      findNavItem("/communication/settings/channels/providers")?.href,
      "/communication/settings"
    )
  })

  it("exposes the five approved secondary settings sections and resolves safe default landings", () => {
    const fullAdmin = {
      canManageSettings: true,
      canViewProviders: true,
      canViewTemplates: true,
      canViewUsageOrCredits: true,
      canViewUsageOverview: true,
      canViewCredits: true,
    }
    assert.deepEqual(
      getCommunicationSettingsNavItems(fullAdmin).map((item) => item.label),
      [
        "Automation",
        "Notifications",
        "Channels",
        "Templates",
        "Usage & Credits",
      ]
    )
    assert.equal(
      resolveDefaultCommunicationSettingsHref(fullAdmin),
      "/communication/settings/automation"
    )

    const providerOnly = {
      canManageSettings: false,
      canViewProviders: true,
      canViewTemplates: false,
      canViewUsageOrCredits: false,
      canViewUsageOverview: false,
      canViewCredits: false,
    }
    assert.deepEqual(
      getCommunicationSettingsNavItems(providerOnly).map((item) => item.label),
      ["Notifications", "Channels"]
    )
    assert.equal(
      resolveDefaultCommunicationSettingsHref(providerOnly),
      "/communication/settings/channels/providers"
    )

    const templatesOnly = {
      canManageSettings: false,
      canViewProviders: false,
      canViewTemplates: true,
      canViewUsageOrCredits: false,
      canViewUsageOverview: false,
      canViewCredits: false,
    }
    assert.deepEqual(
      getCommunicationSettingsNavItems(templatesOnly).map((item) => item.label),
      ["Notifications", "Templates"]
    )
    assert.equal(
      resolveDefaultCommunicationSettingsHref(templatesOnly),
      "/communication/settings/templates"
    )

    const creditsOnly = {
      canManageSettings: false,
      canViewProviders: false,
      canViewTemplates: false,
      canViewUsageOrCredits: true,
      canViewUsageOverview: false,
      canViewCredits: true,
    }
    assert.equal(
      resolveDefaultCommunicationSettingsHref(creditsOnly),
      "/communication/settings/usage/credits"
    )

    const restrictedEmployee = {
      canManageSettings: false,
      canViewProviders: false,
      canViewTemplates: false,
      canViewUsageOrCredits: false,
      canViewUsageOverview: false,
      canViewCredits: false,
    }
    assert.deepEqual(
      getCommunicationSettingsNavItems(restrictedEmployee).map((item) => item.label),
      ["Notifications"]
    )
    assert.equal(
      resolveDefaultCommunicationSettingsHref(restrictedEmployee),
      "/communication/settings/notifications"
    )

    assert.equal(
      isCommunicationSettingsItemActive(
        "/communication/settings/channels/providers",
        "/communication/settings/channels"
      ),
      true
    )
    assert.equal(
      isCommunicationSettingsItemActive(
        "/communication/settings/notifications",
        "/communication/settings/channels"
      ),
      false
    )
  })

  it("preserves single and multi-value query parameters on legacy redirects", () => {
    assert.equal(buildLegacyRedirectUrl("/communication/history"), "/communication/history")
    assert.equal(
      buildLegacyRedirectUrl("/communication/history", {
        request_id: INST_A,
      }),
      `/communication/history?request_id=${INST_A}`
    )
    assert.equal(
      buildLegacyRedirectUrl("/communication/settings/channels/providers", {
        channel: ["sms", "whatsapp"],
        empty: undefined,
      }),
      "/communication/settings/channels/providers?channel=sms&channel=whatsapp"
    )

    // Ensure proxy legacy redirects never loop (no target is itself a legacy source).
    for (const [source, target] of Object.entries(LEGACY_COMMUNICATION_REDIRECTS)) {
      assert.notEqual(source, target)
      assert.equal(
        resolveLegacyCommunicationRedirect(target),
        null,
        `Redirect loop detected for ${source} -> ${target}`
      )
    }
    assert.equal(
      resolveLegacyCommunicationRedirect(
        "/communication/deliveries",
        `?request_id=${INST_A}`
      ),
      `/communication/history?request_id=${INST_A}`
    )
    assert.equal(
      resolveLegacyCommunicationRedirect("/communication/history"),
      null
    )
  })

  it("gates communication and settings routes using documented permissions only", () => {
    const readerAuth = makeAuth([COMMUNICATION_PERMISSIONS.requestsRead])
    const providerAuth = makeAuth([COMMUNICATION_PERMISSIONS.providersRead])
    const announcementsOnlyAuth = makeAuth([
      COMMUNICATION_PERMISSIONS.announcementsRead,
    ])
    const noAccessAuth = makeAuth([])

    assert.equal(
      canAccessRequirement(readerAuth, findNavItem("/communication")?.access),
      true
    )
    assert.equal(
      canAccessRequirement(
        readerAuth,
        findNavItem("/communication/messages")?.access
      ),
      true
    )
    assert.equal(
      canAccessRequirement(
        readerAuth,
        findNavItem("/communication/announcements")?.access
      ),
      false
    )
    assert.equal(
      canAccessRequirement(
        readerAuth,
        findNavItem("/communication/settings")?.access
      ),
      true
    )
    assert.equal(
      canAccessRequirement(
        providerAuth,
        findNavItem("/communication/settings")?.access
      ),
      true
    )
    assert.equal(
      canAccessRequirement(
        announcementsOnlyAuth,
        findNavItem("/communication/settings")?.access
      ),
      false
    )
    // Global CRM Settings no longer duplicates communication settings cards.
    assert.equal(
      canAccessRequirement(readerAuth, settingsNavItem.access),
      false
    )
    assert.equal(
      canAccessRequirement(providerAuth, settingsNavItem.access),
      false
    )
    assert.equal(
      canAccessRequirement(noAccessAuth, settingsNavItem.access),
      false
    )

    // Confirmed against backend credit-purchases.routes.ts:17 (`communication.credits.purchase`).
    // Ensure no invented `communication.credits.manage` key exists.
    const allKnownPermissions = Object.values(COMMUNICATION_PERMISSIONS)
    assert.equal(allKnownPermissions.includes("communication.credits.purchase"), true)
    assert.equal(allKnownPermissions.includes("communication.credits.manage" as never), false)

    // Verify self-scoped preferences route explicitly opts out of permission/subscription requirements.
    assert.equal(COMMUNICATION_SETTINGS_ROUTES.preferences.requireSubscription, false)
    assert.equal(
      "anyPermissions" in COMMUNICATION_SETTINGS_ROUTES.preferences,
      false
    )
    assert.equal(COMMUNICATION_SETTINGS_ROUTES.notifications.requireSubscription, false)
    assert.equal(
      "anyPermissions" in COMMUNICATION_SETTINGS_ROUTES.notifications,
      false
    )
    assert.equal(COMMUNICATION_ROUTES.automations.anyPermissions?.[0], "communication.settings.manage")
    assert.equal(COMMUNICATION_USAGE_ROUTES.transactions.anyPermissions?.[0], "communication.accounting.read")
  })
})
