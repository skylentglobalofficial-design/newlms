/**
 * Programme page practice links and public availability wording.
 * Run: npx tsx scripts/test-programme-positioning.ts
 */
import { readFileSync } from "node:fs"
import { programmeTruth } from "../src/components/programme/programme-truth"
import { catalogueCardRows } from "../src/components/programme/catalogue-presentation"
import { mapCatalogCourseDetail, mapCatalogProgramDetail } from "../src/lib/catalog-api"
import { parseProgramAccess } from "../src/lib/lms-api"
import {
  AVAILABILITY_UNKNOWN,
  homeCataloguePhase,
  publicCatalogueState,
  publicCatalogueStatus,
  summarizeCatalogueAvailability,
  type CatalogueOfferStatus,
} from "../src/lib/catalogue-availability"
import { catalogueCourseType, catalogueSubjectLabel, programmeStudyDuration } from "../src/lib/learner-discovery"
import { LIVE_PROGRAMME_SLUGS, catalogueProgrammeIsOpen } from "../src/lib/programme-catalogue"
import {
  DATA_ANALYTICS_SQL_LAB,
  HARBOR_DESK_WORKSPACE,
  practiceWorkspaceHref,
  programmeAccessAllowsWorkspace,
  programmeEnrollmentAllowsWorkspace,
} from "../src/lib/practice-workspace-access"

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message)
}

const template = readFileSync(new URL("../src/components/programme/ProfessionalProgrammeTemplate.tsx", import.meta.url), "utf8")
const home = readFileSync(new URL("../src/pages/home/Repolish.tsx", import.meta.url), "utf8")
const homePage = readFileSync(new URL("../src/pages/HomePage.tsx", import.meta.url), "utf8")
const programmes = readFileSync(new URL("../src/pages/ProgramsPage.tsx", import.meta.url), "utf8")
const rail = readFileSync(new URL("../src/pages/home/HomeCourseRail.tsx", import.meta.url), "utf8")
const card = readFileSync(new URL("../src/components/programme/CatalogueCourseCard.tsx", import.meta.url), "utf8")
const accessClient = readFileSync(new URL("../src/lib/lms-api.ts", import.meta.url), "utf8")
const enrolment = readFileSync(new URL("../server/src/lib/lms.ts", import.meta.url), "utf8")
const labs = readFileSync(new URL("../server/src/lib/skylent-labs/service.ts", import.meta.url), "utf8")

assert(practiceWorkspaceHref("northwind") === "/os/labs/data-analytics/northwind", "Data Analytics practice must open the SQL lab")
assert(practiceWorkspaceHref("northwind") === DATA_ANALYTICS_SQL_LAB, "SQL lab href must stay on the lab path helper")
assert(!practiceWorkspaceHref("northwind").includes("l6"), "SQL lab link must not target lesson l6")
assert(!practiceWorkspaceHref("northwind").includes("lesson="), "SQL lab link must not attach a lesson")
assert(practiceWorkspaceHref("harbor-desk") === "/os/projects/product-management/harbor-desk-case", "Product Management practice must open the Harbor Desk workspace")
assert(practiceWorkspaceHref("harbor-desk") === HARBOR_DESK_WORKSPACE, "Harbor Desk href must stay on the project path helper")
assert(!practiceWorkspaceHref("harbor-desk").includes("l6"), "Harbor Desk link must not target lesson l6")
assert(!/lessons\/l6|practiceLessonPath|includes\("northwind"\)|includes\("harbor desk"\)/.test(template), "Programme page must not choose a practice lesson by title")
assert(/practiceWorkspaceHref\(/.test(template), "Programme page must use the workspace href")
assert(/programmeAccessAllowsWorkspace\(/.test(template) && /programmeEnrollmentAllowsWorkspace\(/.test(template), "Programme page must require this programme's enrolment")
assert(!/linkedCourses/.test(template), "Programme page must not authorize a workspace from another programme's linked courses")
assert(/Open the SQL lab/.test(template) && /Open the case workspace/.test(template), "Workspace links must name the SQL lab and the case workspace")
assert(/A new learner starts at Not started/.test(template), "A new learner still starts at Not started")
assert(
  /workspaceAccess === "allowed" \? \(\s*<Link className="pp-practice__link" to=\{practiceHref\}>/.test(template),
  "The workspace link is inside the allowed branch",
)

const dataScienceOnly = [{
  status: "active",
  programSlug: "data-science-ai",
  linkedCourseSlugs: ["data-analytics", "python-programming"],
}]
assert(!programmeEnrollmentAllowsWorkspace(dataScienceOnly, "data-analytics-pro"), "Data Science enrolment must not open the Data Analytics workspace")
assert(!programmeAccessAllowsWorkspace("data-analytics-pro", {
  enrolled: false,
  canAccess: false,
  programSlug: "data-analytics-pro",
}), "A programme access denial must hide the workspace link")
assert(!programmeAccessAllowsWorkspace("data-analytics-pro", {
  enrolled: true,
  canAccess: true,
  programSlug: "data-science-ai",
}), "Access for a different programme must not open this workspace")
assert(programmeEnrollmentAllowsWorkspace([{
  status: "active",
  programSlug: "data-analytics-pro",
  linkedCourseSlugs: ["data-analytics"],
}], "data-analytics-pro"), "An active Data Analytics programme enrolment may open its workspace")
assert(programmeAccessAllowsWorkspace("product-management", {
  enrolled: true,
  canAccess: true,
  programSlug: "product-management",
}), "Product Management access may open Harbor Desk")
assert(!programmeEnrollmentAllowsWorkspace([{
  status: "withdrawn",
  programSlug: "product-management",
}], "product-management"), "A closed enrolment must not open the workspace")
assert(!programmeAccessAllowsWorkspace("data-analytics-pro", null), "Missing access must not open a workspace")
assert(!programmeAccessAllowsWorkspace("data-analytics-pro", {
  enrolled: true,
  canAccess: false,
  programSlug: "data-analytics-pro",
}), "enrolled without canAccess must not open the workspace")
assert(!programmeAccessAllowsWorkspace("data-analytics-pro", {
  enrolled: false,
  canAccess: true,
  programSlug: "data-analytics-pro",
}), "canAccess without enrolled must not open the workspace")
assert(programmeEnrollmentAllowsWorkspace([{
  status: "completed",
  programSlug: "data-analytics-pro",
}], "data-analytics-pro"), "A completed programme enrolment may open its workspace")

function throwsIncomplete(body: unknown): boolean {
  try {
    parseProgramAccess(body)
    return false
  } catch (error) {
    return error instanceof Error && error.message === "Programme access response was incomplete."
  }
}
assert(throwsIncomplete({}), "A 200 body with no data object is incomplete")
assert(throwsIncomplete({ data: null }), "A 200 body with null data is incomplete")
assert(throwsIncomplete({ data: { enrolled: false } }), "A 200 body missing the boolean flags is incomplete")
assert(
  JSON.stringify(parseProgramAccess({
    data: { authenticated: false, enrolled: false, canAccess: false, reason: "login_required" },
  })) === JSON.stringify({ authenticated: false, enrolled: false, canAccess: false, reason: "login_required" }),
  "A signed-out access body remains valid without a programme slug",
)
assert(
  parseProgramAccess({
    data: {
      authenticated: true,
      enrolled: false,
      canAccess: false,
      reason: "not_enrolled",
      programSlug: "data-analytics-pro",
      programName: "Data Analytics",
    },
  }).programSlug === "data-analytics-pro",
  "A real not-enrolled access body is accepted",
)
const contradictory = parseProgramAccess({
  data: { authenticated: true, enrolled: true, canAccess: false, programSlug: "data-analytics-pro" },
})
assert(contradictory.enrolled === true && contradictory.canAccess === false, "Contradictory booleans are a real payload, not a missing body")
assert(!programmeAccessAllowsWorkspace("data-analytics-pro", contradictory), "That payload still does not open the workspace")
assert(/return parseProgramAccess\(result\)/.test(accessClient), "fetchProgramAccess validates the body before returning it")

assert(publicCatalogueState(true, true) === "open", "Confirmed open stays open")
assert(publicCatalogueStatus("open") === "Open for enrolment", "Confirmed open is labelled open")
assert(publicCatalogueState(true, false) === "closed", "Confirmed closed stays closed")
assert(publicCatalogueStatus("closed") === "Not open yet", "Confirmed closed is labelled not open")
assert(publicCatalogueState(false, true) === "unknown" && publicCatalogueState(false, false) === "unknown", "An unconfirmed catalogue is unknown for open and closed rows")
assert(publicCatalogueStatus("unknown") === AVAILABILITY_UNKNOWN, "Unknown availability uses the neutral sentence")
assert(!/not open|enrolment is unavailable|open for enrolment/i.test(publicCatalogueStatus("unknown")), "Unknown availability must not say the programme is open or closed")

assert(homeCataloguePhase(true, false) === "loading", "An unfinished request is loading")
assert(homeCataloguePhase(true, true) === "loading", "Loading takes priority over a failed request")
assert(homeCataloguePhase(false, true) === "unknown", "A failed catalogue request is unknown")
assert(homeCataloguePhase(false, false) === "confirmed", "A successful catalogue request is confirmed")

// The home rail and catalogue use the same backend-driven presentation model.
const editedCourse = mapCatalogCourseDetail({ slug: "new-course", title: "Editor’s new course", desc: "Published course summary", description: "Published course summary", category: "Design", level: "Beginner", duration: "6 weeks", mode: "Recorded", authoredInApp: true, enrollable: true, curriculum: [] })
const editedProgram = mapCatalogProgramDetail({ slug: "data-analytics-pro", name: "Edited programme", desc: "Published programme summary", duration: "10 weeks", format: "Recorded", level: "Intermediate", programType: "PROFESSIONAL", enrollmentStatus: "OPEN", linkedCourseSlugs: ["data-analytics"], pricing: [] })
const displayed = catalogueCardRows([editedProgram], [editedCourse])
assert(displayed.some(row => row.selection.kind === "course" && row.slug === editedCourse.slug), "Standalone published courses remain discoverable")
assert(displayed.some(row => row.title === editedProgram.name && row.duration === editedProgram.duration && row.type === "Pro Programme"), "Published API title, duration and type win over legacy slug overrides")
assert(!catalogueCardRows([{ ...editedProgram, enrollmentStatus: "coming_soon" }], [])[0].open, "A coming-soon record never becomes open from its outline")
assert(home.includes("catalogueCardRows(programmes, courses)") && home.includes("<HomeCourseRail"), "Home delegates to the shared catalogue model and manual rail")
assert(card.includes('!confirmed ? "Availability unconfirmed"') && card.includes("confirmed && row.open"), "Cards never label an unconfirmed course as open")
assert(rail.includes("loading ?") && rail.includes("!confirmed") && rail.includes("onClick={onRetry}"), "Homepage distinguishes loading, unavailable status and retry")
assert(homePage.includes("homeCataloguePhase(catalog.loading || courses.loading, catalog.offline || courses.offline)"), "Homepage waits for both catalogue responses")
assert(homePage.includes('confirmed={catalogue === "confirmed"}'), "Homepage never confirms a loading or failed catalogue")
assert(programmes.includes("catalog.loading || courses.loading") && programmes.includes("!loading && !catalog.offline && !courses.offline"), "Catalogue waits for both responses before confirming availability")
assert(programmes.includes("summarizeCatalogueAvailability(") && programmes.includes("matchingAvailabilityRows, confirmed, availability, row => offers.get(row).status"), "Catalogue filters and totals use the current confirmed offer status")
assert(programmes.includes('confirmed ? <span>{checking?"Checking enrolment":') && programmes.includes('${openCount} open for enrolment') && programmes.includes("onClick={offers.retry}"), "Catalogue never displays an unconfirmed total and supports retry")

const availabilityRows = [
  { key: "paid", open: true },
  { key: "pending", open: true },
  { key: "unknown", open: true },
  { key: "quote-closed", open: true },
  { key: "not-published-for-enrolment", open: false },
]
const offerStatuses: Record<string, CatalogueOfferStatus> = {
  paid: "open", pending: "loading", unknown: "unavailable",
  "quote-closed": "closed", "not-published-for-enrolment": "open",
}
const summarize = (confirmed: boolean, filter = "") =>
  summarizeCatalogueAvailability(availabilityRows, confirmed, filter, row => offerStatuses[row.key])
const keys = (result: ReturnType<typeof summarize>) => result.filtered.map(row => row.key).join(",")
const initial = summarize(true)
assert(initial.filtered.length === 5 && initial.openCount === 1 && initial.checking && initial.uncertain, "Only a confirmed positive offer counts; unresolved rows stay browseable")
assert(keys(summarize(true, "open")) === "paid", "Open filter excludes loading, unavailable and closed quotes")
assert(keys(summarize(true, "not-open")) === "quote-closed,not-published-for-enrolment", "Closed filter never treats an unavailable or loading quote as closed")
assert(summarize(false).openCount === 0 && summarize(false).uncertain && summarize(false, "open").filtered.length === 0 && summarize(false, "not-open").filtered.length === 0, "Unconfirmed catalogue cannot claim open or closed availability even with stale offer data")
offerStatuses.paid = "loading"
offerStatuses.pending = "loading"
offerStatuses.unknown = "loading"
assert(summarize(true).openCount === 0 && summarize(true).checking, "Retry clears previously confirmed open counts while quotes refresh")
offerStatuses.paid = "open"
offerStatuses.pending = "closed"
offerStatuses.unknown = "open"
const recovered = summarize(true)
assert(recovered.openCount === 2 && !recovered.checking && !recovered.uncertain && keys(summarize(true, "open")) === "paid,unknown", "Recovered quotes update the count and filter together")
const empty = summarizeCatalogueAvailability([], true, "", () => "open")
assert(empty.openCount === 0 && !empty.checking && !empty.uncertain && empty.filtered.length === 0, "Empty confirmed catalogue settles without a phantom offer")

// Existing non-public legacy helpers keep their compatibility contract.
assert(programmeStudyDuration({ slug: "data-analytics-pro", duration: "8 months" }) === "8 weeks", "Legacy analytics duration helper stays compatible")
assert(programmeStudyDuration({ slug: "product-management", duration: "5 months" }) === "8 weeks", "Legacy product duration helper stays compatible")
assert(programmeStudyDuration({ slug: "new-programme", duration: " 7 weeks " }) === "7 weeks", "New legacy helper entries preserve the stored duration")
assert(catalogueCourseType({ slug: "data-analytics-pro", programType: "PROFESSIONAL" }) === "certification", "Legacy flagship type helper stays compatible")
assert(catalogueCourseType({ slug: "full-stack", programType: "PROFESSIONAL" }) === "professional", "Legacy programme type helper stays compatible")
assert(catalogueSubjectLabel(" DM ") === "Digital Marketing" && catalogueSubjectLabel("Finance") === "Finance", "Known abbreviations expand without changing other subjects")

assert(
  JSON.stringify(LIVE_PROGRAMME_SLUGS) === JSON.stringify(["product-management", "data-analytics-pro"]),
  "The public allow-list is still the two live programmes",
)
assert(!catalogueProgrammeIsOpen({
  slug: "data-science-ai",
  enrollmentStatus: "open",
  linkedCourseSlugs: ["data-analytics", "python-programming"],
}), "Data Science stays closed even when the API links a course")
assert(catalogueProgrammeIsOpen({
  slug: "data-analytics-pro",
  enrollmentStatus: "open",
  linkedCourseSlugs: ["data-analytics"],
}), "Data Analytics stays open when the API is open and linked")
assert(!catalogueProgrammeIsOpen({
  slug: "data-analytics-pro",
  enrollmentStatus: "coming_soon",
  linkedCourseSlugs: ["data-analytics"],
}), "A coming-soon programme is not presented as open")
assert(!catalogueProgrammeIsOpen({
  slug: "product-management",
  enrollmentStatus: "open",
  linkedCourseSlugs: [],
}), "An open programme with no linked course is not presented as open")
assert(programmeTruth({
  slug: "data-science-ai",
  enrollmentStatus: "open",
  linkedCourseSlugs: ["data-analytics"],
}).state !== "live", "Data Science enrolment truth stays short of a live taught path")
assert(/programId: program\.id/.test(enrolment), "Programme workspace access still requires enrolment in that programme")
assert(/resolveCourseEnrollment\(userId, course\.id\)/.test(labs), "The SQL lab still uses the existing server enrolment check")

console.log("programme-positioning ok")
