import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import type { AxiosAdapter, AxiosResponse } from "axios"

import { findNavItem } from "@/config/navigation"
import { HttpError, configureHttpAuth, configureHttpInstitute, http } from "@/lib/http"

import {
  getWebsiteDomainsSummary,
  getWebsiteConfiguration,
  getWebsiteOverview,
  getWebsiteSlugAvailability,
  getWebsiteTemplates,
  initializeWebsite,
  saveWebsiteConfiguration,
  updateWebsiteSlug,
} from "./api"
import {
  getWebsiteAvailabilityReason,
  getWebsiteErrorMessage,
  getWebsiteSlugFeedback,
} from "./errors"
import { websiteQueryKeys } from "./keys"
import { moveWebsiteNavigationItem, moveWebsitePageSection, setWebsitePageEnabled } from "./editor-transforms"
import {
  websiteConfigurationResponseSchema,
  websiteEditorConfigurationSchema,
  websiteEditorFieldsSchema,
  websiteTemplatesResponseSchema,
} from "./editor-schema"
import {
  websiteOverviewResponseSchema,
  websiteSlugSchema,
} from "./schema"
import { websiteSettingsConfigurationSchema } from "./settings-schema"

const INSTITUTE_ID = "11111111-1111-4111-8111-111111111111"
const WEBSITE_ID = "22222222-2222-4222-8222-222222222222"

const website = {
  id: WEBSITE_ID,
  slug: "northside-academy",
  status: "draft",
  default_hostname: "northside-academy.studentconnect.com",
  default_website_url: "https://northside-academy.studentconnect.com",
  draft_revision: 1,
  published_revision: null,
  first_published_at: null,
  published_at: null,
  unpublished_at: null,
  has_unpublished_changes: false,
}

const overview = {
  configured: true,
  default_domain_suffix: "studentconnect.com",
  website,
  entitlement: { enabled: true, subscription_status: "active" },
  effective_availability: { available: false, reason: "not_published" },
  permitted_actions: {
    initialize: false,
    manage_identity: true,
    preview: false,
    publish: false,
    unpublish: false,
    revoke_content: false,
  },
}

const editorConfiguration = {
  schema_version: 2,
  template: "modern",
  branding: {
    display_name: "Northside Academy",
    logo_asset_id: null,
    favicon_asset_id: null,
  },
  appearance: {
    primary_color: "#1f4b99",
    secondary_color: "#f0a23b",
    font: "modern-sans",
    option: "clean",
  },
  header: { layout: "standard", show_branding: true, show_enquiry_cta: true, enquiry_cta_label: "Enquire now", show_public_contact: false, show_student_portal_link: false },
  pages: [
    { type: "home", enabled: true, sections: [{ type: "hero", enabled: true, layout: "split", heading: "Welcome", description: "A preserved section.", image_asset_id: null, cta_label: "Contact us", cta_action: "contact" }, { type: "featured_courses", enabled: true, layout: "cards", course_ids: ["33333333-3333-4333-8333-333333333333"] }] },
    { type: "about", enabled: true, sections: [{ type: "about", enabled: true, layout: "standard", image_asset_id: null, introduction: "Our story" }] },
    { type: "courses", enabled: true, sections: [] },
    { type: "course_details", enabled: true, sections: [] },
    { type: "faculty", enabled: true, sections: [] },
    { type: "achievements", enabled: true, sections: [] },
    { type: "contact", enabled: true, sections: [] },
  ],
  navigation: [{ page: "home", label: "Home", visible: true }],
  testimonials: [],
  footer: { layout: "standard", institute_description: "Local classes", show_quick_links: true, show_contact: true, show_social_links: false, copyright_text: "© Northside", privacy_link_enabled: true },
  contact: { phone: null, email: "office@example.test", address: null, city: null, state: null, postal_code: null, country_code: "US", whatsapp_number: null, whatsapp_message: "Hello", social_links: [] },
  lead_generation: { enabled: true, success_message: "Thanks", floating_whatsapp_enabled: true, mobile_call_enabled: true, email_enabled: true },
  privacy: { policy_mode: "institute_managed", sections: [] },
  seo: { indexing_enabled: true, default_title: null, default_description: null, social_image_asset_id: null, google_verification: null, pages: {} },
}

const templateRegistry = {
  id: "modern",
  display_name: "Modern",
  description: "A clean, responsive institute website foundation.",
  appearance: {
    fonts: ["modern-sans", "classic-serif", "geometric-sans"],
    options: ["clean", "warm", "bold"],
    default_primary_color: "#1f4b99",
    default_secondary_color: "#f0a23b",
  },
  pages: ["home", "about", "courses", "course_details", "faculty", "achievements", "contact"],
  sections: {
    home: ["hero", "institute_highlights", "about", "featured_courses", "why_choose_us", "faculty_showcase", "achievements", "testimonials", "branches", "admission_enquiry"],
    about: ["about", "institute_highlights", "why_choose_us", "faculty_showcase", "testimonials", "branches"],
    courses: ["featured_courses", "admission_enquiry"],
    course_details: ["featured_courses", "admission_enquiry"],
    faculty: ["faculty_showcase"],
    achievements: ["achievements", "testimonials"],
    contact: ["branches", "admission_enquiry"],
  },
  layouts: ["standard", "split", "centered", "cards", "minimal"],
  header_layouts: ["standard", "centered", "compact"],
  footer_layouts: ["standard", "columns", "minimal"],
  default_configuration: { template: "modern" },
}

function response(config: Parameters<AxiosAdapter>[0], data: unknown): AxiosResponse {
  return {
    status: 200,
    statusText: "OK",
    headers: {},
    config,
    data,
  } as AxiosResponse
}

describe("WEB-CRM-01 Website Workspace", () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    configureHttpAuth(null)
    configureHttpInstitute(null)
  })

  it("normalizes the supported slug format without duplicating reserved names", () => {
    assert.equal(websiteSlugSchema.parse("  Northside-Academy  "), "northside-academy")
    assert.equal(websiteSlugSchema.safeParse("ab").success, false)
    assert.equal(websiteSlugSchema.safeParse("-northside").success, false)
    assert.equal(websiteSlugSchema.safeParse("northside--academy").success, true)
    assert.equal(websiteSlugSchema.safeParse("northside-").success, false)
    // Reserved-name decisions remain with the backend availability contract.
    assert.equal(websiteSlugSchema.parse("admin"), "admin")
  })

  it("shows slug feedback only for the latest debounced value", () => {
    assert.deepEqual(
      getWebsiteSlugFeedback({
        input: "new-academy",
        debouncedSlug: "old-academy",
        isChecking: false,
        isError: false,
        result: { valid: true, available: true },
      }),
      { state: "waiting", message: "Waiting to check this address…" }
    )
    assert.equal(
      getWebsiteSlugFeedback({
        input: "admin",
        debouncedSlug: "admin",
        isChecking: false,
        isError: false,
        result: { valid: false, available: false },
      }).state,
      "reserved"
    )
    assert.equal(
      getWebsiteSlugFeedback({
        input: "northside-academy",
        debouncedSlug: "northside-academy",
        isChecking: false,
        isError: false,
        result: { valid: true, available: false },
      }).state,
      "taken"
    )
  })

  it("keeps website cache entries institute-scoped and wires the guarded route", () => {
    assert.notDeepEqual(
      websiteQueryKeys.overview(INSTITUTE_ID),
      websiteQueryKeys.overview("33333333-3333-4333-8333-333333333333")
    )
    const navItem = findNavItem("/website")
    assert.equal(navItem?.title, "Website")
    assert.deepEqual(navItem?.access?.anyPermissions, ["website.read"])
    assert.equal(findNavItem("/website/editor")?.title, "Website Editor")
    assert.equal(findNavItem("/website/content")?.title, "Public Content")
    assert.deepEqual(findNavItem("/website/content")?.access?.anyPermissions, ["website.content.read"])
    assert.equal(findNavItem("/website/settings")?.title, "Website Settings")
    assert.deepEqual(findNavItem("/website/settings")?.access?.anyPermissions, ["website.read"])
    assert.equal(findNavItem("/website/domains")?.title, "Domains")
    assert.deepEqual(findNavItem("/website/domains")?.access?.anyPermissions, ["website.read"])
    assert.notDeepEqual(
      websiteQueryKeys.configuration(INSTITUTE_ID),
      websiteQueryKeys.configuration("33333333-3333-4333-8333-333333333333")
    )
  })

  it("parses an unconfigured overview as a successful empty state", () => {
    const result = websiteOverviewResponseSchema.parse({
      data: {
        configured: false,
        website: null,
        entitlement: { enabled: true, subscription_status: "active" },
        effective_availability: { available: false, reason: "not_published" },
        permitted_actions: {
          initialize: true,
          manage_identity: false,
          preview: false,
          publish: false,
          unpublish: false,
          revoke_content: false,
        },
      },
    })
    assert.equal(result.data.configured, false)
    assert.equal(result.data.website, null)
    assert.equal(result.data.permitted_actions.initialize, true)
  })

  it("uses exact website API paths, institute context, query and request bodies", async () => {
    const requests: Array<{
      method: string
      url: string
      params: unknown
      body: unknown
      instituteId: unknown
    }> = []
    configureHttpAuth({
      getAccessToken: () => "scoped-test-token",
      refreshAccessToken: async () => "scoped-test-token",
    })
    configureHttpInstitute({
      getActiveInstituteId: () => INSTITUTE_ID,
      isTransitioning: () => false,
      getInstituteEpoch: () => 1,
      getRequestSignal: () => undefined,
    })

    const adapter: AxiosAdapter = async (config) => {
      requests.push({
        method: (config.method ?? "get").toUpperCase(),
        url: config.url ?? "",
        params: config.params,
        body: typeof config.data === "string" ? JSON.parse(config.data) : config.data,
        instituteId: config.headers?.get?.("X-Institute-Id"),
      })
      if (config.url?.endsWith("/website/slug-availability")) {
        return response(config, { data: { valid: true, available: true } })
      }
      if (config.url?.endsWith("/website/domains")) {
        return response(config, {
          data: {
            default_domain_suffix: "studentconnect.com",
            default_hostname: website.default_hostname,
            default_website_url: website.default_website_url,
            configured_primary_hostname: null,
            effective_primary_hostname: website.default_hostname,
            effective_primary_url: website.default_website_url,
            domains: [],
            entitlement: { custom_domain_enabled: false },
            website_available: false,
          },
        })
      }
      if (config.method === "post" || config.method === "patch") {
        return response(config, { data: { configured: true, website } })
      }
      return response(config, { data: overview })
    }
    http.defaults.adapter = adapter

    assert.equal((await getWebsiteOverview(INSTITUTE_ID)).website?.slug, website.slug)
    assert.equal((await getWebsiteDomainsSummary(INSTITUTE_ID)).effective_primary_hostname, website.default_hostname)
    assert.deepEqual(await getWebsiteSlugAvailability(INSTITUTE_ID, "Northside-Academy"), {
      valid: true,
      available: true,
    })
    await initializeWebsite(INSTITUTE_ID, { slug: "northside-academy" })
    await updateWebsiteSlug(INSTITUTE_ID, "northside-academy-2")

    assert.deepEqual(
      requests.map(({ method, url }) => [method, url]),
      [
        ["GET", `/institutes/${INSTITUTE_ID}/website`],
        ["GET", `/institutes/${INSTITUTE_ID}/website/domains`],
        ["GET", `/institutes/${INSTITUTE_ID}/website/slug-availability`],
        ["POST", `/institutes/${INSTITUTE_ID}/website/initialize`],
        ["PATCH", `/institutes/${INSTITUTE_ID}/website/slug`],
      ]
    )
    assert.deepEqual(requests[2].params, { slug: "northside-academy" })
    assert.deepEqual(requests[3].body, { slug: "northside-academy" })
    assert.deepEqual(requests[4].body, { slug: "northside-academy-2" })
    assert.ok(requests.every((request) => request.instituteId === INSTITUTE_ID))
  })

  it("does not turn API errors into an unconfigured result", async () => {
    configureHttpAuth({
      getAccessToken: () => "scoped-test-token",
      refreshAccessToken: async () => "scoped-test-token",
    })
    configureHttpInstitute({
      getActiveInstituteId: () => INSTITUTE_ID,
      isTransitioning: () => false,
      getInstituteEpoch: () => 1,
      getRequestSignal: () => undefined,
    })
    http.defaults.adapter = async (config) => {
      throw {
        isAxiosError: true,
        config,
        response: {
          status: 403,
          statusText: "Forbidden",
          headers: {},
          config,
          data: { error: { code: "PERMISSION_DENIED", message: "No website read access" } },
        },
      }
    }
    await assert.rejects(getWebsiteOverview(INSTITUTE_ID), (error: unknown) => {
      assert.ok(error instanceof HttpError)
      assert.equal(error.status, 403)
      assert.equal(error.code, "PERMISSION_DENIED")
      return true
    })
  })

  it("explains effective unavailability and maps slug race errors", () => {
    assert.match(getWebsiteAvailabilityReason("subscription_unavailable") ?? "", /business operations/i)
    assert.match(getWebsiteErrorMessage(new HttpError("taken", { code: "WEBSITE_SLUG_TAKEN" })), /just claimed/i)
    assert.match(getWebsiteErrorMessage(new HttpError("locked", { code: "WEBSITE_SLUG_LOCKED" })), /locked after its first publication/i)
  })
})

describe("WEB-CRM-03 Website configuration editor", () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    configureHttpAuth(null)
    configureHttpInstitute(null)
  })

  it("validates registry page, section, and layout values and preserves unrelated configuration", () => {
    const templates = websiteTemplatesResponseSchema.parse({ data: { templates: [templateRegistry] } })
    assert.equal(templates.data.templates[0].id, "modern")
    assert.deepEqual(templates.data.templates[0].appearance.fonts, ["modern-sans", "classic-serif", "geometric-sans"])
    assert.deepEqual(templates.data.templates[0].pages, ["home", "about", "courses", "course_details", "faculty", "achievements", "contact"])
    assert.deepEqual(templates.data.templates[0].layouts, ["standard", "split", "centered", "cards", "minimal"])
    assert.equal(websiteEditorFieldsSchema.safeParse({ displayName: "", primaryColor: "red", secondaryColor: "#ffffff", font: "custom" }).success, false)
    const parsed = websiteEditorConfigurationSchema.parse(editorConfiguration)
    const edited = websiteEditorConfigurationSchema.parse({
      ...parsed,
      branding: { ...parsed.branding, display_name: "Northside Learning" },
      appearance: { ...parsed.appearance, primary_color: "#123456" },
    })
    assert.equal(edited.branding.logo_asset_id, null)
    assert.deepEqual(edited.pages, editorConfiguration.pages)
    assert.deepEqual(edited.navigation, editorConfiguration.navigation)
    assert.deepEqual(edited.header, editorConfiguration.header)
    assert.deepEqual(edited.testimonials, editorConfiguration.testimonials)
    assert.deepEqual(edited.footer, editorConfiguration.footer)
    assert.deepEqual(edited.contact, editorConfiguration.contact)
    assert.deepEqual(edited.lead_generation, editorConfiguration.lead_generation)
    assert.deepEqual(edited.privacy, editorConfiguration.privacy)
    assert.deepEqual(edited.seo, editorConfiguration.seo)
    assert.deepEqual(edited.pages[0].sections[1], editorConfiguration.pages[0].sections[1])
    assert.equal(websiteEditorConfigurationSchema.safeParse({ ...parsed, pages: parsed.pages.map((page) => page.type === "home" ? { ...page, enabled: false } : page) }).success, false)
    assert.equal(websiteEditorConfigurationSchema.safeParse({ ...parsed, pages: parsed.pages.map((page) => page.type === "about" ? { ...page, sections: [{ type: "hero", enabled: true, layout: "standard", image_asset_id: null }] } : page) }).success, false)
    assert.equal(websiteEditorConfigurationSchema.safeParse({ ...parsed, pages: parsed.pages.map((page) => page.type === "home" ? { ...page, sections: [...page.sections, page.sections[0]] } : page) }).success, false)
    assert.equal(websiteEditorConfigurationSchema.safeParse({ ...parsed, navigation: [{ page: "course_details", label: "Course details", visible: true }] }).success, false)
    assert.equal(websiteEditorConfigurationSchema.safeParse({ ...parsed, seo: { ...parsed.seo, mode: "deferred" } }).success, true)
  })

  it("keeps disabled page configuration and section content stable while moving ordered items", () => {
    const withAboutNav = websiteEditorConfigurationSchema.parse({
      ...editorConfiguration,
      navigation: [
        { page: "home", label: "Start", visible: true },
        { page: "about", label: "Our story", visible: true },
      ],
    })
    const disabled = setWebsitePageEnabled(withAboutNav, "about", false)
    assert.equal(disabled.pages.find((page) => page.type === "about")?.sections[0].type, "about")
    assert.deepEqual(disabled.navigation[1], { page: "about", label: "Our story", visible: false })
    assert.equal(setWebsitePageEnabled(disabled, "home", false), disabled)
    const movedSections = moveWebsitePageSection(withAboutNav, "home", 0, 1)
    assert.equal(movedSections.pages[0].sections[0].type, "featured_courses")
    assert.deepEqual((movedSections.pages[0].sections[0] as { course_ids: string[] }).course_ids, ["33333333-3333-4333-8333-333333333333"])
    const movedNavigation = moveWebsiteNavigationItem(withAboutNav, 1, -1)
    assert.deepEqual(movedNavigation.navigation.map((item) => item.page), ["about", "home"])
    assert.equal(moveWebsiteNavigationItem(withAboutNav, 0, -1), withAboutNav)
  })

  it("validates website settings without allowing success-message markup or unsupported verification values", () => {
    assert.equal(websiteSettingsConfigurationSchema.safeParse(editorConfiguration).success, true)
    assert.equal(websiteSettingsConfigurationSchema.safeParse({ ...editorConfiguration, lead_generation: { ...editorConfiguration.lead_generation, success_message: "<script>alert(1)</script>" } }).success, false)
    assert.equal(websiteSettingsConfigurationSchema.safeParse({ ...editorConfiguration, seo: { ...editorConfiguration.seo, google_verification: "<meta>" } }).success, false)
    assert.equal(websiteSettingsConfigurationSchema.safeParse({ ...editorConfiguration, contact: { ...editorConfiguration.contact, social_links: [{ platform: "instagram", url: "javascript:alert(1)" }] } }).success, false)
  })

  it("loads templates and configuration and saves the complete configuration with expected revision", async () => {
    const requests: Array<{ method: string; url: string; body: unknown; instituteId: unknown }> = []
    configureHttpAuth({
      getAccessToken: () => "scoped-test-token",
      refreshAccessToken: async () => "scoped-test-token",
    })
    configureHttpInstitute({
      getActiveInstituteId: () => INSTITUTE_ID,
      isTransitioning: () => false,
      getInstituteEpoch: () => 1,
      getRequestSignal: () => undefined,
    })
    http.defaults.adapter = async (config) => {
      const body = typeof config.data === "string" ? JSON.parse(config.data) : config.data
      requests.push({
        method: (config.method ?? "get").toUpperCase(),
        url: config.url ?? "",
        body,
        instituteId: config.headers?.get?.("X-Institute-Id"),
      })
      if (config.url?.endsWith("/website/templates")) {
        return response(config, { data: { templates: [templateRegistry] } })
      }
      const configData = {
        website: { id: WEBSITE_ID, slug: website.slug },
        revision: config.method === "put" ? 2 : 1,
        schema_version: 2,
        configuration: body && config.method === "put" ? body.configuration : editorConfiguration,
      }
      return response(config, config.method === "put"
        ? { data: configData }
        : { data: { ...configData, effective_navigation: [{ page: "home", label: "Home", visible: true }], upgrade_available: false } })
    }

    const templates = await getWebsiteTemplates(INSTITUTE_ID)
    const loaded = await getWebsiteConfiguration(INSTITUTE_ID)
    const updated = await saveWebsiteConfiguration(INSTITUTE_ID, loaded.revision, {
      ...loaded.configuration,
      branding: { ...loaded.configuration.branding, display_name: "Northside Learning" },
    })
    assert.equal(templates[0].id, "modern")
    assert.equal(loaded.revision, 1)
    assert.equal(updated.revision, 2)
    assert.equal(updated.configuration.branding.display_name, "Northside Learning")
    assert.deepEqual(updated.configuration.pages, editorConfiguration.pages)
    assert.deepEqual(
      requests.map(({ method, url }) => [method, url]),
      [
        ["GET", `/institutes/${INSTITUTE_ID}/website/templates`],
        ["GET", `/institutes/${INSTITUTE_ID}/website/configuration`],
        ["PUT", `/institutes/${INSTITUTE_ID}/website/configuration`],
      ]
    )
    assert.equal((requests[2].body as { expected_revision: number }).expected_revision, 1)
    assert.deepEqual(
      (requests[2].body as { configuration: typeof editorConfiguration }).configuration.pages,
      editorConfiguration.pages
    )
    assert.ok(requests.every((request) => request.instituteId === INSTITUTE_ID))
    assert.equal(websiteConfigurationResponseSchema.safeParse({ data: loaded }).success, true)
  })

  it("maps stale draft revisions to actionable reload guidance", () => {
    assert.match(
      getWebsiteErrorMessage(new HttpError("stale", { code: "WEBSITE_DRAFT_REVISION_CONFLICT" })),
      /changed elsewhere/i
    )
  })
})
