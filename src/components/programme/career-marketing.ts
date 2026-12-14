import type { CatalogueCardRow } from "./catalogue-presentation"

export const CAREER_PATHWAYS = [
  {key:"analytics",title:"Data Analytics",aliases:/^data analytics(?! (?:with )?(?:gen(?:erative)? ?ai|ai|generative artificial intelligence))\b/,short:"Excel · SQL · BI",description:"Turn business data into clear reports, dashboards and evidence-based decisions.",tools:["Excel","SQL","Power BI","Python Basics"],roles:["Data Analyst","Business Analyst"],capstone:"End-to-End Business Analytics Dashboard"},
  {key:"genai",title:"Data Analytics with Gen AI",aliases:/^data analytics (?:with )?(?:gen(?:erative)? ?ai|ai|generative artificial intelligence)\b/,short:"SQL · Python · GenAI",description:"Explore how analytics and AI workflows can automate reporting and help explain business insights.",tools:["SQL","Python","Power BI","GenAI Workflows & Prompting"],roles:["AI-Enabled Data Analyst","BI Analyst"],capstone:"Automated Reporting & AI Insights Pipeline"},
  {key:"web",title:"Full Stack Web Development",aliases:/^full stack(?: web)?(?: development| developer| engineering)?\b/,short:"React · Node.js · APIs",description:"Build web interfaces, server APIs and database-backed applications with a focus on practical engineering.",tools:["React","Node.js","Databases","REST APIs","Deployment"],roles:["Full Stack Developer","Software Engineer"],capstone:"Production Web Application"},
  {key:"product",title:"Product Management",aliases:/^product management\b/,short:"Research · PRDs · Metrics",description:"Investigate user needs, prioritise product decisions and translate evidence into a testable launch specification.",tools:["PRDs","User Research","Product Metrics","Roadmapping","AI Prototyping"],roles:["Associate Product Manager","Product Analyst"],capstone:"Live Product Case Study & Launch Spec"},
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
