import { FOUNDING_OFFERS } from "./founding-offers.js"
import { programmeFees, publicProgramme } from "./launch-programmes.js"
import { CONTACT, portalForPath } from "./portal-info.js"
import { CANONICAL_ORIGIN as origin } from "./public-host.js"

const links = [
  ["Programmes and pricing", "/programmes", "Compare fees, duration and curriculum for published programmes."],
  ["Live workshops and sprints", "/sprint", "Review live learning formats and check batch availability."],
  ["SkyLab", "/skylab", "Explore browser-based SQL practice and mentor reviews."],
  ["Skill check", "/diagnostic", "Try practice questions in analytics, product and applied AI."],
  ["Career OS", "/career-os", "Learn how projects and credentials support a skills portfolio."],
  ["College partnerships", "/colleges", "Explore campus bootcamps and department skills reports."],
  ["Certificate verification", "/verify", "Check a Skylent-issued credential."],
] as const

const company = [
  ["About Skylent", "/about", "Learn about Skylent Global Private Limited."],
  ["Contact", "/contact", "Contact learner support or ask about a programme."],
  ["Terms and conditions", "/terms", "Review enrolment terms and refund conditions."],
  ["Privacy policy", "/privacy", "Read how personal information is handled."],
] as const

const introduction = "Applied education for graduates and working professionals. Learn core fundamentals, frame the problem, audit SkyLab work, and graduate with verifiable proof."
const support = "+91 " + CONTACT.phone
const linkedIn = "https://www.linkedin.com/company/skylentglobal/"
const guideTitle = "Skylent"
const mdLinks = (rows: ReadonlyArray<readonly [string, string, string]>) =>
  rows.map(([label, path, note]) => `- [${label}](${origin}${path}): ${note}`).join("\n")

// Also used by the two read-only agent interfaces. No personalised or session data.
export const siteGuide = `# ${guideTitle}

> ${introduction}

## Learning and fees

${mdLinks(links)}

## Company and policies

${mdLinks(company)}
`

const pages = new Map<string, readonly [string, string]>([
  ["/", ["Learn the craft. Then show the proof.", introduction]],
  ...[...links, ...company].map(([title, path, note]) => [path, [title, note]] as const),
  ...["bootcamps", "rollout", "tpo-report", "contact"].map(name => {
    const path = "/colleges/" + name
    const page = portalForPath(path)!
    return [path, [page.title.split(" · ")[0], page.desc]] as const
  }),
])

export interface PublicListing {
  slug: string
  title: string
  short_summary: string
  duration_label: string
  fee_inr: number
  status: string
  course?: unknown
}

function clean(text: string) {
  return text.replace(/\s+/g, " ").trim()
}

function escape(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;")
}

function markdown(text: string) {
  return escape(text).replace(/[\\`*_{}[\]()#+!|]/g, "\\$&")
}

function fee(amount: number) {
  return "₹" + amount.toLocaleString("en-IN")
}

// Keep prices aligned with the public storefront. A list price is not a seat offer.
function listing(row: PublicListing) {
  const item = publicProgramme(row)
  return {
    title: clean(item.title), path: "/programmes/" + item.slug,
    details: clean(item.duration_label) + " · " + fee(item.fee_inr), summary: clean(item.short_summary),
  }
}

const pricing = FOUNDING_OFFERS.map(item => item.title + " " + fee(item.fee)).join(" · ")
  + " · Full Career Track " + fee(programmeFees.get("full-career-track")!)
const terms = "Listed fees are in INR. Check the programme page for current dates and enrolment availability."

export function publicGuide(path: string, listings: readonly PublicListing[] = []) {
  const entries = listings.filter(item => item.status === "published" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)).map(listing)
  const detail = entries.find(item => item.path === path)
  const page = pages.get(path)
  if (!page && !detail) return
  const [title, description] = detail ? [detail.title, detail.summary] : page!
  const prices = detail?.details ?? (path === "/" || path === "/sprint" || path === "/programmes" ? pricing : "")
  const courses = path === "/programmes" ? entries : []
  const nav = (rows: typeof links | typeof company) => rows.map(([label, href]) =>
    `<li><a href="${href}">${escape(label)}</a></li>`).join("")
  const html = [
    '<main id="skylent-public-guide">',
    `<h1>${escape(title)}</h1><p>${escape(description)}</p>`,
    prices && `<h2>Programme fees</h2><p>${escape(prices)}</p><p>${terms}</p>`,
    courses.length ? "<h2>Published programmes</h2><ul>" + courses.map(c =>
      `<li><a href="${c.path}">${escape(c.title)}</a> — ${escape(c.details)}</li>`).join("") + "</ul>" : "",
    `<h2>Explore Skylent</h2><ul>${nav(links)}</ul>`,
    `<h2>Company and support</h2><ul>${nav(company)}</ul>`,
    `<p>${CONTACT.company} · <a href="mailto:${CONTACT.support}">${CONTACT.support}</a> · <a href="tel:+91${CONTACT.phone}">${support}</a></p>`,
    `<a href="${linkedIn}">Skylent on LinkedIn</a></main>`,
  ].join("\n")
  const md = [
    "# " + markdown(title), markdown(description), `[Skylent](${origin}${path})`,
    prices && "## Programme fees\n\n" + markdown(prices) + "\n\n" + terms,
    courses.length ? "## Published programmes\n\n" + courses.map(c =>
      `- [${markdown(c.title)}](${origin}${c.path}): ${markdown(c.details)}`).join("\n") : "",
    "## Explore Skylent", mdLinks(links), "## Company and support", mdLinks(company),
    CONTACT.company + " · " + CONTACT.support + " · " + support,
  ].filter(Boolean).join("\n\n") + "\n"
  return {html, md, title, description, detail}
}

export const discoveryLinks = [
  '<' + origin + '/llms.txt>; rel="describedby"; type="text/plain"',
  '<' + origin + '/.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json"',
]

export function injectPublicGuide(html: string, path: string, guide: NonNullable<ReturnType<typeof publicGuide>>) {
  // The existing React createRoot replaces the fallback. It must not flash before
  // the JS bundle loads or duplicate the React navigation for assistive tech.
  const styles = `<style>
#skylent-public-guide{max-width:52rem;margin:auto;padding:2rem;line-height:1.6;overflow-wrap:anywhere}
#skylent-public-guide h1{font-size:2rem;font-weight:700}
#skylent-public-guide h2{margin-top:1rem;font-size:1.3rem;font-weight:600}
#skylent-public-guide a{color:#4c1d95;text-decoration:underline}
@media (scripting:enabled){#skylent-public-guide{display:none}}
</style>`
  const organization = { "@id": origin + "/#organization" }
  const website = { "@id": origin + "/#website" }
  const graph = [
    {
      "@type": "Organization", ...organization, additionalType: "https://schema.org/EducationalOrganization",
      name: guideTitle, legalName: CONTACT.company, url: origin + "/", logo: origin + "/skylent-logo-lockup.png",
      description: introduction, telephone: support, email: CONTACT.support, sameAs: [linkedIn],
      address: { "@type": "PostalAddress", streetAddress: "Patia", addressLocality: "Bhubaneswar", addressRegion: "Odisha", postalCode: "751024", addressCountry: "IN" },
      contactPoint: { "@type": "ContactPoint", contactType: "customer support", telephone: support, email: CONTACT.support, url: origin + "/contact" },
    },
    { "@type": "WebSite", ...website, url: origin + "/", name: guideTitle, publisher: organization },
    {
      "@type": guide.detail ? "Course" : "WebPage", url: origin + path,
      name: guide.title, description: guide.description,
      ...(guide.detail ? { provider: organization } : { isPartOf: website, publisher: organization }),
    },
  ]
  const schema = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c")
  return html
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => `<script type="application/ld+json">${schema}</script>`)
    .replace("</head>", () => styles + "</head>")
    .replace('<div id="root"></div>', () => `<div id="root">${guide.html}</div>`)
}
