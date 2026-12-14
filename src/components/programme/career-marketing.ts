import { FOUNDING_OFFERS } from "../../../server/src/lib/founding-offers"
import type { CatalogueCardRow } from "./catalogue-presentation"

export const CAREER_PATHWAYS = [
  {key:"analytics",title:"Data Analytics",aliases:/^data analytics(?! (?:with )?(?:gen(?:erative)? ?ai|ai|generative artificial intelligence))\b/,short:"Excel · SQL · BI",description:"Turn business data into clear reports, dashboards and evidence-based decisions.",tools:["Excel","SQL","Power BI","Python Basics"],roles:["Data Analyst","Business Analyst"],capstone:"Retail & Operations KPI Dashboard"},
  {key:"genai",title:"Data Analytics with Gen AI",aliases:/^data analytics (?:with )?(?:gen(?:erative)? ?ai|ai|generative artificial intelligence)\b/,short:"SQL · Python · GenAI",description:"Explore how analytics and AI workflows can automate reporting and help explain business insights.",tools:["SQL","Python","Power BI","GenAI Workflows"],roles:["AI-Enabled Data Analyst","BI Engineer"],capstone:"Automated AI Reporting Assistant"},
  {key:"web",title:"Full Stack Web Development",aliases:/^full stack(?: web)?(?: development| developer| engineering)?\b/,short:"React · Node.js · APIs",description:"Build web interfaces, server APIs and database-backed applications with a focus on practical engineering.",tools:["React","Node.js","REST APIs","PostgreSQL","Git"],roles:["Full Stack Developer","Frontend/Backend Dev"],capstone:"Deployed Multi-User SaaS Web App"},
  {key:"product",title:"Product Management",aliases:/^product management\b/,short:"Research · PRDs · Metrics",description:"Investigate user needs, prioritise product decisions and translate evidence into a testable launch specification.",tools:["PRDs","Product Metrics","User Research","SQL Basics","AI Prototyping"],roles:["APM","Product Analyst"],capstone:"Live Product Case Study & Prototype"},
] as const
export type CareerPathway = (typeof CAREER_PATHWAYS)[number]
const normal=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]+/g," ").trim()
export function pathwayFor(row:Pick<CatalogueCardRow,"title"|"slug">){
  // Match specific AI title before its broader analytics family.
  return [CAREER_PATHWAYS[1],CAREER_PATHWAYS[0],CAREER_PATHWAYS[2],CAREER_PATHWAYS[3]].find(path=>path.aliases.test(normal(row.title))||path.aliases.test(normal(row.slug)))
}
export function featuredCareerRows(rows:readonly CatalogueCardRow[]){
  return CAREER_PATHWAYS.flatMap(path=>{
    const candidates=rows.filter(row=>pathwayFor(row)?.key===path.key)
    const row=candidates.find(row=>row.open&&row.selection.kind==="program")??candidates.find(row=>row.open)??candidates[0]
    return row?[{row,path}]:[]
  })
}
/** Do not infer weekend teaching from generic online/self-paced catalogue metadata. */
export function hasWeekendLiveFormat(row:Pick<CatalogueCardRow,"format">){
  const mode=normal(row.format)
  return /\bweekends?\b/.test(mode)&&/\blive\b/.test(mode)&&!/\b(?:no live|not live|self paced|recorded only)\b/.test(mode)
}

/** A marketing plan never replaces the published catalogue contract or fee. */
export const WEEKEND_WORKSHOP = FOUNDING_OFFERS[0]
export const CAREER_TIERS = [
  {key:"sprint",label:"6-Week Sprint",title:"6-Week Live Builder Sprint",weeks:6,price:FOUNDING_OFFERS[1].fee},
  {key:"full",label:"12-Week Full Track",title:"12-Week Full Career Track",weeks:12,price:11999},
] as const
export type CareerTier=(typeof CAREER_TIERS)[number]
export function matchesCareerTier(row:Pick<CatalogueCardRow,"duration"|"format">,tier:CareerTier){
  const duration=normal(row.duration),format=normal(row.format)
  return new RegExp("^"+tier.weeks+" (?:week|weeks|wk|wks)$").test(duration)&&/\blive\b/.test(format)&&!/\b(?:no live|not live|recorded only)\b/.test(format)
}

// The studio previews project work. A published catalogue entry still owns enrolment.
export const MODULES = [
  {
    id: "01", title: "2-Day Live Workshop", image: "hero-studio", path: null,
    roles: ["Data Analyst", "Business Analyst"],
    lessons: ["Clean retail sales data, join tables and calculate revenue in SQL.", "Build an AI summary, check it against the totals and publish to GitHub."],
    capstone: "A retail revenue mini-app with an AI summary that links back to the SQL.",
    audience: "both",
  },
  {
    id: "02", title: "Data Analytics & SQL", image: "data-analytics", path: CAREER_PATHWAYS[0],
    roles: CAREER_PATHWAYS[0].roles,
    lessons: ["Join order tables and handle missing values.", "Measure retention with CTEs and window functions.", "Clean repeatable extracts in Python and pandas.", "Define Power BI measures with DAX.", "Build a retail dashboard and check its totals.", "Publish the SQL repository and present the dashboard."],
    capstone: "An executive Power BI dashboard with a reproducible SQL repository.",
    audience: "grad",
  },
  {
    id: "03", title: "Data Analytics with Generative AI", image: "genai-workspace", path: CAREER_PATHWAYS[1],
    roles: CAREER_PATHWAYS[1].roles,
    lessons: ["Extract structured JSON from text.", "Verify each result against a SQL query.", "Connect a Python reporting script to an AI model.", "Automate a weekly business brief.", "Test the assistant for unsupported claims.", "Deploy the assistant and address review comments."],
    capstone: "A business data assistant that answers questions and cites the underlying rows.",
    audience: "both",
  },
  {
    id: "04", title: "Full Stack Engineering (React & Node)", image: "full-stack-dev", path: CAREER_PATHWAYS[2],
    roles: CAREER_PATHWAYS[2].roles,
    lessons: ["Model application state in React.", "Connect the interface to a REST API.", "Build Node.js routes with Express.", "Add PostgreSQL and authenticated sessions.", "Test user permissions and open a pull request.", "Resolve review comments and deploy the app."],
    capstone: "A multi-user project tracker with sign-in, PostgreSQL and a live URL.",
    audience: "both",
  },
  {
    id: "05", title: "Product Management Foundations", image: "product-management", path: CAREER_PATHWAYS[3],
    roles: ["Associate Product Manager", "Product Analyst"],
    lessons: ["Interview users and define a problem.", "Map friction in an existing product.", "Sketch and test wireframes.", "Write a product requirements document.", "Define funnel metrics and a launch test.", "Present the decision and defend the trade-offs."],
    capstone: "A product teardown with tested wireframes, a requirements document and launch metrics.",
    audience: "both",
  },
] as const
export type StudioModule = (typeof MODULES)[number]
