import { useLayoutEffect, useRef } from "react"
import { FOUNDER_WHATSAPP } from "../../server/src/lib/portal-info"
import "./TalkToTeam.css"

export function TalkToTeam() {
  const ref = useRef<HTMLAnchorElement>(null)
  useLayoutEffect(() => {
    const link = ref.current!
    let frame = 0
    function measure() {
      frame = 0
      const box = link.getBoundingClientRect()
      // Hide rather than cover consent, the focused field or an action when scrolling.
      const covered = Array.from(document.querySelectorAll(
        ".tc, input, textarea, select, button, main a[href], a[class*='button'], video, .campus-options > *, .career-footer-bottom, .portal-results, .check-tier, .portal-frame--studio, [data-clear-launcher], [role='tablist']"
      )).some(el => {
        const rect = el.getBoundingClientRect()
        return rect.width && rect.height && rect.bottom > box.top - 6 && rect.top < box.bottom + 6 &&
          rect.right > box.left - 6 && rect.left < box.right + 6
      })
      link.toggleAttribute("data-covered", covered)
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    const resize = new ResizeObserver(schedule)
    resize.observe(document.body)
    const changes = new MutationObserver(schedule)
    changes.observe(document.body, { childList:true, subtree:true })
    window.addEventListener("scroll", schedule, { capture:true, passive:true })
    window.addEventListener("resize", schedule)
    measure()
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      changes.disconnect()
      window.removeEventListener("scroll", schedule, true)
      window.removeEventListener("resize", schedule)
    }
  }, [])
  return <a ref={ref} className="team-float" href={FOUNDER_WHATSAPP} aria-label="Talk to Team on WhatsApp" target="_blank" rel="noopener noreferrer">
    <svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
      <path d="M4 17a10 10 0 1 1 4 4l-6 1z"/>
      <path d="M8 7l1-1 2 4-1 1q1 2 3 3l1-1 4 2-1 2c-2 3-12-5-9-10z"/>
    </svg>
  </a>
}
