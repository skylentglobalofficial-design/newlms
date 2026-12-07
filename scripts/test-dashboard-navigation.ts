import { deepStrictEqual, strictEqual } from "node:assert"
import { readFileSync } from "node:fs"
import { LEARNER_NAV, learnerNavId } from "../src/components/learner/learner-nav.tsx"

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
  { id: "career-os", label: "Career OS", href: "/career-os" },
]

deepStrictEqual(
  LEARNER_NAV.map(({ id, label, href }) => ({ id, label, href })),
  expected,
  "Learner navigation must preserve the ecosystem labels and destinations",
)

for (const { id, href } of expected) {
  const { pathname, hash } = new URL(href, "https://skylent.example")
  strictEqual(learnerNavId(pathname, hash), id, `${href} should select ${id}`)
}

strictEqual(learnerNavId("/career-os/projects", "#skyai"), "career-os", "Career OS subroutes must retain their active navigation")
strictEqual(learnerNavId("/dashboard/student", "#unknown"), "dashboard", "Unknown dashboard hashes must fall back to Dashboard")

if (
  !dashboard.includes("LEARNER_NAV") ||
  !careerShell.includes("LEARNER_NAV")
) {
  throw new Error("Dashboard and Career OS must share LEARNER_NAV")
}

if (
  careerShell.includes('workspace="career"') ||
  careerShell.includes("workspace='career'")
) {
  throw new Error("Career OS must stay inside the learner shell")
}

if (!dashboard.includes('to="/programmes"')) {
  throw new Error("Empty-state call to action should point to /programmes")
}

// Verify /courses redirects to /programmes in the router
const appSource = readFileSync(
  new URL("../src/App.tsx", import.meta.url),
  "utf8",
)
if (!appSource.includes('path="/courses"') || !appSource.includes('Navigate to="/programmes"')) {
  throw new Error("/courses must redirect to /programmes via Navigate")
}
// Verify course detail routes still work
if (!appSource.includes('path="/courses/:slug"')) {
  throw new Error("/courses/:slug detail route must remain intact")
}

console.log("dashboard-navigation ok")
