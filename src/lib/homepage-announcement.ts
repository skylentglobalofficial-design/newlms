/** Publish only a confirmed announcement. Null keeps the strip hidden with no reserved space. */
export type HomepageAnnouncementConfig = {
  /** Stable campaign ID; change it when publishing a new announcement. */
  id: string
  message: string
  cta?: { label: string; href: string }
  /** ISO 8601 timestamps with a timezone, e.g. a trailing Z or +05:30. */
  startsAt?: string
  endsAt?: string
  /** Defaults to true. Dismissal lasts for the current browser session. */
  dismissible?: boolean
}

export const HOMEPAGE_ANNOUNCEMENT: HomepageAnnouncementConfig | null = null

export function isHomepageAnnouncementActive(
  announcement: HomepageAnnouncementConfig | null,
  now = Date.now(),
): announcement is HomepageAnnouncementConfig {
  if (!announcement?.id.trim() || !announcement.message.trim()) return false
  const start = announcement.startsAt ? Date.parse(announcement.startsAt) : -Infinity
  const end = announcement.endsAt ? Date.parse(announcement.endsAt) : Infinity
  // Invalid timestamps and reversed windows fail closed.
  return start <= now && now < end
}

