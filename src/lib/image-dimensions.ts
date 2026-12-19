import { heroAsset } from "../../server/src/lib/portal-info"

// SPA navigation may start on a page without dimension tags, or switch to a CMS
// upload of unknown size. Never carry over dimensions from the previous route.
export function syncImageDimensions(src: string) {
  const asset = heroAsset(src)
  const reset = (["width", "height"] as const).map(axis => {
    const property = "og:image:" + axis
    const previous = document.head.querySelector<HTMLMetaElement>(`meta[property="${property}"]`)
    previous?.remove()
    const tag = document.createElement("meta")
    if (asset) {
      tag.setAttribute("property", property)
      tag.content = String(asset[axis])
      document.head.appendChild(tag)
    }
    return () => {
      tag.remove()
      if (previous) document.head.appendChild(previous)
    }
  })
  return () => reset.forEach(restore => restore())
}
