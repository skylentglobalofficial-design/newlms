import assert from "node:assert/strict"
import { DEFAULT_SITE_CONTENT } from "../src/lib/site-content"
import { resolveHomepageHref, resolveHomepageLinks } from "../src/lib/homepage-links"

const content = structuredClone(DEFAULT_SITE_CONTENT)
assert.equal(resolveHomepageHref("#courses", content), "/#programmes")
assert.equal(resolveHomepageHref("/?public=1#courses", content), "/?public=1#programmes")
assert.equal(resolveHomepageHref("/course/python#curriculum", content), "/course/python#curriculum")
assert.equal(resolveHomepageHref("https://example.com/#skyai", content), "https://example.com/#skyai")
assert.equal(resolveHomepageHref("/#degrees", content, { degrees: false }), "/education")
assert.equal(resolveHomepageHref("/#programmes", content, { courses: false }), "/courses")

content.sections.skylab.visible = false
content.sections.skyai.visible = false
content.mentors.cards = []
assert.equal(resolveHomepageHref("/#skylab", content), "/labs")
assert.equal(resolveHomepageHref("/#skyai", content), null)
assert.equal(resolveHomepageHref("/#mentors", content), null)
assert.equal(resolveHomepageHref("/#testimonials", content), null)
assert.equal(resolveHomepageHref("/#learner-stories", content), null)
assert.deepEqual(resolveHomepageLinks([
  { label: "Courses", href: "#courses" }, { label: "SkyAI", href: "/#skyai" },
  { label: "Support", href: "/contact" },
], content), [{ label: "Courses", href: "/#programmes" }, { label: "Support", href: "/contact" }])

content.sections.skyai.visible = true
assert.equal(resolveHomepageHref("/#skyai", content), "/#skyai", "Republishing restores the section link")
assert.equal(resolveHomepageHref("/#degrees", content, { degrees: true }), "/#degrees", "A newly published degree restores its home preview link")
content.testimonials.entries.push({ id: "consented-example", name: "Test learner", role: "", course: "", quote: "Test fixture only", image: null, published: true, consentConfirmed: true })
assert.equal(resolveHomepageHref("/#testimonials", content), "/#learner-stories")
assert.equal(resolveHomepageHref("/#learner-stories", content), "/#learner-stories")
console.log("Homepage links: hidden sections, empty data, route fallbacks and republishing verified.")
