/** Shared degree contract. Public records are loaded from /api/v1/degrees. */
export type DeliveryMode = "ONLINE" | "CAMPUS"
export type DegreeProgrammeType = "DEGREE"
export type DegreeLevel = "UNDERGRADUATE" | "POSTGRADUATE"
export type DegreeStatus = "open" | "waitlist" | "coming_soon"

export type DegreeAsset = { src: string; alt: string; caption?: string; standIn?: boolean }
export type DegreeInstitution = {
  name: string
  slug?: string
  awardingBody?: string
  verified?: boolean
}
export type DegreeLocation = { city: string; country?: string; campusAddress?: string; gettingThere?: string; visiting?: string }
export type DegreeLearningMode = { pacing?: string; liveSessions?: string; support?: string }
export type DegreeCurriculumStage = { label: string; subjects: string[]; teaching?: string }
export type DegreeCertificate = { title: string; awardedBy: string }
export type DegreeSection = "overview" | "curriculum" | "outcomes" | "admissions"
export type DegreePageContent = {
  heroAsset?: DegreeAsset
  overview?: string
  outcomes?: string[]
  admissions?: string
  brochureUrl?: string
  enquiryLabel?: string
  brochureLabel?: string
  sectionTitles?: Partial<Record<DegreeSection, string>>
}
/**
 * Stored in the existing Degree.curriculum JSON column, not a second CMS record.
 * Legacy stage arrays remain readable. No database migration is required.
 */
export type DegreeCurriculumDocument = {
  schemaVersion: 1
  stages: DegreeCurriculumStage[]
  content: DegreePageContent
}
export type Degree = {
  slug: string
  title: string
  deliveryMode: DeliveryMode
  programmeType: DegreeProgrammeType
  level: DegreeLevel
  discipline: string
  status: DegreeStatus
  sample: boolean
  description?: string
  institution?: DegreeInstitution
  location?: DegreeLocation
  duration?: string
  tuitionFee?: string
  heroAsset?: DegreeAsset
  gallery?: DegreeAsset[]
  learningMode?: DegreeLearningMode
  curriculum?: DegreeCurriculumStage[]
  content?: DegreePageContent
  tools?: string[]
  labs?: string[]
  projects?: string[]
  assessments?: string[]
  certificate?: DegreeCertificate
  careerRoles?: string[]
  skills?: string[]
  intake?: string
  eligibility?: string
  residence?: string
}

export const PUBLISHED_BY_INSTITUTION = "Details will be published when confirmed."

/** Compatibility helpers. There are no fabricated local degree records. */
export function listDegrees(_mode?: DeliveryMode): Degree[] { return [] }
export function getDegree(_slug: string | undefined): Degree | null { return null }

const MODE_SEGMENT: Record<DeliveryMode, "online" | "campus"> = { ONLINE: "online", CAMPUS: "campus" }
export function deliveryModeLabel(mode: DeliveryMode): string { return mode === "ONLINE" ? "Online" : "On campus" }
export function degreeLevelName(level: DegreeLevel): string { return level === "UNDERGRADUATE" ? "Undergraduate" : "Postgraduate" }
export function deliveryModeSegment(mode: DeliveryMode): "online" | "campus" { return MODE_SEGMENT[mode] }
export function deliveryModeFromParam(value: string | null | undefined): DeliveryMode | null {
  return value === "online" ? "ONLINE" : value === "campus" ? "CAMPUS" : null
}
export function degreePath(degree: Pick<Degree, "slug" | "deliveryMode">): string {
  return "/education/" + MODE_SEGMENT[degree.deliveryMode] + "/" + encodeURIComponent(degree.slug)
}
export function degreeListingPath(mode?: DeliveryMode | null, level?: DegreeLevel | null): string {
  const query = new URLSearchParams()
  if (level === "UNDERGRADUATE") query.set("level", "ug")
  if (level === "POSTGRADUATE") query.set("level", "pg")
  if (mode) query.set("mode", MODE_SEGMENT[mode])
  const qs = query.toString()
  return qs ? "/education?" + qs : "/education"
}
