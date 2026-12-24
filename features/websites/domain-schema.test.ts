import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { validateWebsiteCustomHostname, websiteDomainDnsInstructionSchema, websiteDomainStatusSchema } from "./domain-schema"

describe("WEB-CRM-08 domain input and status contracts", () => {
  it("accepts root, www and supported subdomain hostnames without rewriting them", () => {
    assert.equal(validateWebsiteCustomHostname("example.org"), null)
    assert.equal(validateWebsiteCustomHostname("www.example.org"), null)
    assert.equal(validateWebsiteCustomHostname("admissions.north.example.org"), null)
    assert.equal(validateWebsiteCustomHostname("example.org."), null)
  })

  it("rejects URL syntax, paths, wildcard hosts, ports and malformed labels", () => {
    for (const hostname of ["https://example.org", "example.org/path", "example.org?q=1", "*.example.org", "example.org:443", "-bad.example.org", "localhost"]) {
      assert.notEqual(validateWebsiteCustomHostname(hostname), null, hostname)
    }
  })

  it("uses only backend domain lifecycle states", () => {
    for (const status of ["pending_verification", "pending_dns", "provisioning_ssl", "active", "error", "disconnected"]) {
      assert.equal(websiteDomainStatusSchema.safeParse(status).success, true)
    }
    assert.equal(websiteDomainStatusSchema.safeParse("ready").success, false)
    assert.equal(websiteDomainDnsInstructionSchema.safeParse({ type: "TXT", name: "_studentconnect-verification.example.org", value: null, purpose: "studentconnect_ownership", verified: false, name_format: "absolute" }).success, true)
  })
})
