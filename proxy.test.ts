import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { NextRequest } from "next/server"

import { proxy } from "./proxy"

describe("CRM route protection", () => {
  it("redirects unauthenticated professor assignment requests to login", () => {
    const response = proxy(new NextRequest("http://localhost/professor-assignments"))
    assert.equal(response.status, 307)
    assert.equal(response.headers.get("location"), "http://localhost/?next=%2Fprofessor-assignments")
    assert.equal(response.headers.get("cache-control"), "no-store")
  })
})
