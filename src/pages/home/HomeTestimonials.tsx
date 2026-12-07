import { useEffect, useRef, useState } from "react"
import { useSiteContent } from "@/hooks/useSiteContent"
import { Icon, SectionTitle } from "./ApprovedEcosystem"

export function HomeTestimonials() {
  const { content } = useSiteContent()
  const stories = content.testimonials
  const entries = stories.entries.filter(entry => entry.published && entry.consentConfirmed)
  const track = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ previous: false, next: false, overflow: false })
  const ids = entries.map(entry => entry.id).join(",")
  useEffect(() => {
    const node = track.current
    if (!node) return
    const update = () => setEdges({ previous: node.scrollLeft > 2, next: node.scrollLeft + node.clientWidth < node.scrollWidth - 2, overflow: node.scrollWidth > node.clientWidth + 2 })
    update()
    node.addEventListener("scroll", update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => { node.removeEventListener("scroll", update); observer.disconnect() }
  }, [ids])
  if (!entries.length) return null
  const move = (direction: number) => {
    const node = track.current
    if (!node) return
    node.scrollBy({ left: direction * node.clientWidth * .9, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
  }
  return <section id="learner-stories" className="se-section home-stories"><div className="se-wrap">
    <SectionTitle eyebrow={stories.eyebrow} title={stories.title} description={stories.description}
      action={edges.overflow ? <div className="home-stories__controls">
        <button type="button" aria-label="Previous learner stories" disabled={!edges.previous} onClick={() => move(-1)}><span className="home-stories__back"><Icon name="arrow"/></span></button>
        <button type="button" aria-label="Next learner stories" disabled={!edges.next} onClick={() => move(1)}><Icon name="arrow"/></button>
      </div> : undefined}/>
    <div className="home-stories__track" ref={track} tabIndex={edges.overflow ? 0 : undefined} role="region" aria-label="Learner stories" onKeyDown={event => {
      if (!edges.overflow || event.target !== event.currentTarget || !["ArrowLeft", "ArrowRight"].includes(event.key)) return
      event.preventDefault(); move(event.key === "ArrowRight" ? 1 : -1)
    }}>
      {entries.map(entry => <article className="home-stories__card" key={entry.id}>
        <span className="home-stories__quote-mark" aria-hidden="true">“</span>
        {entry.course && <span className="home-stories__course">{entry.course}</span>}
        <blockquote><p>{entry.quote}</p></blockquote>
        <footer>
          {entry.image ? <img src={entry.image.src} alt={entry.image.alt} width="48" height="48" loading="lazy" draggable={false}/>
            : <span className="home-stories__initials" aria-hidden="true">{entry.name.trim().split(/\s+/).map(part => part[0]).slice(0,2).join("")}</span>}
          <div><b>{entry.name}</b>{entry.role && <p>{entry.role}</p>}</div>
          {entry.sourceUrl && <a href={entry.sourceUrl} target="_blank" rel="noreferrer" aria-label={"Read "+entry.name+"'s original story"}><Icon name="arrow"/></a>}
        </footer>
      </article>)}
    </div>
  </div></section>
}
