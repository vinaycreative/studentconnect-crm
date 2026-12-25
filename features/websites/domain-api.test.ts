import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import type { AxiosAdapter, AxiosResponse } from "axios"

import { configureHttpAuth, configureHttpInstitute, http } from "@/lib/http"

import { createWebsiteDomain, disconnectWebsiteDomain, getWebsiteDomain, selectWebsitePrimaryDomain, verifyWebsiteDomain } from "./api"

const instituteId = "11111111-1111-4111-8111-111111111111"
const domainId = "22222222-2222-4222-8222-222222222222"
const domain = {
  id: domainId,
  hostname: "www.example.org",
  registrable_domain: "example.org",
  status: "pending_verification",
  is_primary: false,
  verification_token: "test-only-token",
  verified: false,
  active: false,
  provider: {
    status: "pending_verification",
    ownership_verified: false,
    provider_verified: false,
    dns_routing_verified: false,
    https_ready: false,
    dns_instructions: [{ type: "TXT", name: "_studentconnect-verification.www.example.org", value: "test-only-token", purpose: "studentconnect_ownership", verified: false, name_format: "absolute" }],
    provider_verification: [],
    last_checked_at: null,
    status_is_last_known: true,
    error_code: null,
    cleanup_pending: false,
  },
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
  permitted_actions: { disconnect: true, verify: true },
}

function response(config: Parameters<AxiosAdapter>[0], data: unknown): AxiosResponse {
  return { data, status: 200, statusText: "OK", headers: {}, config }
}

describe("WEB-CRM-08 domain API", () => {
  const originalAdapter = http.defaults.adapter
  afterEach(() => { http.defaults.adapter = originalAdapter; configureHttpAuth(null); configureHttpInstitute(null) })

  it("uses institute-scoped backend domain routes and validates returned DNS data", async () => {
    const requests: { method: string; url: string; body: unknown; institute: unknown }[] = []
    configureHttpAuth({ getAccessToken: () => "test-token", refreshAccessToken: async () => "test-token" })
    configureHttpInstitute({ getActiveInstituteId: () => instituteId, isTransitioning: () => false, getInstituteEpoch: () => 1, getRequestSignal: () => undefined })
    http.defaults.adapter = async (config) => {
      requests.push({ method: (config.method ?? "get").toUpperCase(), url: config.url ?? "", body: typeof config.data === "string" ? JSON.parse(config.data) : config.data, institute: config.headers?.get?.("X-Institute-Id") })
      if (config.url?.endsWith("/verify")) return response(config, { data: { domain: { ...domain, provider: { ...domain.provider, last_checked_at: "2026-01-02T00:00:00.000Z" } } } })
      if (config.url?.endsWith("/primary")) return response(config, { data: { configured_primary_hostname: "www.example.org", effective_primary_hostname: "www.example.org", effective_primary_url: "https://www.example.org" } })
      if (config.method === "delete") return response(config, { data: { domain: { id: domainId, hostname: domain.hostname, status: "disconnected", cleanup_pending: true, error_code: "VERCEL_TIMEOUT" } } })
      if (config.method === "post") return response(config, { data: { domain } })
      return response(config, { data: { domain } })
    }

    assert.equal((await createWebsiteDomain(instituteId, domain.hostname)).id, domainId)
    assert.equal((await getWebsiteDomain(instituteId, domainId)).provider.dns_instructions[0]?.purpose, "studentconnect_ownership")
    assert.equal((await verifyWebsiteDomain(instituteId, domainId)).id, domainId)
    assert.equal((await selectWebsitePrimaryDomain(instituteId, domainId)).effective_primary_hostname, domain.hostname)
    assert.equal((await disconnectWebsiteDomain(instituteId, domainId)).cleanup_pending, true)
    assert.deepEqual(requests.map((item) => [item.method, item.url]), [
      ["POST", `/institutes/${instituteId}/website/domains`],
      ["GET", `/institutes/${instituteId}/website/domains/${domainId}`],
      ["POST", `/institutes/${instituteId}/website/domains/${domainId}/verify`],
      ["PUT", `/institutes/${instituteId}/website/domains/primary`],
      ["DELETE", `/institutes/${instituteId}/website/domains/${domainId}`],
    ])
    assert.deepEqual(requests[0].body, { hostname: domain.hostname })
    assert.deepEqual(requests[3].body, { domain_id: domainId })
    assert.ok(requests.every((item) => item.institute === instituteId))
  })
})
