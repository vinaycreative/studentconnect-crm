import assert from "node:assert/strict"
import test from "node:test"

import { getWebsiteCanonicalPreview, getWebsitePageTitlePreview, getWebsiteWhatsAppPreviewLink } from "./settings-schema"

test("canonical preview uses the backend-supplied primary origin and fixed path", () => {
  assert.equal(getWebsiteCanonicalPreview("http://academy.localhost:3002/", "/about"), "http://academy.localhost:3002/about")
  assert.equal(getWebsiteCanonicalPreview("https://academy.example.org/", "/about"), "https://academy.example.org/about")
  assert.equal(getWebsiteCanonicalPreview(null, "/about"), null)
  assert.equal(getWebsiteCanonicalPreview("https://academy.example.org/", "//evil.example"), null)
  assert.equal(getWebsiteCanonicalPreview("javascript:alert(1)", "/about"), null)
})

test("page title preview follows page override and documented fallback order", () => {
  assert.equal(getWebsitePageTitlePreview({ page: "home", pageLabel: "Home", websiteName: "Alpha Academy", globalTitle: null, override: null }), "Alpha Academy")
  assert.equal(getWebsitePageTitlePreview({ page: "about", pageLabel: "About", websiteName: "Alpha Academy", globalTitle: "Default title", override: null }), "About | Alpha Academy")
  assert.equal(getWebsitePageTitlePreview({ page: "about", pageLabel: "About", websiteName: "Alpha Academy", globalTitle: null, override: " About us " }), "About us")
})

test("WhatsApp preview links normalize the phone and URL-encode the message", () => {
  assert.equal(getWebsiteWhatsAppPreviewLink("+1 (415) 555-0123", "Hello & welcome"), "https://wa.me/14155550123?text=Hello%20%26%20welcome")
  assert.equal(getWebsiteWhatsAppPreviewLink("12", "Hello"), null)
})
