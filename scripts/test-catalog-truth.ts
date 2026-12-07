import { readFileSync } from "node:fs"
import { CoursePublicationStatus } from "@prisma/client"
import { courseIsEnrolable } from "../server/src/lib/course-publication.ts"
import { courses, programs } from "../src/data.ts"
import {
  AUTHORED_COURSE_SLUG,
  PROGRAM_COURSE_LINKS,
  catalogCourseListView,
  courseLessonStats,
  courseModuleCards,
  coursePracticeGroups,
  coursePrimaryCta,
  coursePublicView,
  isAuthoredCourse,
  linkedCourseSlugsForProgram,
  programmeAfterEnrolCopy,
  programmePublicView,
} from "../src/lib/catalog-maturity.ts"
import {
  fetchCatalogCourse,
  fetchCatalogCourses,
  fetchCatalogProgram,
  fetchCatalogPrograms,
  isProgramEnrollable,
  mapCatalogCourseDetail,
  mapCatalogProgramDetail,
  type CatalogProgramSummary,
} from "../src/lib/catalog-api.ts"
import { partitionCatalogPrograms } from "../src/lib/programme-catalogue.ts"
import { hasAuthoredProgrammePath } from "../src/lib/programme-discovery.ts"

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message)
}

const da = courses.find((course) => course.slug === AUTHORED_COURSE_SLUG)
assert(da, "Data Analytics must exist")
const daStats = courseLessonStats(da!)
assert(daStats.moduleCount === 5, "Data Analytics must have 5 modules")
assert(daStats.lessonCount === 15, "Data Analytics must have 15 lessons")
assert(daStats.quizCount === 3, "Data Analytics must expose its quizzes")
assert(daStats.assignmentCount === 4, "Data Analytics must expose its assignments")

const daView = coursePublicView(da!)
assert(daView.maturity === "ready", "Data Analytics must be ready to start")
assert(daView.showLiveCurriculum, "Data Analytics curriculum is live")
assert(/written/i.test(daView.delivery), "Data Analytics delivery is written/practical")
assert(!/live/i.test(daView.delivery), "Data Analytics must not claim live classes")
assert(daView.honesty === null, "Data Analytics must not carry a thin-listing disclaimer")
assert(
  daView.outcomes.every((item) => !/machine learning|\bAI\b|predictive/i.test(item)),
  "Data Analytics outcomes must not claim ML or AI",
)

for (const course of courses) {
  assert(course.rating === 0 && course.reviews === 0, `${course.slug} must not carry fake ratings/reviews`)
  assert(!/live classes|live \+/i.test(course.mode), `${course.slug} public mode must not claim live classes`)
  const view = coursePublicView(course)
  assert(view.listedPrice > 0, `${course.slug} keeps a listed price`)
  if (isAuthoredCourse(course.slug)) {
    assert(view.maturity === "ready", `${course.slug} is an authored course and must be ready`)
  } else {
    assert(view.maturity === "listing", `${course.slug} must be a catalogue listing`)
    assert(view.honesty?.includes("thinner than Data Analytics"), `${course.slug} must be labelled thinner`)
    assert(!view.showLiveCurriculum, `${course.slug} must not present stub lessons as a finished course`)
  }
}

assert(
  courses.filter((course) => coursePublicView(course).maturity === "ready").length >= 2 &&
    courses.filter((course) => isAuthoredCourse(course.slug)).every((course) => coursePublicView(course).maturity === "ready"),
  "All flagship authored courses are ready to start",
)

for (const course of courses) {
  if (isAuthoredCourse(course.slug)) continue
  const view = coursePublicView(course)
  assert(/catalogue listing/i.test(view.summary), `${course.slug} public summary must read as a listing`)
  assert(!/live case|live class|real client/i.test(view.summary), `${course.slug} public summary must not claim live delivery`)
  assert(view.forWhom.length === 0, `${course.slug} must not present brochure audience copy as a live course`)
}

assert(
  programs.every((program) => programmePublicView(program).maturity !== "ready"),
  "No programme is a fully authored pathway",
)

const pageFiles = [
  "src/pages/CoursesPage.tsx",
  "src/pages/CourseDetailPage.tsx",
  "src/pages/ProgramsPage.tsx",
  "src/pages/ProgramPage.tsx",
]
for (const file of pageFiles) {
  const source = readFileSync(new URL(`../${file}`, import.meta.url), "utf8")
  assert(!/\brating\b|\breviews\b|50%\s*OFF|originalPrice|upcomingBatch|Live Classes|Live \+/i.test(source), `${file} must not expose unsupported social proof or live-class marketing`)
  assert(!/faculty:|Next Batch|seats remaining|Get hired|Industry certificate/i.test(source), `${file} must not sell faculty, batches, or certificates`)
}

const courseDetail = readFileSync(new URL("../src/pages/CourseDetailPage.tsx", import.meta.url), "utf8")
const programDetail = readFileSync(new URL("../src/pages/ProgramPage.tsx", import.meta.url), "utf8")
const programmeTruthSource = readFileSync(new URL("../src/components/programme/programme-truth.ts", import.meta.url), "utf8")
const lmsRoutes = readFileSync(new URL("../server/src/routes/lms.ts", import.meta.url), "utf8")
const detailView = readFileSync(new URL("../src/components/programme/PublicLearningDetail.tsx", import.meta.url), "utf8")
const cardRows = readFileSync(new URL("../src/components/programme/catalogue-presentation.ts", import.meta.url), "utf8")
const cardView = readFileSync(new URL("../src/components/programme/CatalogueCourseCard.tsx", import.meta.url), "utf8")
const programsIndex = readFileSync(new URL("../src/pages/ProgramsPage.tsx", import.meta.url), "utf8")
const catalogHook = readFileSync(new URL("../src/hooks/useCatalog.ts", import.meta.url), "utf8")
for (const source of [courseDetail, programDetail]) {
  assert(/catalog\.loading/.test(source) && /catalog\.error/.test(source), "Detail routes distinguish loading and request failure")
  assert(/not in the catalogue/.test(source), "Unknown records have a separate not-found state")
  assert(/PublicLearningDetail/.test(source), "Drawer and full-page routes share a factual detail renderer")
  assert(!/lessonCount\s*>\s*0|moduleCount\s*>\s*0/.test(source), "Counts do not grant learner access")
  assert(!/courses\.find|programs\.find/.test(source), "Static records do not decide public existence")
}
assert(/useCatalogCourse/.test(courseDetail), "Course identity comes from the catalogue API")
assert(/course\.enrollable \?\? isAuthoredCourse\(course\.slug\)/.test(courseDetail), "An explicit API eligibility decision wins over the legacy fallback")
assert(/confirmed &&/.test(courseDetail), "Offline course records cannot enrol")
assert(/kind: "course"/.test(courseDetail) && /slug: course.slug/.test(courseDetail), "Course enrolment keeps its kind and slug")
assert(/useCatalogProgram/.test(programDetail), "Programme identity comes from the catalogue API")
assert(/confirmed && truth\.authored && truth\.enrollable && !truth\.comingLater/.test(programDetail), "Programme enrolment keeps the authored, API and availability gates")
assert(/kind: "program"/.test(programDetail) && /linkedCourseSlugs: program.linkedCourseSlugs/.test(programDetail), "Programme enrolment keeps the linked-course relationship")
assert(/linkedCurriculum\.length \? linkedCurriculum/.test(programDetail), "Published linked teaching takes priority over a programme outline")
assert(/usePublicOffer/.test(detailView) && /offer\.status === "open"/.test(detailView), "Current server offers determine displayed fees and actionable enrolment")
assert(!/1499|11999|rating|reviews|20-Minute|No amount was deducted/.test(detailView + courseDetail + programDetail), "Detail pages do not invent prices, proof or payment assurances")
assert(/record\.curriculum/.test(detailView) && /nodeType/.test(detailView), "Curriculum and projects come from published metadata")
assert(/const hasTaughtPath = linked\.some\(\(item\) => item\.authored\)/.test(programmeTruthSource), "Taught-path enrolment stays on authored linked courses")
assert(/hasAuthoredProgrammePath\(program\.slug\)/.test(programmeTruthSource), "Programme readiness uses the authored taught-path rule")
assert(/isAuthoredCourse/.test(programmeTruthSource), "Authored linked-course logic remains")
assert(
  /isProgramEnrollable\(program\) && hasTaughtPath/.test(programmeTruthSource),
  "A programme is not enrolable from API presence or moduleCount alone",
)
assert(/authored && enrollable \? "live"/.test(programmeTruthSource), "Live needs an authored programme path as well as open enrolment")
assert(
  /program\.enrollmentStatus !== "OPEN"/.test(lmsRoutes) && /hasAuthoredCourse/.test(lmsRoutes),
  "The server still requires OPEN status and at least one authored linked course",
)
assert(
  /isAuthoredProgramme\(program\.slug\)/.test(lmsRoutes) &&
    /program\.programCourses\.every\(\(link\) => courseIsEnrolable\(link\.course\)\)/.test(lmsRoutes),
  "A new programme enrolment requires an approved authored programme and every linked course to be enrolable",
)
const builderOffer = {
  slug: "builder-course", authoredInApp: true, publicationStatus: CoursePublicationStatus.PUBLISHED,
  desc: "Prepare a report and explain the recommendation.",
}
assert(courseIsEnrolable(builderOffer), "A published builder course with public copy can enrol")
assert(!courseIsEnrolable({ ...builderOffer, desc: "No" }), "Previously published placeholders cannot enrol")
assert(!courseIsEnrolable({ ...builderOffer, publicationStatus: CoursePublicationStatus.DRAFT }), "Drafts cannot enrol")
assert(!courseIsEnrolable({ ...builderOffer, authoredInApp: false }), "Unknown courses cannot enrol")
assert(
  lmsRoutes.indexOf("if (existing)") !== -1 &&
    lmsRoutes.indexOf("if (existing)") < lmsRoutes.indexOf("isAuthoredProgramme(program.slug)"),
  "Existing programme enrolments reopen before the public authored-programme gate",
)
const clientProgrammes = readFileSync(new URL("../src/lib/authored-courses.ts", import.meta.url), "utf8")
const serverProgrammes = readFileSync(new URL("../server/src/lib/authored-courses.ts", import.meta.url), "utf8")
assert(clientProgrammes.includes("export const AUTHORED_PROGRAM_SLUGS ="), "Client authored programmes list the public enrolment slugs")
assert(serverProgrammes.includes("export const AUTHORED_PROGRAM_SLUGS ="), "Server authored programmes list the same public enrolment slugs")
assert(/isAuthoredProgramme\(slug\)/.test(readFileSync(new URL("../src/lib/programme-discovery.ts", import.meta.url), "utf8")), "Client authored-path check uses the shared programme list")
assert(/catalogueCardRows/.test(programsIndex) && /programmeTruth\(program\)/.test(cardRows), "Catalogue and programme detail share the readiness rule")
assert(/isPublicProgrammeIndexRow/.test(cardRows), "The catalogue retains the public programme type filter")
assert(!/CARD_FACE|publishedProgrammes|programmeDiscoveryFor/.test(programsIndex + cardRows), "Editor metadata is not overridden by card marketing maps")
assert(/catalog\.offline/.test(programsIndex) && /!confirmed/.test(cardView), "Unconfirmed records never claim that enrolment is open")
assert(/const offline = !state\.loading && Boolean\(state\.error\)/.test(catalogHook), "Fallback records are marked offline after request failure")
assert(/useCatalogResource\("programs:list", fetchCatalogPrograms, programmePublications\)/.test(catalogHook) && !/publishedProgrammeSummaries|publishedProgrammeDetail/.test(catalogHook), "Programme visibility is confirmed by the API without resurrecting hidden seed records")
assert(/useCatalogResource\("courses:list", fetchCatalogCourses, coursePublications\)/.test(catalogHook) && !/publishedCourseSummaries|publishedCourseDetail|sessionStorage/.test(catalogHook), "Courses also require current published API data; withdrawn seed or session rows never reappear")
assert(!/mergeCourseSummaries/.test(catalogHook), "Successful course results do not resurrect removed static records")
assert(/No courses are published yet/.test(programsIndex) && /No courses match these filters/.test(programsIndex), "Empty catalogue and filter miss remain distinct")

const expectedLinks: Record<string, string[]> = {}
for (const link of PROGRAM_COURSE_LINKS) {
  expectedLinks[link.programSlug] ??= []
  expectedLinks[link.programSlug].push(link.courseSlug)
}

for (const program of programs) {
  const view = programmePublicView(program)
  assert(!/live classes|live \+/i.test(program.format), `${program.slug} format must not claim live classes`)
  const links = linkedCourseSlugsForProgram(program.slug)
  if (program.enrollmentStatus === "open") {
    assert(links.length > 0, `Open programme ${program.slug} must declare LMS course links`)
    assert(view.enrollOpen, `${program.slug} remains enrolable into its linked course`)
    assert(view.maturity === "listing", `Open programme ${program.slug} is not a fully authored pathway`)
    for (const slug of links) {
      assert(courses.some((course) => course.slug === slug), `${program.slug} linked course missing: ${slug}`)
    }
  } else {
    assert(view.maturity === "coming_later", `${program.slug} must be coming later when not open`)
    assert(!view.enrollOpen, `${program.slug} must not look enrolable`)
  }
  assert(!/guaranteed job|placement|get hired/i.test(view.honesty), `${program.slug} honesty must not sell placement`)
  assert(view.taughtOutcomes.every((item) => !/deep learning|neural network|huggingface/i.test(item)), `${program.slug} taught outcomes must not advertise untaught ML`)
}

const analyticsPro = programmePublicView(programs.find((row) => row.slug === "data-analytics-pro")!)
assert(analyticsPro.linked.some((item) => item.slug === "data-analytics" && item.authored), "Data Analytics pathway must link the authored course")
assert(/data analytics course/i.test(analyticsPro.honesty), "Data Analytics programme must say the live LMS is the course")
assert(
  analyticsPro.ctaLabel === "Start this programme",
  "Data Analytics programme CTA must start the programme",
)
assert(
  /enrolment opens the linked course in Skylent OS|opens .+ in Skylent OS/i.test(
    `${analyticsPro.honesty} ${programmeAfterEnrolCopy(analyticsPro)}`,
  ),
  "Data Analytics programme must still explain linked-course enrolment",
)

const daCards = courseModuleCards(da!, true)
assert(daCards.length === 5, "Data Analytics public structure is 5 modules")
assert(daCards.every((card) => card.workLine.length > 0), "Each Data Analytics module must say what the student works on")
assert(!daCards.some((card) => /outline titles only/i.test(card.workLine)), "Authored modules must not use the listing disclaimer")

const daPractice = coursePracticeGroups(da!)
assert(daPractice.learning.length === 8, "Data Analytics has 8 written lessons")
assert(daPractice.practice.length === 3, "Data Analytics has 3 practice checks")
assert(daPractice.assignments.length === 3, "Data Analytics has 3 assignments besides the capstone")
assert(daPractice.capstone.length === 1, "Data Analytics has one capstone")
assert(coursePrimaryCta(daView) === "Start this course", "Data Analytics CTA must start the course")
assert(daView.primaryCta === "Start this course", "Public view CTA matches authored access")
assert(
  isAuthoredCourse("data-analytics") && isAuthoredCourse("product-management"),
  "Authored overlay still recognises the ready courses",
)
assert(
  !isAuthoredCourse("power-bi"),
  "lessonCount/moduleCount on a listing must not mark it authored",
)

const dsai = programmePublicView(programs.find((row) => row.slug === "data-science-ai")!)
assert(dsai.linked.some((item) => item.slug === "data-analytics"), "Data Science & AI still enrols into Data Analytics")
assert(dsai.linked.some((item) => item.slug === "python-programming"), "Data Science & AI still lists the Python course")
assert(
  dsai.taughtOutcomes.every((item) => !/supervised learning|deep learning/i.test(item)),
  "Data Science & AI must not present brochure ML as what you learn now",
)

const pm = courses.find((course) => course.slug === "product-management")
assert(pm, "Product Management must exist")
const pmView = coursePublicView(pm!)
assert(pmView.maturity === "ready", "Product Management must be ready to start")
assert(pmView.showLiveCurriculum, "Product Management curriculum is live")
assert(courseLessonStats(pm!).lessonCount === 15, "Product Management must have 15 lessons")
assert(courseLessonStats(pm!).moduleCount === 5, "Product Management must have 5 modules")
const thinPm = catalogCourseListView({
  slug: "product-management",
  title: "Product Management",
  category: "Business",
  level: "Intermediate",
  duration: "8 weeks",
  mode: "Live Classes",
  price: 6999,
  originalPrice: 14999,
  moduleCount: 1,
  lessonCount: 3,
  projectCount: 0,
})
assert(thinPm.lessonLabel === "15 lessons", "A thin Product Management catalogue row must not replace the authored lesson count")
assert(/5 modules/.test(thinPm.countLabel), "A thin Product Management catalogue row must not say one module")
assert(!/Live Classes/.test(thinPm.countLabel), "A thin Product Management catalogue row must not claim live classes")
assert(pmView.outcomes.every((item) => !/sql|power bi|machine learning|\bAI\b/i.test(item)), "Product Management outcomes must not claim untaught data/AI tools")
const pmPractice = coursePracticeGroups(pm!)
assert(pmPractice.learning.length === 9, "Product Management has 9 written lessons")
assert(pmPractice.practice.length === 3, "Product Management has 3 practice checks")
assert(pmPractice.assignments.length === 2, "Product Management has 2 assignments besides the capstone")
assert(pmPractice.capstone.length === 1, "Product Management has one capstone")

const mappedDetail = mapCatalogCourseDetail({
  slug: "data-analytics",
  title: "Data Analytics",
  category: "Data",
  level: "Beginner",
  duration: "10 weeks",
  mode: "Self-paced",
  price: 4999,
  originalPrice: 9999,
  desc: "Learn spreadsheet analysis, SQL, data cleaning, dashboards, and business interpretation on a synthetic Northwind dataset.",
  longDesc: "A written, practice-first Data Analytics course.",
  outcomes: ["Build and analyse structured datasets in spreadsheets"],
  forWhom: ["People who need to analyse tables at work"],
  moduleCount: 1,
  lessonCount: 1,
  projectCount: 0,
  curriculum: [
    {
      sourceId: "mod-1",
      order: 0,
      title: "Spreadsheets",
      nodes: [
        {
          sourceId: "node-1",
          order: 0,
          title: "Read a table",
          nodeType: "NOTES",
          duration: "12 min",
        },
      ],
    },
  ],
})
assert(mappedDetail.slug === "data-analytics", "Course-detail mapper keeps slug")
assert(mappedDetail.desc.length > 0, "Course-detail mapper keeps desc")
assert(mappedDetail.outcomes.length === 1, "Course-detail mapper keeps outcomes")
assert(mappedDetail.curriculum[0]?.title === "Spreadsheets", "Course-detail mapper keeps module titles")
assert(mappedDetail.curriculum[0]?.nodes[0]?.title === "Read a table", "Course-detail mapper keeps node titles")
assert(mappedDetail.curriculum[0]?.nodes[0]?.nodeType === "NOTES", "Course-detail mapper keeps nodeType")
assert(mappedDetail.curriculum[0]?.nodes[0]?.duration === "12 min", "Course-detail mapper keeps node duration")

const mappedProgram = mapCatalogProgramDetail({
  slug: "product-management",
  name: "Product Management",
  enrollmentStatus: "OPEN",
  duration: "6 months",
  format: "Self-paced",
  level: "Beginner",
  desc: "A professional programme listing.",
  programType: "PROFESSIONAL",
  moduleCount: 40,
  projectCount: 8,
  linkedCourseSlugs: ["product-management"],
  pricing: [{ name: "Standard", price: 4999, originalPrice: 9999, features: [], highlight: false }],
  curriculum: [{ title: "Brochure module that must not become the taught path" }],
})
assert(mappedProgram.slug === "product-management", "Programme-detail mapper keeps slug")
assert(mappedProgram.name === "Product Management", "Programme-detail mapper keeps name")
assert(mappedProgram.enrollmentStatus === "open", "Programme-detail mapper keeps enrollmentStatus")
assert(mappedProgram.linkedCourseSlugs[0] === "product-management", "Programme-detail mapper keeps linkedCourseSlugs")
assert(mappedProgram.duration === "6 months", "Programme-detail mapper keeps duration")
assert(mappedProgram.format === "Self-paced", "Programme-detail mapper keeps format")
assert(mappedProgram.moduleCount === 40, "Programme-detail mapper preserves moduleCount without treating it as readiness")
assert(mappedProgram.curriculum?.[0].title === "Brochure module that must not become the taught path", "Programme outline may be published as metadata without granting access")
assert(
  !mappedProgram.linkedCourseSlugs.every((slug) => slug === "product-management") || isAuthoredCourse("product-management"),
  "product-management course authorship stays on the authored registry, not programme moduleCount",
)

const listingProgram = mapCatalogProgramDetail({
  slug: "full-stack",
  name: "Full Stack Software Development",
  enrollmentStatus: "OPEN",
  duration: "6 months",
  format: "Self-paced",
  level: "Beginner",
  desc: "A catalogue listing.",
  programType: "PROFESSIONAL",
  moduleCount: 99,
  projectCount: 4,
  linkedCourseSlugs: ["power-bi"],
  pricing: [],
})
assert(listingProgram.moduleCount === 99, "API moduleCount can be high on a listing")
assert(
  !listingProgram.linkedCourseSlugs.some((slug) => isAuthoredCourse(slug)),
  "A non-authored programme stays non-authored even with moduleCount and linkedCourseSlugs",
)

assert(hasAuthoredProgrammePath("product-management"), "product-management remains an authored programme")
assert(hasAuthoredProgrammePath("data-analytics-pro"), "data-analytics-pro remains an authored programme")
assert(!hasAuthoredProgrammePath("full-stack"), "full-stack remains a catalogue listing")
assert(
  !hasAuthoredProgrammePath("data-science-ai"),
  "data-science-ai has no authored taught programme path",
)

function catalogRow(partial: Partial<CatalogProgramSummary> & Pick<CatalogProgramSummary, "slug" | "name">): CatalogProgramSummary {
  return {
    enrollmentStatus: "open",
    duration: "6 months",
    format: "Self-paced",
    level: "Beginner",
    desc: partial.desc ?? `${partial.name} catalogue row`,
    programType: "PROFESSIONAL",
    moduleCount: 40,
    projectCount: 8,
    linkedCourseSlugs: [],
    pricing: [{ name: "Standard", price: 4999, originalPrice: 9999, features: [], highlight: false }],
    ...partial,
  }
}

const partitioned = partitionCatalogPrograms([
  catalogRow({
    slug: "product-management",
    name: "Product Management",
    linkedCourseSlugs: ["product-management"],
  }),
  catalogRow({
    slug: "data-analytics-pro",
    name: "Data Analytics with Gen AI",
    linkedCourseSlugs: ["data-analytics"],
  }),
  catalogRow({
    slug: "full-stack",
    name: "Full Stack Development",
    moduleCount: 99,
    projectCount: 5,
    linkedCourseSlugs: ["power-bi"],
  }),
  catalogRow({
    slug: "data-science-ai",
    name: "Data Science & AI",
    moduleCount: 18,
    projectCount: 6,
    linkedCourseSlugs: ["data-analytics", "python-programming"],
  }),
  catalogRow({
    slug: "jee-advanced-prep",
    name: "JEE Advanced Preparation",
    programType: "EXAM_PREP",
    enrollmentStatus: "coming_soon",
  }),
])

assert(
  partitioned.live.some((row) => row.slug === "product-management"),
  "product-management stays in the authored index",
)
assert(
  partitioned.live.some((row) => row.slug === "data-analytics-pro"),
  "data-analytics-pro stays in the authored index",
)
assert(
  partitioned.later.some((row) => row.slug === "full-stack"),
  "full-stack stays a later catalogue listing",
)
assert(
  partitioned.later.some((row) => row.slug === "data-science-ai"),
  "data-science-ai stays later even when OPEN and linked to an authored course",
)
assert(
  !partitioned.live.some((row) => row.slug === "data-science-ai"),
  "OPEN + linkedCourseSlugs must not promote data-science-ai to ready",
)
assert(
  !partitioned.live.some((row) => row.slug === "full-stack"),
  "moduleCount must not promote full-stack to ready",
)
assert(
  !partitioned.later.some((row) => row.slug === "jee-advanced-prep") &&
    !partitioned.live.some((row) => row.slug === "jee-advanced-prep"),
  "Exam-prep API rows stay off the professional programmes index",
)

const dsaiApi = catalogRow({
  slug: "data-science-ai",
  name: "Data Science & AI",
  linkedCourseSlugs: ["data-analytics"],
})
assert(isProgramEnrollable(dsaiApi), "data-science-ai can be OPEN with a linked course in the API")
assert(
  !(isProgramEnrollable(dsaiApi) && hasAuthoredProgrammePath(dsaiApi.slug)),
  "data-science-ai is not enrolable without an authored taught programme path",
)
assert(
  isProgramEnrollable(catalogRow({
    slug: "product-management",
    name: "Product Management",
    linkedCourseSlugs: ["product-management"],
  })) && hasAuthoredProgrammePath("product-management"),
  "product-management stays enrolable because it has an authored taught path",
)

const originalFetch = globalThis.fetch
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = String(input)
  if (url === "/api/v1/catalog/courses") {
    return new Response(
      JSON.stringify({
        data: [
          {
            slug: "data-analytics",
            title: "Data Analytics",
            category: "Data",
            level: "Beginner",
            duration: "10 weeks",
            mode: "Self-paced",
            price: 4999,
            originalPrice: 9999,
            moduleCount: 5,
            lessonCount: 15,
            projectCount: 4,
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  }
  if (url === "/api/v1/catalog/courses/data-analytics" || url === "/api/v1/catalog/courses/product-management") {
    const slug = url.endsWith("product-management") ? "product-management" : "data-analytics"
    const title = slug === "product-management" ? "Product Management" : "Data Analytics"
    return new Response(
      JSON.stringify({
        data: {
          slug,
          title,
          category: slug === "product-management" ? "Product" : "Data",
          level: "Beginner",
          duration: "10 weeks",
          mode: "Self-paced",
          price: 4999,
          originalPrice: 9999,
          desc: title,
          longDesc: title,
          outcomes: [],
          forWhom: [],
          moduleCount: 5,
          lessonCount: 15,
          projectCount: 4,
          curriculum: [
            {
              sourceId: "mod-1",
              order: 0,
              title: "Module one",
              nodes: [{ sourceId: "node-1", order: 0, title: "First node", nodeType: "NOTES", duration: null }],
            },
          ],
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  }
  if (url === "/api/v1/catalog/courses/missing-course") {
    return new Response(JSON.stringify({ error: "Course not found" }), { status: 404 })
  }
  if (url === "/api/v1/catalog/courses/broken-course") {
    return new Response(JSON.stringify({ error: "Catalog unavailable" }), { status: 500 })
  }
  if (url === "/api/v1/catalog/courses/network-down") {
    throw new TypeError("Failed to fetch")
  }
  if (url === "/api/v1/catalog/programs") {
    return new Response(
      JSON.stringify({
        data: [
          {
            slug: "data-analytics-pro",
            name: "Data Analytics",
            enrollmentStatus: "OPEN",
            moduleCount: 5,
            projectCount: 4,
            linkedCourseSlugs: ["data-analytics"],
            pricing: [],
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  }
  if (
    url === "/api/v1/catalog/programs/product-management" ||
    url === "/api/v1/catalog/programs/data-analytics-pro" ||
    url === "/api/v1/catalog/programs/full-stack"
  ) {
    const slug = url.split("/").at(-1) ?? ""
    const name =
      slug === "product-management"
        ? "Product Management"
        : slug === "data-analytics-pro"
          ? "Data Analytics"
          : "Full Stack Software Development"
    const linkedCourseSlugs =
      slug === "full-stack" ? ["full-stack-web"] : slug === "data-analytics-pro" ? ["data-analytics"] : ["product-management"]
    return new Response(
      JSON.stringify({
        data: {
          slug,
          name,
          enrollmentStatus: "OPEN",
          duration: "6 months",
          format: "Self-paced",
          level: "Beginner",
          desc: name,
          programType: "PROFESSIONAL",
          moduleCount: slug === "full-stack" ? 99 : 5,
          projectCount: 1,
          linkedCourseSlugs,
          pricing: [{ name: "Standard", price: 4999, originalPrice: 9999, features: [], highlight: false }],
          curriculum: [{ title: "Brochure module" }],
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  }
  if (url === "/api/v1/catalog/programs/missing-program") {
    return new Response(JSON.stringify({ error: "Program not found" }), { status: 404 })
  }
  if (url === "/api/v1/catalog/programs/broken-program") {
    return new Response(JSON.stringify({ error: "Catalog unavailable" }), { status: 500 })
  }
  if (url === "/api/v1/catalog/programs/network-down") {
    throw new TypeError("Failed to fetch")
  }
  return new Response(JSON.stringify({ error: "unexpected mock url" }), { status: 500 })
}) as typeof fetch

try {
  const summary = await fetchCatalogCourses()
  assert(summary.length === 1 && summary[0]?.slug === "data-analytics", "fetchCatalogCourses summary behaviour stays intact")
  assert(!("curriculum" in summary[0]!), "Course index mapper must not require the detail payload")

  const existing = await fetchCatalogCourse("data-analytics")
  assert(existing?.slug === "data-analytics", "Existing API course slug loads")
  assert(existing?.curriculum.length === 1, "Existing API course keeps curriculum outline")

  const productCourse = await fetchCatalogCourse("product-management")
  assert(productCourse?.slug === "product-management", "product-management remains a COURSE in the courses catalog")

  const missing = await fetchCatalogCourse("missing-course")
  assert(missing === null, "Unknown API slug is a successful not-found")

  let failed = false
  try {
    await fetchCatalogCourse("broken-course")
  } catch {
    failed = true
  }
  assert(failed, "API failure must throw instead of returning a false 404")

  let networkFailed = false
  try {
    await fetchCatalogCourse("network-down")
  } catch {
    networkFailed = true
  }
  assert(networkFailed, "Network failure must throw instead of returning a false 404")

  const programIndex = await fetchCatalogPrograms()
  assert(programIndex.length === 1 && programIndex[0]?.slug === "data-analytics-pro", "fetchCatalogPrograms summary behaviour stays intact")
  assert(programIndex[0]?.duration === "", "Programme index mapper does not require a detail-only duration field")
  assert(programIndex[0]?.programType === "", "Programme index mapper does not require programType on a thin payload")
  assert(!("curriculum" in programIndex[0]!), "Programme index mapper must not keep brochure curriculum")

  const existingProgram = await fetchCatalogProgram("data-analytics-pro")
  assert(existingProgram?.slug === "data-analytics-pro", "Existing API programme slug loads")
  assert(existingProgram?.linkedCourseSlugs.includes("data-analytics"), "Data Analytics programme keeps the authored course link")
  assert(Array.isArray(existingProgram?.curriculum), "Fetched programme details preserve safe outline metadata separately from eligibility")

  const productProgram = await fetchCatalogProgram("product-management")
  assert(productProgram?.slug === "product-management", "product-management remains a PROGRAMME in the programs catalog")
  assert(productProgram?.name === "Product Management", "product-management programme keeps its programme name")
  assert(productProgram?.linkedCourseSlugs.includes("product-management"), "product-management programme still links the course slug")

  const listing = await fetchCatalogProgram("full-stack")
  assert(listing?.moduleCount === 99, "Non-authored programme can have API moduleCount")
  assert(!hasAuthoredProgrammePath("full-stack"), "Non-authored programme path stays false for listing")

  const missingProgram = await fetchCatalogProgram("missing-program")
  assert(missingProgram === null, "Unknown API programme slug is a successful not-found")

  let programFailed = false
  try {
    await fetchCatalogProgram("broken-program")
  } catch {
    programFailed = true
  }
  assert(programFailed, "Programme API failure must throw instead of returning a false 404")

  let programNetworkFailed = false
  try {
    await fetchCatalogProgram("network-down")
  } catch {
    programNetworkFailed = true
  }
  assert(programNetworkFailed, "Programme network failure must throw instead of returning a false 404")
} finally {
  globalThis.fetch = originalFetch
}

console.log("catalog-truth ok")
console.log({
  ready: courses.filter((course) => coursePublicView(course).maturity === "ready").map((course) => course.slug),
  openPrograms: programs.filter((program) => program.enrollmentStatus === "open").map((program) => program.slug),
  links: expectedLinks,
})
