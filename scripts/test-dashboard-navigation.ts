import { deepStrictEqual, strictEqual } from "node:assert"
import { readFileSync } from "node:fs"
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
  { id: "career-os", label: "Career OS", href: "/career-os" },
  { id: "certificates", label: "Certificates", href: "/dashboard/student#student-evidence" },
  { id: "wallet", label: "Elixir Wallet", href: "/dashboard/student#elixir-wallet" },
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

// Both public catalogue entries render the same discovery page.
const appSource = readFileSync(
  new URL("../src/App.tsx", import.meta.url),
  "utf8",
)
for (const route of ["/courses", "/programmes"]) {
  strictEqual(appSource.includes(`path="${route}" element={<ProgramsPage />}`), true, `${route} must open the shared catalogue`)
}
// Verify course detail routes still work
if (!appSource.includes('path="/courses/:slug"')) {
  throw new Error("/courses/:slug detail route must remain intact")
}

console.log("dashboard-navigation ok")
