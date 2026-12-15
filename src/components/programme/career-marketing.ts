import type { CatalogueCardRow } from "./catalogue-presentation"

// The LMS catalogue still uses subject-specific artwork. Its copy comes from the row.
export function pathwayFor(row:Pick<CatalogueCardRow,"title"|"slug"|"line">){
  const label = (row.slug+" "+row.title).replace(/-/g," ")
  const key = /gen(?:erative)?\s*ai/i.test(label) ? "genai" :
    /data analytics/i.test(label) ? "analytics" : /full stack/i.test(label) ? "web" :
    /product management/i.test(label) ? "product" : undefined
  return key ? {key,description:row.line} : undefined
}
