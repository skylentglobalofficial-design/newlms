import type { SiteContent } from "./site-content"

export type HomepageSectionAvailability = Partial<Record<"courses" | "degrees" | "skylab" | "skyai" | "mentors" | "testimonials", boolean>>
export const HOMEPAGE_OVERVIEW_HASH = "#platform-overview"

// Older published menus can still contain degree links. Keep direct routes available.
export function visiblePublicLink({ href, label }: { href: string; label: string }) {
  return !/^degrees$/i.test(label.trim()) &&
    !/^(?:https?:\/\/(?:www\.)?skylent\.live)?\/(?:education|degrees?)(?:[/?#]|$)|#degrees$/i.test(href.trim())
}

const anchors = {
  courses: "courses", programmes: "courses", degrees: "degrees",
  skylab: "skylab", skyai: "skyai", mentors: "mentors", testimonials: "testimonials", "learner-stories": "testimonials",
} as const

const catalogueFallbacks = { courses: "/programmes", degrees: "/education", skylab: "/labs" } as const

/** A hidden homepage section must not leave an advertised dead-end anchor.
 * Dedicated catalogue routes remain useful even when their home previews are empty.
 * Non-home routes and their anchors are deliberately left alone.
 */
export function resolveHomepageHref(
  href: string,
  content: SiteContent,
  available: HomepageSectionAvailability = {},
  currentSearch = "",
): string | null {
  if (!/^(?:#|\/(?:\?[^#]*)?#)/.test(href)) return href
  const url = new URL(href.startsWith("#") ? "/" + href : href, "https://skylent.invalid")
  if (url.hash === HOMEPAGE_OVERVIEW_HASH) {
    // A dialog link always reaches the homepage, including from another route.
    // Preserve only explicit public-preview flags; catalogue filters stay local.
    const current = new URLSearchParams(currentSearch)
    for (const key of ["public", "home"]) {
      if (!url.searchParams.has(key) && current.get(key) === "1") url.searchParams.set(key, "1")
    }
    return "/" + url.search + HOMEPAGE_OVERVIEW_HASH
  }
  const anchor = url.hash.slice(1)
  const section = anchors[anchor as keyof typeof anchors]
  if (!section) return href

  const configured = section === "testimonials"
    ? content.testimonials.entries.some(entry => entry.published && entry.consentConfirmed)
    : content.sections[section].visible
      && (section !== "mentors" || content.mentors.cards.length > 0)
      && (section !== "skylab" || content.labCatalogue.entries.length > 0)
  if (!configured || available[section] === false) {
    return section in catalogueFallbacks ? catalogueFallbacks[section as keyof typeof catalogueFallbacks] : null
  }
  return "/" + url.search + "#" + (section === "courses" ? "programmes" : section === "testimonials" ? "learner-stories" : anchor)
}

export function resolveHomepageLinks<T extends { href: string }>(
  links: readonly T[], content: SiteContent, available?: HomepageSectionAvailability, currentSearch = "",
): T[] {
  return links.flatMap(link => {
    const href = resolveHomepageHref(link.href, content, available, currentSearch)
    return href ? [{ ...link, href }] : []
  })
}
