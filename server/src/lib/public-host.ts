import { canonicalPublicPath, heroAsset, portalForPath, programmePreviewText } from "./portal-info.js"

/** Public site origin. www is an alias; pages and redirects use the apex. */
export const CANONICAL_ORIGIN = "https://skylent.live"
const WWW_HOST = "www.skylent.live"

function normalizeHost(hostname: string | undefined): string {
  return (hostname ?? "").trim().toLowerCase().replace(/:\d+$/, "").replace(/^\[|\]$/g, "")
}

/**
 * A path on https://skylent.live. Protocol-relative paths, backslashes and other origins
 * become the homepage so a request URL cannot choose the host.
 */
export function publicUrl(value: string, dropSearch = false): string {
  const fallback = `${CANONICAL_ORIGIN}/`
  const raw = value.trim()
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || raw.includes("\0")) return fallback
  let url: URL
  try {
    url = new URL(raw, CANONICAL_ORIGIN)
  } catch {
    return fallback
  }
  if (url.origin !== CANONICAL_ORIGIN) return fallback
  if (dropSearch) return `${CANONICAL_ORIGIN}${url.pathname}`
  return `${CANONICAL_ORIGIN}${url.pathname}${url.search}${url.hash}`
}

export function canonicalUrlForPath(pathname: string): string {
  return publicUrl(canonicalPublicPath(pathname), true)
}

/** 301/308 target when the browser asked for www. Null on the apex and on local hosts. */
export function apexRedirectLocation(hostname: string | undefined, originalUrl: string): string | null {
  if (normalizeHost(hostname) !== WWW_HOST) return null
  return publicUrl(originalUrl)
}

/** Puts one canonical link in the document head. Replaces an existing one. */
export function injectCanonicalLink(html: string, pathname: string): string {
  const tag = `<link rel="canonical" href="${canonicalUrlForPath(pathname)}">`
  if (html.includes('rel="canonical"')) {
    return html.replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, tag)
  }
  if (!html.includes("</head>")) return html
  return html.replace("</head>", `    ${tag}\n  </head>`)
}

const SHARE_IMAGES = {
  workspace: { path: "/images/home-hero-workspace.jpg", width: 1400, height: 933, alt: "Skylent learning workspace" },
  study: { path: "/images/home-workflow-study.jpg", width: 1800, height: 1200, alt: "Students working together" },
}

const PUBLIC_PAGE_META: Record<string, { title: string; desc: string; image?: keyof typeof SHARE_IMAGES }> = {
  "/diagnostic": { title: "Free Skill Diagnostic · Skylent", desc: "Twelve practice questions across data, product and applied AI with immediate feedback." },
  "/education": { title: "Degree Pathways · Skylent", desc: "University degree pathways stay on Education. Skylent skills programmes do not award degrees." },
  "/labs": { title: "SkyLab Practice · Skylent", desc: "Practise SQL in your browser and check the results against a retail sales dataset." },
  "/campus-pack": { title: "Skylent Career Pack · ₹999", desc: "Pay ₹999 for the campus Career Pack: 1:1 resume, LinkedIn, mock interview and mini-project." },
  "/sprint": { title: "Live Weekend Workshop · Skylent", desc: "Reserve the 3–4 January 2027 weekend workshop for ₹499 through PayU." },
  "/about": { title: "About Skylent Global · Practical Learning", desc: "Learn how Skylent combines courses, browser labs, practical projects and certificate verification.", image: "study" },
  "/institutions": { title: "Campus Lab Pack for Colleges · Skylent", desc: "Explore a four-week departmental SQL pilot, try the task and discuss faculty review and reporting.", image: "study" },
  "/employers": { title: "Credential Verification for Employers · Skylent", desc: "Check a candidate’s issued Skylent certificate or enquire about employer early access." },
  "/programmes/data-analytics-pro": { title: "Data Analytics · Skylent", desc: "Explore the SQL and spreadsheet curriculum and investigate sales in the SkyLab SQL practice." },
  "/programmes/product-management": { title: "Product Management · Skylent", desc: "Explore the product curriculum, practise prioritisation and build a product specification." },
  "/labs/sql-practice": { title: "SkyLab SQL Practice · Skylent", desc: "Write and run SQL against a practice sales dataset in your browser." },
  "/labs/northwind": { title: "Free SkyLab SQL Practice · Skylent", desc: "Write and run SQL against a practice sales dataset in your browser." },
}

/**
 * Replaces or injects route-aware OpenGraph & Twitter card meta tags in-place
 * so there is NEVER a duplicate og:title or og:description on any route.
 */
export type ProgrammePreview = {title:string; short_summary:string; hero_image_url:string}
function escapeMetadata(value:string) {
  return value.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
}
export function injectOpenGraphMeta(html: string, pathname: string, programme?:ProgrammePreview|null): string {
  if (!html.includes("</head>")) return html
  const cleanUrl = canonicalUrlForPath(pathname)
  let ogTitle = "Skylent — Learn. Practise. Build. Prove it."
  let ogDesc =
    "Applied education for graduates and working professionals. Learn core fundamentals, frame the problem, audit SkyLab work, and graduate with verifiable proof."

  const route = new URL(cleanUrl).pathname.replace(/\/$/, "")
  const page = PUBLIC_PAGE_META[route]
  // An alias shares its canonical URL but keeps the page title visitors see.
  const portal = portalForPath(pathname) ?? portalForPath(route)
  const image = portal
    ? { path: portal.image, alt: portal.alt }
    : SHARE_IMAGES[page?.image ?? "workspace"]
  if (programme) {
    ogTitle = programme.title + " · Skylent"
    ogDesc = programme.short_summary
  } else if (portal) {
    ogTitle = portal.title
    ogDesc = portal.desc
  } else if (page) {
    ogTitle = page.title
    ogDesc = page.desc
  } else if (route === "/verify" || route.startsWith("/verify/")) {
    ogTitle = "Verify a Skylent certificate or work receipt"
    ogDesc = "Check an issued certificate or a workplace receipt that shows verified proof of work."
  } else if (route === "/events" || /^\/workshops?\/?$/.test(pathname) || route.startsWith("/events/")) {
    ogTitle = "Workshops and Events · Skylent"
    ogDesc = "See the published schedule, price and registration availability for Skylent workshops."
  } else if (route.startsWith("/programmes/")) {
    const name = route.slice("/programmes/".length).replace(/-/g, " ").replace(/\b[a-z]/g, letter => letter.toUpperCase())
    ogTitle = name + " · Skylent"
    ogDesc = "Check availability and programme details for " + name + " at Skylent."
  } else if (route.startsWith("/career-os")) {
    ogTitle = "Project Portfolio and Skills Review · Skylent"
    ogDesc =
      "Unite your graded projects, verifiable certificates, and role skill-gap match in one recruiter-ready profile."
  }

  const escTitle = escapeMetadata(programmePreviewText(ogTitle))
  const escDesc = escapeMetadata(programmePreviewText(ogDesc))
  const src = programme?.hero_image_url || image.path
  const imageUrl = escapeMetadata(new URL(src, CANONICAL_ORIGIN).href)
  const dimensions = heroAsset(src) ?? (!programme?.hero_image_url && !portal ? SHARE_IMAGES[page?.image ?? "workspace"] : undefined)

  // Replace the static tags so crawlers see a single preview per route.
  const cleaned = html
    .replace(/<title>[^<]*<\/title>/i, () => `<title>${escTitle}</title>`)
    .replace(/\s*<meta\s+property="og:(?:title|description|url|site_name|type|image(?::(?:width|height|alt))?)"[\s\S]*?\/?>/gi, "")
    .replace(/\s*<meta\s+name="description"[\s\S]*?\/?>/gi, "")
    .replace(/\s*<meta\s+name="twitter:(?:title|description|card|image)"[\s\S]*?\/?>/gi, "")

  const metaBlock = [
    `<meta name="description" content="${escDesc}">`,
    `<meta property="og:site_name" content="Skylent">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${escTitle}">`,
    `<meta property="og:description" content="${escDesc}">`,
    `<meta property="og:url" content="${cleanUrl}">`,
    `<meta property="og:image" content="${imageUrl}">`,
    ...dimensions ? [
      `<meta property="og:image:width" content="${dimensions.width}">`,
      `<meta property="og:image:height" content="${dimensions.height}">`,
    ] : [],
    `<meta property="og:image:alt" content="${escapeMetadata(programme?.title ?? image.alt)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escTitle}">`,
    `<meta name="twitter:description" content="${escDesc}">`,
    `<meta name="twitter:image" content="${imageUrl}">`,
  ].join("\n    ")

  return cleaned.replace("</head>", () => `    ${metaBlock}\n  </head>`)
}

// Static hosts have a release snapshot. Express replaces it on every refresh,
// so newly published and withdrawn programmes are both reflected.
export function programmeSitemap(template: string, programmes: readonly {slug: string, updated_at: string | Date}[]) {
  const marker = "<!-- Published programmes -->"
  const start = template.indexOf(marker)
  if (start < 0) throw new Error("Missing programme sitemap marker")
  const modified = new Map(programmes.map(item => [item.slug, item.updated_at]))
  const urls = [...modified.keys()].sort()
    .filter(slug => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
    .map(slug => {
      const updated = new Date(modified.get(slug)!)
      const lastmod = Number.isFinite(updated.valueOf()) ? `<lastmod>${updated.toISOString().slice(0, 10)}</lastmod>` : ""
      return `  <url><loc>${CANONICAL_ORIGIN}/programmes/${slug}</loc>${lastmod}</url>`
    })
  return template.slice(0, start) + marker + "\n" + urls.join("\n") + "\n</urlset>\n"
}
