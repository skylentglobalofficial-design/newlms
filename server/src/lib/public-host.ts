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
  return publicUrl(pathname.replace(/^\/(?:programmes|programs)(?=\/|$)/, "/courses"), true)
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

export const PORTAL_META = {
  title: "Skylent — Practical Tech, Data & AI Career Programmes",
  desc: "Practical tech, data and AI career programmes for grad students and working professionals, plus campus workshops for colleges and TPOs. Explore published curricula, projects and confirmed batches.",
}

const SHARE_IMAGES = {
  studio: { path: "/images/hero-studio.jpg", width: 1600, height: 900, alt: "Sunlit studio with a laptop and notebook" },
  campus: { path: "/images/campus-innovation-hall.jpg", width: 1600, height: 900, alt: "Daylight in a university innovation hall" },
  workspace: { path: "/images/home-hero-workspace.jpg", width: 1400, height: 933, alt: "Skylent learning workspace" },
  study: { path: "/images/home-workflow-study.jpg", width: 1800, height: 1200, alt: "Students working together" },
}

const PUBLIC_PAGE_META: Record<string, { title: string; desc: string; image?: keyof typeof SHARE_IMAGES }> = {
  "": { ...PORTAL_META, image: "studio" },
  "/diagnostic": { title: "Free Skill Diagnostic · Skylent", desc: "Twelve practice questions across data, product and applied AI with immediate feedback." },
  "/sprint": { title: "Founding Applied Work Sprints · Skylent", desc: "Explore guided practical work and a supervised deployment pathway. Confirm batch details before enrolling." },
  "/business": { title: "Business Partnerships · Skylent", desc: "Discuss a scoped applied-work challenge with Skylent." },
  "/colleges": { ...PORTAL_META, image: "campus" },
  "/about": { title: "About Skylent Global · Practical Learning", desc: "Learn how Skylent combines courses, browser labs, practical projects and certificate verification.", image: "study" },
  "/institutions": { title: "Campus Lab Pack for Colleges · Skylent", desc: "Explore a four-week departmental SQL pilot, try the task and discuss faculty review and reporting.", image: "study" },
  "/employers": { title: "Credential Verification for Employers · Skylent", desc: "Check a candidate’s issued Skylent certificate or enquire about employer early access." },
  "/courses/data-analytics-pro": { title: "Data Analytics · Skylent", desc: "Explore the SQL and spreadsheet curriculum and investigate sales in the SkyLab SQL practice." },
  "/courses/product-management": { title: "Product Management · Skylent", desc: "Explore the product curriculum, practise prioritisation and build a product specification." },
  "/labs/sql-practice": { title: "SkyLab SQL Practice · Skylent", desc: "Write and run SQL against a practice sales dataset in your browser." },
  "/labs/northwind": { title: "Free SkyLab SQL Practice · Skylent", desc: "Write and run SQL against a practice sales dataset in your browser." },
}

/**
 * Replaces or injects route-aware OpenGraph & Twitter card meta tags in-place
 * so there is NEVER a duplicate og:title or og:description on any route.
 */
export function injectOpenGraphMeta(html: string, pathname: string): string {
  if (!html.includes("</head>")) return html
  const cleanUrl = canonicalUrlForPath(pathname)
  let ogTitle = "Skylent — Learn. Practise. Build. Prove it."
  let ogDesc =
    "Self-paced courses in Data Analytics, Python, Product Management, Data Science, Generative AI, and Full-Stack Web — with browser labs, graded projects, verifiable certificates, and Career OS."

  const route = new URL(cleanUrl).pathname.replace(/\/$/, "")
  const page = PUBLIC_PAGE_META[route]
  const image = SHARE_IMAGES[page?.image ?? "workspace"]
  if (page) {
    ogTitle = page.title
    ogDesc = page.desc
  } else if (route === "/verify" || route.startsWith("/verify/")) {
    ogTitle = "Verify a Skylent certificate"
    ogDesc = "Check an issued certificate and view any assessed evidence available on its record."
  } else if (route === "/events" || route === "/workshops" || route.startsWith("/events/")) {
    ogTitle = "Workshops and Events · Skylent"
    ogDesc = "See the published schedule, price and registration availability for Skylent workshops."
  } else if (route === "/courses" || route.startsWith("/courses/")) {
    ogTitle = "Courses and Career Tracks · Skylent"
    ogDesc = "Compare the published learning paths, see enrolment availability and try the browser SQL lab."
  } else if (route.startsWith("/career-os")) {
    ogTitle = "Skylent Career OS — Verified Portfolio & Role Skill-Gap Matcher"
    ogDesc =
      "Unite your graded projects, verifiable certificates, and role skill-gap match in one recruiter-ready profile."
  }

  const escTitle = ogTitle.replace(/&/g, "&amp;").replace(/"/g, "&quot;")
  const escDesc = ogDesc.replace(/&/g, "&amp;").replace(/"/g, "&quot;")

  // Replace the static tags so crawlers see a single preview per route.
  const cleaned = html
    .replace(/<title>[^<]*<\/title>/i, `<title>${escTitle}</title>`)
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
    `<meta property="og:image" content="${CANONICAL_ORIGIN}${image.path}">`,
    `<meta property="og:image:width" content="${image.width}">`,
    `<meta property="og:image:height" content="${image.height}">`,
    `<meta property="og:image:alt" content="${image.alt}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escTitle}">`,
    `<meta name="twitter:description" content="${escDesc}">`,
    `<meta name="twitter:image" content="${CANONICAL_ORIGIN}${image.path}">`,
  ].join("\n    ")

  return cleaned.replace("</head>", `    ${metaBlock}\n  </head>`)
}
