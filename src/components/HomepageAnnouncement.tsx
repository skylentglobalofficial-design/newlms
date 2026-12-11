import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { isHomepageAnnouncementActive } from '../lib/homepage-announcement'
import { useSiteContent } from '../hooks/useSiteContent'
import { useHomepageLinkResolver } from '../context/HomepageLinksContext'

export function HomepageAnnouncement() {
  const {content} = useSiteContent()
  const resolve = useHomepageLinkResolver()
  const announcement = content.announcement
  const storageKey = announcement ? `skylent:announcement:${announcement.id}:dismissed` : ''
  const [dismissedKey, setDismissedKey] = useState('')
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    setNow(Date.now())
    try { setDismissedKey(storageKey && window.sessionStorage.getItem(storageKey) === '1' ? storageKey : '') }
    catch { setDismissedKey('') }
  }, [storageKey, announcement?.startsAt, announcement?.endsAt])

  useEffect(() => {
    if (!announcement) return
    const nextBoundary = [announcement.startsAt, announcement.endsAt]
      .filter((value): value is string => Boolean(value))
      .map(value => Date.parse(value))
      .filter(value => Number.isFinite(value) && value > now)
      .sort((a, b) => a - b)[0]
    if (nextBoundary === undefined) return
    // Long schedules are rechecked within the browser's maximum timeout.
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(Math.max(0, nextBoundary - Date.now()) + 1, 2_147_483_647))
    return () => window.clearTimeout(timer)
  }, [announcement, now])

  useEffect(() => {
    if (!announcement) return
    const refresh = () => setNow(Date.now())
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [announcement])

  if ((storageKey && dismissedKey === storageKey) || !isHomepageAnnouncementActive(announcement, now)) return null
  const ctaHref = announcement.cta ? resolve(announcement.cta.href) : null

  return (
    <aside className="skn-announcement" aria-label="Announcement">
      <div className="skn-announcement__inner">
        <p className="skn-announcement__message">{announcement.message}</p>
        {announcement.cta?.label.trim() && ctaHref ? (
          <Link className="skn-announcement__link" to={ctaHref}>
            {announcement.cta.label} <span aria-hidden="true">→</span>
          </Link>
        ) : null}
        {announcement.dismissible !== false && (
          <button
            type="button"
            className="skn-announcement__close"
            aria-label="Dismiss announcement"
            onClick={event => {
              try { window.sessionStorage.setItem(storageKey, '1') } catch {}
              event.currentTarget.closest('.skn, .slh-header')?.querySelector<HTMLAnchorElement>('.skn__mark, .slh-brand')?.focus({ preventScroll: true })
              setDismissedKey(storageKey)
            }}
          >
            <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="m5 5 10 10M15 5 5 15" />
            </svg>
          </button>
        )}
      </div>
    </aside>
  )
}
