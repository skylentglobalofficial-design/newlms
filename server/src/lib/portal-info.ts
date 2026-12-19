// Public constants shared by Express, Vite and the browser. Keep server dependencies out.
export const CONTACT = {
  company: "Skylent Global Private Limited",
  phone: "6370044001",
  support: "support@skylent.live",
  ceo: "ceo@skylent.in",
  address: "Patia, Bhubaneswar, Odisha 751024",
} as const
export const REFUND_POLICY = "/terms#enrolment"
export const REFUND_ALIASES = ["/refund", "/refund-policy"]
export const FOUNDER_WHATSAPP = "https://wa.me/91" + CONTACT.phone

export const PORTAL_META = {
  title: "Skylent — Practical Tech, Data & AI Career Programmes",
  desc: "Practical tech, data and AI career programmes for grad students and working professionals, plus campus workshops for colleges and TPOs. Explore published curricula, projects and confirmed batches.",
  image: "/images/skylent-skylab.jpg",
  alt: "Skylent SkyLab showing a retail sales SQL query and its results",
}
export const CAMPUS_META = {
  title: "AI & Data Bootcamps for Colleges and Universities | Skylent",
  desc: "Host a two-day AI and data bootcamp at ₹0 cost to your college. Students build and deploy a project. TPOs receive a department-wise skill report and evidence for NAAC documentation.",
  image: "/images/campus-innovation-hall.jpg",
  alt: "Daylight in a university innovation hall",
}

export const SPRINT_META = {
  title: "Live Weekend Workshop and Builder Sprint · Skylent",
  desc: "Explore guided practical work and a supervised deployment pathway. Confirm batch details before enrolling.",
  image: "/images/hero-studio.jpg",
  alt: "Sunlit studio with worktables and open notebooks",
}

// The JPEGs are social previews. The larger WebPs are for the page itself.
const heroAssets = new Map([
  [CAMPUS_META.image, { width:960, height:540, webp:"/images/campus-innovation-hall.webp" }],
  [SPRINT_META.image, { width:1088, height:612, webp:"/images/hero-studio.webp" }],
  [PORTAL_META.image, { width:1600, height:900, webp:undefined }],
])

export function heroAsset(src: string) {
  return heroAssets.get(src.replace(/^https:\/\/skylent\.live\//, "/").split(/[?#]/,1)[0])
}

// Older CMS summaries also populate social tags after client-side navigation.
export function programmePreviewText(text: string) {
  return text
    .replace(/\ba mentor and senior engineer review\b/gi, "structured mentor feedback")
    .replace(/\bsenior (?:PR|pull request) reviews?\b/gi, "structured mentor feedback")
    .replace(/\bsenior\s+engineer(s?)\b/gi, "mentor$1")
    .replace(/\bpull\s+request(s?)\b/gi, "project submission$1")
}

const publicPages:Record<string,[string,string]> = {
  "/labs":["Practice Labs","Practise SQL in your browser and check the results against a retail sales dataset."],
  "/terms":["Terms & Conditions","Read Skylent’s enrolment, payment and refund terms and find out how to raise a grievance."],
  "/privacy":["Privacy Policy","Learn how Skylent collects, uses and protects personal data and how to contact our Grievance Officer."],
  "/about":["About Skylent","Meet the founder and learn how SkyLab, code reviews and capstone feedback work at Skylent Global Private Limited."],
  "/programmes":["Programmes","Compare our live workshops, career tracks and self-paced courses by topic, format and fee."],
  "/tracks":["Career Tracks","Compare live Builder Sprints and full career tracks with SkyLab reviews and interview practice."],
  "/certifications":["Advanced Certifications","Explore industry projects alongside a B.Tech, BCA or MBA."],
  "/skylab":["Inside SkyLab","Try SkyLab live: run real SQL queries in your browser and see how structured mentor project reviews work."],
  "/colleges/bootcamps":["Campus Bootcamps","Review the two-day AI and data bootcamp curriculum, projects and registration details."],
  "/colleges/tpo-report":["TPO & NAAC Report","Preview a department-wise skills report for placement and NAAC documentation."],
  "/colleges/rollout":["Campus Rollout","Plan the 72-hour rollout, campus lab setup and agreement with Skylent."],
  "/colleges/contact":["Schedule a Campus Call","Request a campus call, download the proposal or contact the founder."],
}

export function portalForPath(pathname: string) {
  const route = pathname.replace(/\/$/, "")
  if (route === "") return PORTAL_META
  if (route === "/colleges") return CAMPUS_META
  if (route === "/sprint") return SPRINT_META
  const page = publicPages[route]
  if (page) return { ...(route.startsWith("/colleges/") ? CAMPUS_META : PORTAL_META), title:page[0]+" · Skylent", desc:page[1] }
}

/** Preserve campaign parameters on the old campus entry point. */
export function campusRedirectLocation(url: string) {
  const match = /^\/(?:business|campus|institutions)\/?([?#].*)?$/i.exec(url)
  return match ? "/colleges" + (match[1] ?? "") : null
}

const legacyCourseSlugs = new Map([
  ["full-stack-web", "full-stack-engineering"],
  ["generative-ai", "analytics-generative-ai"],
])

// Only public course URLs are aliases. LMS and checkout identifiers stay unchanged.
export function courseRedirectLocation(url: string) {
  const path = url.split(/[?#]/, 1)[0]
  const match = /^\/courses(?:\/([a-z0-9]+(?:-[a-z0-9]+)*))?\/?$/.exec(path)
  if (!match) return null
  const slug = match[1]
  return "/programmes" + (slug ? "/" + (legacyCourseSlugs.get(slug) ?? slug) : "") + url.slice(path.length)
}

export function canonicalPublicPath(path: string) {
  const route = path.split(/[?#]/, 1)[0].replace(/\/$/, "")
  const course = courseRedirectLocation(route)
  if (course) return course
  if (route === "/team") return "/about"
  if (campusRedirectLocation(route)) return "/colleges"
  if (route === "/workshops" || route === "/workshop") return "/programmes/weekend-workshop"
  if (route === "/labs") return "/skylab"
  if (["/programs", "/programmes", "/tracks", "/certifications"].includes(route)) return "/programmes"
  if (/^\/(?:programmes|programs)\//.test(route)) return route.replace(/^\/programs\//, "/programmes/")
  return path
}

// These LMS programmes have different public catalogue slugs. Never translate
// a course, preview selection or checkout identifier into a live batch offer.
export const programmePublicSlugs = new Map([
  ["data-analytics-pro", "analytics-generative-ai"],
  ["data-science-ai", "analytics-generative-ai"],
  ["full-stack", "full-stack-engineering"],
  ["generative-ai-program", "analytics-generative-ai"],
  ["product-management", "product-management-foundations"],
  ["sql-certificate", "analytics-sql"],
])
