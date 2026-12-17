/**
 * Public catalogue records remain editable: DB/API facts win over legacy slug maps.
 * Run: npx tsx scripts/test-public-catalogue-copy.ts
 */
import { readFileSync } from "node:fs"
import { courses, workshops, blogPosts } from "../src/data.ts"
import { authoredCourseCurriculum, curriculumHeading, dataAnalyticsModuleSummary, effectiveAuthoredCourseCopy, effectiveProgrammePublicFacts, modulePhrase, productManagementModuleSummary } from "../src/lib/public-catalogue-copy.ts"
import { overlayPublicCourse, overlayPublicProgramme, publicProgrammeName } from "../server/src/lib/public-catalogue-copy.ts"
import { catalogueCardRows, catalogueMatchesSubject, catalogueSubjectKey, catalogueSubjects, orderCatalogueRows, catalogueMatchesType } from "../src/components/programme/catalogue-presentation.ts"
import { mapCatalogCourseDetail, mapCatalogProgramDetail } from "../src/lib/catalog-api.ts"

function assert(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message) }
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")

for (const slug of ["data-analytics", "product-management", "newly-authored-course"]) {
  const edited = { slug, desc: "An editor’s updated introduction.", longDesc: "The published learning overview.", outcomes: ["An editor-defined learning outcome"], forWhom: ["The published audience"], mode: "Recorded", price: 2345, enrollable: false }
  const snapshot = JSON.stringify(edited)
  assert(JSON.stringify(effectiveAuthoredCourseCopy(edited)) === snapshot, `${slug}: frontend must preserve editor fields`)
  assert(JSON.stringify(overlayPublicCourse(edited)) === snapshot, `${slug}: server must preserve editor fields`)
  assert(JSON.stringify(edited) === snapshot, `${slug}: adapters must not mutate the record`)
  const cleared = { ...edited, longDesc: "", outcomes: [], forWhom: [] }
  assert(effectiveAuthoredCourseCopy(cleared).outcomes.length === 0 && overlayPublicCourse(cleared).longDesc === "", `${slug}: intentionally cleared content must not reappear from a static map`)
}
const defaultProduct = overlayPublicCourse({
  slug: "product-management", desc: "Learn product thinking, user evidence, problem framing, prioritisation, and specification on a fictional retail operations case.",
  longDesc: "Edited course overview", outcomes: [], forWhom: [], mode: "Recorded + SkyLab",
})
assert(defaultProduct.desc.endsWith("on a real-world retail operations case study.") &&
  defaultProduct.longDesc === "Edited course overview", "Only the original Product Management seed copy is refreshed")
for (const slug of ["data-analytics-pro", "product-management", "sql-certificate", "new-programme"]) {
  const edited = { slug, name: "Editor’s programme name", desc: "Published programme description", format: "Recorded", moduleCount: 9, linkedCourseSlugs: ["data-analytics"], enrollmentStatus: "coming_soon", price: 2345 }
  const served = overlayPublicProgramme(edited)
  const shown = effectiveProgrammePublicFacts(edited)
  assert(served.name === edited.name && publicProgrammeName(slug, edited.name) === edited.name, `${slug}: API name wins`)
  assert(shown.desc === edited.desc && served.desc === edited.desc && shown.format === edited.format, `${slug}: API copy wins`)
  assert(shown.taughtModuleCount === 9 && served.moduleCount === 9, `${slug}: linked-course count is not replaced by a static count`)
  assert(served.enrollmentStatus === edited.enrollmentStatus && served.price === edited.price, `${slug}: copy cannot change access or price`)
  assert(overlayPublicProgramme({ ...edited, linkedCourseSlugs: [] }).moduleCount === 0, `${slug}: an unlinked outline is not taught modules`)
  assert(effectiveProgrammePublicFacts({ ...edited, linkedCourseSlugs: [] }).taughtModuleCount === 0, `${slug}: frontend also keeps unlinked taught count at zero`)
}

const apiCourse = mapCatalogCourseDetail({ slug: "custom-course", title: "Edited title", desc: "Edited summary", longDesc: "Long overview", category: "Design", level: "Beginner", duration: "6 weeks", mode: "Recorded", price: 3200, originalPrice: 3200, enrollable: true, authoredInApp: true, coverUrl: "/api/v1/catalog/courses/custom-course/cover", outcomes: ["Published outcome"], forWhom: ["Published audience"], curriculum: [{ sourceId: "m1", order: 0, title: "Edited module", description: "Overview", topics: ["Topic"], nodes: [{ sourceId: "p1", order: 0, title: "Published project", nodeType: "PROJECT", duration: "2 hr", notesBody: "PRIVATE" }] }] })
assert(apiCourse.title === "Edited title" && apiCourse.coverUrl?.endsWith("/cover"), "Course mapper preserves identity and uploaded cover")
assert(apiCourse.curriculum[0].description === "Overview" && apiCourse.curriculum[0].nodes[0].title === "Published project", "Course mapper preserves public curriculum metadata")
assert(!("notesBody" in apiCourse.curriculum[0].nodes[0]), "Public curriculum never exposes private teaching bodies")
const apiProgram = mapCatalogProgramDetail({ slug: "data-analytics-pro", name: "Editor’s analytics title", desc: "Editor’s analytics summary", duration: "10 weeks", format: "Recorded", level: "Intermediate", programType: "PROFESSIONAL", enrollmentStatus: "OPEN", linkedCourseSlugs: ["data-analytics"], moduleCount: 9, whatYouWillLearn: ["Edited outcome"], whoIsItFor: ["Edited audience"], curriculum: [{ title: "Published programme outline", topics: ["Public topic"], nodes: [] }], linkedCourses: [{ slug: "data-analytics", title: "Edited linked-course title", curriculum: apiCourse.curriculum }] })
assert(apiProgram.whatYouWillLearn?.[0] === "Edited outcome" && apiProgram.whoIsItFor?.[0] === "Edited audience", "Programme authoring fields survive the public mapper")
assert(apiProgram.curriculum?.[0].topics?.[0] === "Public topic" && apiProgram.linkedCourses?.[0].title === "Edited linked-course title", "Programme outline and linked teaching are separate API metadata")
const rows = catalogueCardRows([apiProgram], [apiCourse])
assert(rows.some(row => row.title === apiProgram.name && row.line === apiProgram.desc && row.duration === "10 weeks"), "Cards never replace API programme title, summary or duration by slug")
assert(rows.some(row => row.title === apiCourse.title && row.coverUrl === apiCourse.coverUrl), "Newly published courses appear with editor-provided metadata")
assert(catalogueCardRows([], []).length === 0, "An empty published catalogue stays empty")
const linked = { ...apiCourse, slug: "data-analytics", title: "Admin edited teaching title" }
const supported = mapCatalogProgramDetail({ ...apiProgram, programType: "PROFESSIONAL", careerSupport: true, linkedCourseSlugs: [linked.slug], enrollmentStatus: "OPEN" })
const paired = catalogueCardRows([supported], [linked])
assert(paired.some(row => row.key === "course:data-analytics" && row.title === linked.title), "A linked published teaching record remains discoverable under its admin title")
assert(paired.some(row => row.key === "program:" + supported.slug && row.title === supported.name), "A linked programme retains its independent admin title")
assert(paired.filter(row => catalogueMatchesType(row,"career-support")).length === 1, "Career assistance requires an explicitly enabled programme field")
assert(catalogueCardRows([{ ...supported, careerSupport: null }], [linked]).every(row => !catalogueMatchesType(row,"career-support")), "Unknown career assistance never becomes a claim")
assert(catalogueCardRows([{ ...supported, programType: "CERTIFICATE" }], [linked]).filter(row => catalogueMatchesType(row,"certificate")).length === 1, "Certificate programme is classified by stored type, not inferred from a skill course")
assert(catalogueCardRows([], [linked]).some(row => row.title === linked.title), "Hiding a programme does not hide an independently published course")
const closed = catalogueCardRows([{ ...apiProgram, enrollmentStatus: "coming_soon" }], [])
assert(closed.length === 1 && !closed[0].open, "A published outline does not open enrolment")

// Discovery uses only the supplied published snapshot, including new editor-defined subjects.
const discoveryRows = catalogueCardRows([], [
  { ...apiCourse, slug: "campaign-planning", title: "Campaign Planning", category: "Marketing" },
  { ...apiCourse, slug: "data-intro", title: "Data Introduction", category: " Data   science " },
  { ...apiCourse, slug: "data-next", title: "Data Next Steps", category: "data science" },
  { ...apiCourse, slug: "untagged", title: "New Course", category: " " },
])
const discovered = catalogueSubjects(discoveryRows)
assert(discovered.length === 2 && discovered.some(subject => subject.value === "marketing" && subject.count === 1), "Subjects are derived from actual rows, including a newly published nontechnical subject")
assert(discovered.find(subject => subject.value === "data science")?.count === 2, "Case/whitespace variations do not split a subject into empty or duplicate filters")
assert(catalogueSubjectKey(" Ｄａｔａ  science ") === "data science", "Copied full-width characters share the same subject key")
assert(discoveryRows.filter(row => catalogueMatchesSubject(row, " DATA   SCIENCE ")).length === 2, "Homepage and catalogue subject matching accept existing mixed-case URLs")
assert(discoveryRows.filter(row => catalogueMatchesSubject(row, "")).length === 4, "All subjects retains uncategorised published records")
assert(discoveryRows.filter(row => catalogueMatchesSubject(row, "Finance")).length === 0, "Unknown subjects do not invent results")
const afterWithdrawal = discoveryRows.filter(row => row.subject !== "Marketing")
assert(!catalogueSubjects(afterWithdrawal).some(subject => subject.value === "marketing") && catalogueSubjects([]).length === 0, "Withdrawing the last subject record removes its discovery option; an empty catalogue has none")

const originalDiscoveryKeys = discoveryRows.map(row => row.key)
const featuredKey = discoveryRows[2].key
const arranged = orderCatalogueRows(discoveryRows, ["program:withdrawn", featuredKey, featuredKey])
assert(arranged[0] === discoveryRows[2] && arranged.length === discoveryRows.length, "Featured ordering promotes one live row, ignoring stale and duplicate references")
assert(arranged.slice(1).every((row, index) => row === discoveryRows.filter(item => item.key !== featuredKey)[index]), "Unfeatured records retain their existing availability/title order and record identity")
assert(JSON.stringify(discoveryRows.map(row => row.key)) === JSON.stringify(originalDiscoveryKeys), "Editorial ordering cannot mutate the source catalogue")
assert(orderCatalogueRows([], [featuredKey]).length === 0 && !orderCatalogueRows(afterWithdrawal, ["course:campaign-planning"]).some(row => row.key === "course:campaign-planning"), "Stored featuring cannot resurrect an unpublished course")

assert(modulePhrase(1) === "One module" && modulePhrase(5) === "Five modules", "Module headings handle singular and plural")
assert(curriculumHeading(1, 1) === "One module, one lesson.", "Curriculum heading handles singular counts")
assert(dataAnalyticsModuleSummary(1).startsWith("One module takes") && productManagementModuleSummary(1).startsWith("One module on"), "Legacy fallback headings remain count-aware")
const pmCourse = courses.find(course => course.slug === "product-management")
assert(pmCourse && authoredCourseCurriculum(pmCourse).length === pmCourse.modules.length, "Explicit offline curriculum fallback still maps the authored record")
const coursePage = read("src/pages/CourseDetailPage.tsx")
const programPage = read("src/pages/ProgramPage.tsx")
const catalogRoute = read("server/src/routes/catalog.ts")
const hook = read("src/hooks/useCatalog.ts")
assert(coursePage.includes("PublicLearningDetail") && programPage.includes("PublicLearningDetail"), "Drawer/full-page routes share the public detail view")
assert(!coursePage.includes("courseBySlug") && !programPage.includes("authoredProgrammeContent"), "Public detail copy is not replaced by static marketing maps")
assert(!catalogRoute.includes("ensureCanonicalCourseCurriculumSynced"), "A catalogue read cannot overwrite editor-authored curriculum")
assert(!catalogRoute.includes("DATA_SCIENCE_AI_CATALOG_FALLBACK"), "A withdrawn course cannot reappear through a server fallback")
assert(!hook.includes("mergeCourseSummaries") && hook.includes('"courses:list", fetchCatalogCourses'), "Successful API list results must not be supplemented with archived static records")
assert(/select: publicNodeSelect/.test(catalogRoute), "Public linked curriculum selects only summary fields")

const data = read("src/data.ts")
const workshopBlock = data.slice(data.indexOf("export const workshops"), data.indexOf("export type BlogPost"))
assert(!/date:/.test(workshopBlock), "Workshop records must not carry a date")
assert(!/\bprice:/.test(workshopBlock), "Workshop records must not carry a price")
assert(!/originalPrice:/.test(workshopBlock), "Workshop records must not carry an original price")
assert(!/August/.test(workshopBlock), "Workshop records must not carry a past calendar date")
for (const workshop of workshops) {
  assert(!("date" in workshop), `${workshop.slug} still has a date`)
  assert(!("price" in workshop), `${workshop.slug} still has a price`)
  assert(!("originalPrice" in workshop), `${workshop.slug} still has an original price`)
}
const workshopsPage = read("src/pages/WorkshopsPage.tsx")
const workshopDetail = read("src/pages/WorkshopDetailPage.tsx")
assert(/Date not set/.test(workshopsPage), "Workshop list says the date is not set")
assert(!/workshop\.date|workshop\.price|originalPrice/.test(workshopsPage + workshopDetail), "Workshop pages must not render date or price fields")
assert(blogPosts.some((post) => post.date.includes("August 2026")), "Blog publication dates stay in place")

const journey = read("src/pages/home/Repolish.tsx")
assert((journey.match(/Illustrative preview · Not connected/g) ?? []).length >= 2, "Career Prep walkthrough must label the sample profile as not connected")
assert(/Illustrative preview, not connected/.test(journey), "The walkthrough must expose the disclosure to assistive technology")

console.log("public catalogue copy: ok")
