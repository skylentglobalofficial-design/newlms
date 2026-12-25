import { heroAsset } from "../../../server/src/lib/portal-info"
import type { Programme } from "../../../server/src/lib/programme-schema"
import { courseCover } from "@/config/site-media"

export function Photo({
  src,
  fallback,
  eager = false,
  alt = "",
}: {
  src: string
  fallback?: string
  eager?: boolean
  alt?: string
}) {
  return (
    <img
      className="site-photo"
      src={src}
      srcSet={heroAsset(src)?.webp}
      alt={alt}
      width={1200}
      height={675}
      decoding={eager ? "sync" : "async"}
      loading={eager ? "eager" : "lazy"}
      onError={(e) => {
        if (e.currentTarget.srcset) {
          e.currentTarget.removeAttribute("srcset")
          e.currentTarget.src = src
        } else if (fallback && e.currentTarget.getAttribute("src") !== fallback) e.currentTarget.src = fallback
      }}
    />
  )
}

export function cover(item: Programme) {
  return item.hero_image_url?.trim() || item.course?.cover || courseCover(item.slug, item.category + " " + item.title)
}

const descriptions: Record<string,string> = {
  "weekend-workshop": "Workshop participants comparing code on laptops around a table",
  "analytics-sql": "Analyst checking a bar chart against sales figures",
  "analytics-generative-ai": "Analyst working with a data dashboard on a laptop",
  "full-stack-engineering": "Developer testing a web interface alongside source code",
  "product-management-foundations": "Product team arranging research notes on a desk",
  "builder-sprint": "Two developers reviewing a build together",
  "full-career-track": "Presenter explaining dashboard results to a group",
  "product-management": "Product planning session with laptops, notes and a shared workspace",
  "data-analytics": "Analyst annotating charts beside a laptop",
  "campus-ai-data-bootcamp": "Students working through a laptop exercise with an instructor",
}

export function CoursePhoto({ item, eager }: { item: Programme; eager?: boolean }) {
  const alt=item.hero_image_url || item.course?.cover ? item.title+" course cover" : descriptions[item.slug] ?? item.title+" programme cover"
  const src=cover(item)
  const fallback=item.course?.cover && item.course.cover !== src ? item.course.cover : courseCover(item.slug, item.category + " " + item.title)
  return <Photo src={src} alt={alt} fallback={fallback} eager={eager} />
}

export function Tools({ items }: { items: string[] }) {
  return (
    <div className="studio-tools" aria-label="Tools">
      {[...new Set(items)].map((tool) => (
        <span key={tool}>{tool}</span>
      ))}
    </div>
  )
}
