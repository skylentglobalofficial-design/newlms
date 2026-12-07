import type { Degree, DegreeAsset, DegreeCurriculumDocument, DegreeLevel, DegreePageContent, DegreeSection, DeliveryMode } from "./degrees"

export type PublicDegreePayload = { data?: unknown }
const LEVELS = new Set<DegreeLevel>(["UNDERGRADUATE", "POSTGRADUATE"])
const MODES = new Set<DeliveryMode>(["ONLINE", "CAMPUS"])

function recordFrom(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {}
}
function textFrom(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}
function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && Boolean(item.trim())).map(item => item.trim()) : []
}

/** Only same-site paths and HTTPS assets are rendered from editable content. */
export function safeDegreeUrl(value: unknown): string | undefined {
  const text = textFrom(value)
  if (!text || text.length > 2000 || /[\s\\<>\u0000-\u001f\u007f]/.test(text)) return undefined
  if (/%(?:0[0-9a-f]|1[0-9a-f]|7f|5c)/i.test(text)) return undefined
  if (text.startsWith("/") && !text.startsWith("//") && !/^\/%2f/i.test(text)) return text
  try {
    const url = new URL(text)
    return url.protocol === "https:" && !url.username && !url.password ? url.href : undefined
  } catch { return undefined }
}
export function degreeAssetFrom(value: unknown): DegreeAsset | undefined {
  const row = recordFrom(value)
  const src = safeDegreeUrl(row.src)
  const alt = textFrom(row.alt)
  if (!src || !alt) return undefined
  return { src, alt, caption: textFrom(row.caption), standIn: row.standIn !== false }
}

/** Reads both the historical stage array and the versioned authoring document. */
export function degreeDocumentFrom(value: unknown): DegreeCurriculumDocument {
  const document = recordFrom(value)
  const rawStages = Array.isArray(value) ? value : Array.isArray(document.stages) ? document.stages : []
  const stages = rawStages.flatMap(value => {
    const stage = recordFrom(value)
    const label = textFrom(stage.label)
    const subjects = stringList(stage.subjects)
    return label && subjects.length ? [{ label, subjects, teaching: textFrom(stage.teaching) }] : []
  })
  const rawContent = recordFrom(document.content)
  const sectionTitles: DegreePageContent["sectionTitles"] = {}
  const rawTitles = recordFrom(rawContent.sectionTitles)
  for (const key of ["overview", "curriculum", "outcomes", "admissions"] as DegreeSection[]) {
    const title = textFrom(rawTitles[key])
    if (title) sectionTitles[key] = title
  }
  return {
    schemaVersion: 1,
    stages,
    content: {
      heroAsset: degreeAssetFrom(rawContent.heroAsset),
      overview: textFrom(rawContent.overview),
      outcomes: stringList(rawContent.outcomes),
      admissions: textFrom(rawContent.admissions),
      brochureUrl: safeDegreeUrl(rawContent.brochureUrl),
      enquiryLabel: textFrom(rawContent.enquiryLabel),
      brochureLabel: textFrom(rawContent.brochureLabel),
      sectionTitles,
    },
  }
}

export function degreeFromPublicRow(value: unknown): Degree | null {
  const row = recordFrom(value)
  if (row.status !== "PUBLISHED") return null
  const slug = textFrom(row.slug)
  const title = textFrom(row.title)
  const discipline = textFrom(row.discipline)
  if (!slug || !title || !discipline || typeof row.sample !== "boolean") return null
  if (!LEVELS.has(row.level as DegreeLevel) || !MODES.has(row.deliveryMode as DeliveryMode)) return null
  const document = degreeDocumentFrom(row.curriculum)
  const institution = recordFrom(row.institution)
  const institutionName = textFrom(institution.name)
  const city = textFrom(institution.city)
  return {
    slug, title, discipline,
    deliveryMode: row.deliveryMode as DeliveryMode,
    programmeType: "DEGREE",
    level: row.level as DegreeLevel,
    status: row.sample ? "coming_soon" : "open",
    sample: row.sample,
    description: textFrom(row.description),
    duration: textFrom(row.duration),
    eligibility: textFrom(row.eligibility),
    intake: textFrom(row.intake),
    tuitionFee: textFrom(row.tuitionFee),
    skills: stringList(row.skills),
    careerRoles: stringList(row.careerRoles),
    curriculum: document.stages,
    content: document.content,
    heroAsset: document.content.heroAsset ?? degreeAssetFrom(row.heroAsset),
    institution: institutionName ? {
      name: institutionName,
      slug: textFrom(institution.slug),
      awardingBody: textFrom(institution.awardingBody),
      verified: institution.verified === true,
    } : undefined,
    location: city ? { city, country: textFrom(institution.country) } : undefined,
  }
}
export function degreesFromPublicPayload(payload: unknown): Degree[] {
  const data = recordFrom(payload).data
  if (!Array.isArray(data)) return []
  return data.flatMap(row => {
    const degree = degreeFromPublicRow(row)
    return degree ? [degree] : []
  })
}

/** Published API results are authoritative, including an intentionally empty catalogue. */
export function mergeDegreeCatalogues(_samples: readonly Degree[], published: readonly Degree[]): Degree[] {
  return [...published]
}
export function catalogueOrSamples(published: readonly Degree[]): Degree[] { return [...published] }
