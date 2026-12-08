import type { CatalogCourseSummary, CatalogProgramSummary } from "../../lib/catalog-api"
import { catalogueDetailPath, type CatalogueSelection } from "../../lib/learner-discovery"
import { isPublicProgrammeIndexRow } from "../../lib/programme-catalogue"
import { programmeTruth } from "./programme-truth"

export type CatalogueCardRow = {
  key: string
  slug: string
  selection: CatalogueSelection
  href: string
  title: string
  subject: string
  level: string
  line: string
  type: "Skill Course" | "Pro Programme" | "Certificate programme" | "Programme"
  /** Explicit programme classification, not a promise of a credential or placement. */
  certificateProgramme?: boolean
  careerSupport?: boolean
  duration: string
  format: string
  open: boolean
  coverUrl?: string
  moduleCount: number
}

export type CatalogueSubject = { value: string; label: string; count: number }
export type CatalogueCoverKind = "analytics" | "software" | "ai" | "business" | "marketing" | "finance" | "design" | "learning"

/** Filtering normalises editor whitespace/casing without rewriting the published label. */
export function catalogueSubjectKey(subject: string): string {
  return subject.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase()
}

/** Only subjects represented in the current public response can become discovery controls. */
export function catalogueSubjects(rows: readonly CatalogueCardRow[]): CatalogueSubject[] {
  const subjects = new Map<string, CatalogueSubject>()
  for (const row of rows) {
    const value = catalogueSubjectKey(row.subject)
    if (!value) continue
    const existing = subjects.get(value)
    if (existing) existing.count += 1
    else subjects.set(value, { value, label: row.subject.trim().replace(/\s+/g, " "), count: 1 })
  }
  return [...subjects.values()].sort((a, b) => a.label.localeCompare(b.label))
}

export function catalogueMatchesSubject(row: CatalogueCardRow, subject: string): boolean {
  const key = catalogueSubjectKey(subject)
  return !key || catalogueSubjectKey(row.subject) === key
}

/** An editorial order can promote existing rows, never resurrect a withdrawn listing. */
export function orderCatalogueRows(rows: readonly CatalogueCardRow[], featuredKeys: readonly string[] = []): CatalogueCardRow[] {
  const available = new Map(rows.map(row => [row.key, row]))
  const ordered: CatalogueCardRow[] = []
  for (const key of featuredKeys) {
    const row = available.get(key)
    if (!row) continue
    ordered.push(row)
    available.delete(key)
  }
  return [...ordered, ...available.values()]
}

/** Original decorative artwork follows the authored subject, then the title when unspecified. */
export function catalogueCoverKind(row: Pick<CatalogueCardRow, "subject" | "title">): CatalogueCoverKind {
  function identify(value: string): CatalogueCoverKind | undefined {
    const text = value.toLowerCase()
    if (/\b(finance|financial|accounting|investment|banking|economics)\b/.test(text)) return "finance"
    if (/\b(marketing|campaign|advertising|branding|seo|social media)\b/.test(text)) return "marketing"
    if (/\b(ai|artificial intelligence|generative|machine learning|deep learning)\b/.test(text)) return "ai"
    if (/\b(data|analytics|analysis|sql|excel|power bi|tableau|statistics)\b/.test(text)) return "analytics"
    if (/\b(web|software|engineering|programming|coding|python|javascript|html|css|computer|technology|it|cloud|cybersecurity|devops|full[ -]?stack)\b/.test(text)) return "software"
    if (/\b(business|management|leadership|entrepreneurship|product|operations)\b/.test(text)) return "business"
    if (/\b(design|creative|illustration|ux|ui|art)\b/.test(text)) return "design"
    return undefined
  }
  return identify(row.subject) ?? identify(row.title) ?? "learning"
}

/** Presentation comes from published records; static slug maps never replace an editor's copy. */
export function catalogueCardRows(programmes: readonly CatalogProgramSummary[], courses: readonly CatalogCourseSummary[]): CatalogueCardRow[] {
  const publicProgrammes = programmes.filter(isPublicProgrammeIndexRow)
  // A programme and a course are separate authored records. Never suppress an
  // actual published course merely because a programme links to it.
  const programmeRows = publicProgrammes.map((program): CatalogueCardRow => {
    const selection: CatalogueSelection = { kind: "program", slug: program.slug }
    const linkedCourse = courses.find(course => program.linkedCourseSlugs.includes(course.slug))
    const truth = programmeTruth(program)
    const programType = program.programType.toUpperCase()
    return {
      key: `program:${program.slug}`, slug: program.slug, selection, href: catalogueDetailPath(selection),
      title: program.name, line: program.desc, subject: program.category || linkedCourse?.category || "",
      level: program.level, type: programType === "CERTIFICATE" ? "Certificate programme" : programType === "PROFESSIONAL" ? "Pro Programme" : "Programme",
      certificateProgramme: programType === "CERTIFICATE",
      careerSupport: program.careerSupport === true,
      duration: program.duration, format: program.format, open: truth.authored && truth.enrollable,
      coverUrl: program.coverUrl || linkedCourse?.coverUrl, moduleCount: program.moduleCount,
    }
  })
  const courseRows = courses.map((course): CatalogueCardRow => {
    const selection: CatalogueSelection = { kind: "course", slug: course.slug }
    return {
      key: `course:${course.slug}`, slug: course.slug, selection, href: catalogueDetailPath(selection),
      title: course.title, line: course.description || course.outcome || "", subject: course.category,
      level: course.level, type: "Skill Course", duration: course.duration, format: course.mode,
      open: course.enrollable === true, coverUrl: course.coverUrl, moduleCount: course.moduleCount,
    }
  })
  return [...new Map([...programmeRows, ...courseRows].map(row => [row.key, row])).values()]
    .sort((a, b) => Number(b.open) - Number(a.open) || a.title.localeCompare(b.title))
}

export type CatalogueType = "all" | "certification" | "certificate" | "professional" | "career-support"
export const CATALOGUE_TYPES: readonly { value: CatalogueType; label: string }[] = [
  { value: "all", label: "All courses" },
  { value: "certificate", label: "Certificate programmes" },
  { value: "professional", label: "Professional programmes" },
  { value: "career-support", label: "Career assistance" },
  { value: "certification", label: "Skill courses" },
]
export function catalogueType(value: string | null): CatalogueType {
  return CATALOGUE_TYPES.some(item => item.value === value) ? value as CatalogueType : "all"
}
export function catalogueMatchesType(row: CatalogueCardRow, type: CatalogueType): boolean {
  return type === "all" || (type === "career-support" ? row.careerSupport === true : type === "certificate" ? row.certificateProgramme === true
    : type === "professional" ? row.type === "Pro Programme"
    : row.type === "Skill Course" && row.certificateProgramme !== true)
}
export function catalogueFacetValues(rows: readonly CatalogueCardRow[], key: "level" | "format" | "duration"): string[] {
  return [...new Set(rows.map(row => row[key].trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b))
}
