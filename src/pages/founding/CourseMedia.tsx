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
      alt={alt}
      width={1200}
      height={675}
      decoding={eager ? "sync" : "async"}
      loading={eager ? "eager" : "lazy"}
      onError={(e) => {
        if (fallback && e.currentTarget.getAttribute("src") !== fallback) e.currentTarget.src = fallback
      }}
    />
  )
}

export function cover(item: Programme) {
  return item.course?.cover ?? courseCover(item.slug, item.category + " " + item.title)
}

export function CoursePhoto({ item, eager }: { item: Programme; eager?: boolean }) {
  return <Photo src={cover(item)} fallback={courseCover(item.slug, item.category)} eager={eager} />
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
