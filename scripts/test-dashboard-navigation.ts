import { deepStrictEqual, strictEqual } from "node:assert"
import { readFileSync } from "node:fs"
import { chooseLearnerResume, learnerCourseComplete } from "../src/lib/my-courses.ts"
import { accountDraftKey } from "../src/lib/draft-storage.ts"
import { LEARNER_NAV, LEARNER_MOBILE_NAV, learnerNavId } from "../src/components/learner/learner-nav.tsx"

const dashboard = readFileSync(
  new URL("../src/pages/DashboardStudentPage.tsx", import.meta.url),
  "utf8",
)
const careerShell = readFileSync(
  new URL("../src/components/career/CareerOSShell.tsx", import.meta.url),
  "utf8",
)

// SkyLab keeps the existing projects ID/deep link; SkyAI adds its own destination.
const expected = [
  { id: "dashboard", label: "Dashboard", href: "/dashboard/student" },
  { id: "my-courses", label: "My Courses", href: "/dashboard/student#sh-my-learning" },
  { id: "projects", label: "SkyLab", href: "/dashboard/student#student-projects" },
  { id: "explore-programmes", label: "Explore Programmes", href: "/dashboard/student#explore-programmes" },
  { id: "skyai", label: "SkyAI", href: "/dashboard/student#skyai" },
  { id: "career-os", label: "Career Prep", href: "/career-os" },
  { id: "certificates", label: "Certificates", href: "/dashboard/student#student-evidence" },
  { id: "wallet", label: "Rewards Wallet", href: "/dashboard/student#elixir-wallet" },
  { id: "settings", label: "Settings", href: "/dashboard/student#profile-settings" },
]

deepStrictEqual(
  LEARNER_NAV.map(({ id, label, href }) => ({ id, label, href })),
  expected,
  "Learner navigation must preserve the ecosystem labels and destinations",
)

deepStrictEqual(
  LEARNER_MOBILE_NAV.map(({ id }) => id),
  ["dashboard", "my-courses", "projects", "skyai", "career-os"],
  "Mobile quick navigation must retain the five learner shortcuts",
)

strictEqual(LEARNER_MOBILE_NAV.find(item => item.href === "/career-os")?.short, "Career Prep")

for (const { id, href } of expected) {
  const { pathname, hash } = new URL(href, "https://skylent.example")
  strictEqual(learnerNavId(pathname, hash), id, `${href} should select ${id}`)
}

strictEqual(learnerNavId("/career-os/projects", "#skyai"), "career-os", "Career Prep subroutes must retain their active navigation")
strictEqual(learnerNavId("/dashboard/student", "#unknown"), "dashboard", "Unknown dashboard hashes must fall back to Dashboard")

if (
  !dashboard.includes("LEARNER_NAV") ||
  !careerShell.includes("LEARNER_NAV")
) {
  throw new Error("Dashboard and Career Prep must share LEARNER_NAV")
}

if (
  careerShell.includes('workspace="career"') ||
  careerShell.includes("workspace='career'")
) {
  throw new Error("Career Prep must stay inside the learner shell")
}

if (!dashboard.includes('to="/programmes"')) {
  throw new Error("Empty-state call to action should point to /programmes")
}

// Public skills use the CMS. Legacy LMS listings remain reachable.
const appSource = readFileSync(new URL("../src/App.tsx", import.meta.url),"utf8")
strictEqual(appSource.includes('path="/programmes" element={!legacyCatalogue&&new URLSearchParams(search).has("track")?<PublicCatalogue/>:<ProgramsPage />}'),true, "Explicit public specialization links use the CMS; the unfiltered and legacy LMS catalogue still uses ProgramsPage")
strictEqual(appSource.includes('path="/courses" element={legacyCatalogue ? <ProgramsPage /> : <PublicCatalogue />}'),true)
// Verify course detail routes still work
if (!appSource.includes('path="/courses/:slug"')) {
  throw new Error("/courses/:slug detail route must remain intact")
}

// Never let a stale device preference or a completed course displace actionable learning.
const resumeRows = [
  { slug: "blocked", status: "cancelled", progressPct: 60, completedCount: 6, totalLessons: 10 },
  { slug: "finished", status: "completed", progressPct: 100, completedCount: 10, totalLessons: 10 },
  { slug: "active", status: "active", progressPct: 40, completedCount: 4, totalLessons: 10 },
  { slug: "rounded", status: "active", progressPct: 100, completedCount: 199, totalLessons: 200 },
  { slug: "unknown", status: "active", progressPct: null, completedCount: null, totalLessons: null },
]
strictEqual(chooseLearnerResume(resumeRows, "active", "blocked")?.slug, "active")
strictEqual(chooseLearnerResume(resumeRows, "finished", "active")?.slug, "active")
strictEqual(chooseLearnerResume(resumeRows, "active", "finished")?.slug, "active")
strictEqual(chooseLearnerResume(resumeRows, "active", "rounded")?.slug, "rounded")
strictEqual(learnerCourseComplete(resumeRows[3]), false, "Rounded percentage must not imply completion")
strictEqual(learnerCourseComplete(resumeRows[4]), false, "Unknown progress must not imply completion")
strictEqual(chooseLearnerResume([resumeRows[0]], null, "blocked"), undefined)
strictEqual(chooseLearnerResume([resumeRows[1]], "finished")?.slug, "finished")
strictEqual(chooseLearnerResume([]), undefined)
strictEqual(dashboard.includes("student-welcome-active"), false, "One real next-action card replaces duplicate promotional resume")
strictEqual(dashboard.includes("chooseLearnerResume(allMyCourses"), true)
strictEqual(dashboard.includes("get('tab') === 'explore'"), true, "Checkout's explore query must reach the catalogue")
const player = readFileSync(new URL("../src/pages/LearnPage.tsx", import.meta.url), "utf8")
strictEqual(player.includes("accountDraftKey(user?.id, `lesson-note:"), true)
strictEqual(player.includes("skylent:lesson-note:"), false, "Unowned notes must not be restored")
strictEqual(player.includes("Device storage unavailable"), true)
strictEqual(accountDraftKey(undefined, "lesson-note:course:lesson"), "")
strictEqual(accountDraftKey("learner-a", "lesson-note:course:lesson") === accountDraftKey("learner-b", "lesson-note:course:lesson"), false)
console.log("dashboard-navigation and learner resume/notes ownership ok")
