import { createContext, useContext } from "react"
import { DEFAULT_SITE_CONTENT, type SiteContent } from "../lib/site-content"
import { resolveHomepageHref, type HomepageSectionAvailability } from "../lib/homepage-links"

export const HomepageLinksContext = createContext<{ content: SiteContent; available: HomepageSectionAvailability }>({ content: DEFAULT_SITE_CONTENT, available: {} })
export const useHomepageSectionAvailability = () => useContext(HomepageLinksContext).available
export function useHomepageLinkResolver() {
  const { content, available } = useContext(HomepageLinksContext)
  return (href: string) => resolveHomepageHref(href, content, available)
}
