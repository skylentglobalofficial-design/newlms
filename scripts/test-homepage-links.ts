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
assert.equal(resolveHomepageHref("#platform-overview", content), "/#platform-overview", "A local dialog link must work from another page")
assert.equal(resolveHomepageHref("/#platform-overview", content), "/#platform-overview")
assert.equal(resolveHomepageHref("/?public=1&campaign=welcome#platform-overview", content), "/?public=1&campaign=welcome#platform-overview")
assert.equal(resolveHomepageHref("#platform-overview", content, {}, "?public=1&subject=design"), "/?public=1#platform-overview", "Overview keeps preview mode without inheriting course filters")
assert.equal(resolveHomepageHref("/#platform-overview", content, {}, "?home=1"), "/?home=1#platform-overview")
assert.equal(resolveHomepageHref("/?public=0#platform-overview", content, {}, "?public=1"), "/?public=0#platform-overview", "An explicit destination query wins")
assert.equal(resolveHomepageHref("/courses", content, {}, "?public=1"), "/courses", "Query inheritance is scoped to the overview")
assert.equal(resolveHomepageHref("/courses#platform-overview", content, {}, "?public=1"), "/courses#platform-overview", "Other routes retain their own anchors")
assert.equal(resolveHomepageHref("https://example.com/#platform-overview", content, {}, "?public=1"), "https://example.com/#platform-overview")
assert.deepEqual(resolveHomepageLinks([{ label: "Overview", href: "#platform-overview" }], content, {}, "?public=1"), [{ label: "Overview", href: "/?public=1#platform-overview" }])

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
