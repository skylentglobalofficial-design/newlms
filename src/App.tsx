import { syncImageDimensions } from "./lib/image-dimensions"
import { canonicalPublicPath, portalForPath, REFUND_ALIASES, REFUND_POLICY } from "../server/src/lib/portal-info"
import { lazy, Suspense, useEffect, useLayoutEffect } from "react"
import { usesEditorialWorkspace } from "./lib/editorial-theme"
import { isNativeAppShell } from "./lib/api-base"
import { isPublicMarketingPath } from "../server/src/lib/public-maintenance"
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useSearchParams,
} from "react-router-dom"
import { TalkToTeam } from "./components/TalkToTeam"
import { globalCSS } from "./components/shared"

import { AuthProvider } from "./context/AuthContext"
import { RoleRouteGuard } from "./components/routing/RoleRouteGuard"
import { DemoStateProvider } from "./demo/DemoStateContext"
import RouteFallback from "./components/RouteFallback"
import { NativeAppShellController } from "./components/skylent/NativeAppShellController"

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    try {
      return await factory()
    } catch (err) {
      if (typeof window !== "undefined") {
        const key = "skylent_chunk_reload_v42"
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, "1")
          if ("caches" in window) {
            try {
              const names = await caches.keys()
              await Promise.all(names.map((n) => caches.delete(n)))
            } catch {}
          }
          window.location.reload()
        }
      }
      throw err
    }
  })
}

/** Longest prefix wins. Authenticated routes stay out of the public sitemap. */
const PAGE_TITLES: Array<[string, string]> = [
  ["/dashboard/student", "Learner home"],
  ["/dashboard/faculty", "Teaching"],
  ["/dashboard/organisation", "Organisation"],
  ["/dashboard/college", "College"],
  ["/dashboard/recruiter", "Recruiter"],
  ["/dashboard/admin", "Admin"],
  ["/dashboard/curriculum", "Course builder"],
  ["/account/password", "Change password"],
  ["/checkout", "Order Details"],
  ["/sprint", "Live Workshops"],
  ["/diagnostic", "Free Skill Assessment"],
  ["/learn", "Lesson"],
  ["/os/labs", "Lab"],
  ["/os/projects", "Project"],
  ["/career-os/profile", "Career profile"],
  ["/career-os/projects", "Projects"],
  ["/career-os/jobs", "Jobs"],
  ["/career-os/applications", "Applications"],
  ["/career-os/interviews", "Interviews"],
  ["/career-os/support", "Support"],
  ["/career-os", "Career Portfolio"],
  ["/education/school", "School"],
  ["/education/postgraduate", "Postgraduate"],
  ["/education/exams", "Exams"],
  ["/education/online", "Degree"],
  ["/education/campus", "Degree"],
  ["/education/degrees", "Degree"],
  ["/education", "Education"],
  ["/courses", "Courses"],
  ["/programmes", "Programmes"],
  ["/programs", "Programmes"],
  ["/skills", "Skills"],
  ["/workshop", "Workshops"],
  ["/workshops", "Workshops"],
  ["/events", "Events"],
  ["/institutions", "Institutions"],
  ["/employers", "For employers"],
  ["/universities", "Universities"],
  ["/labs", "Labs"],
  ["/stories", "Stories"],
  ["/about", "About Skylent"],
  ["/team", "About Skylent"],
  ["/blog", "Journal"],
  ["/contact", "Contact"],
  ["/terms", "Terms"],
  ["/privacy", "Privacy"],
  ["/verify", "Verify a certificate"],
  ["/login", "Sign in"],
  ["/signup", "Create an account"],
  ["/reset-password", "Reset password"],
  ["/path/result", "Path result"],
  ["/path", "Find a path"],
  ["/os", "SkyLab"],
]

function titleForPath(pathname: string): string {
  const portal = portalForPath(pathname)
  if (portal) return portal.title
  if (["/courses", "/programs"].includes(pathname.replace(/\/$/, ""))) return "Courses · Skylent"
  const match = PAGE_TITLES.find(
    ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
  return match ? `${match[1]} · Skylent` : "Skylent"
}

const CANONICAL_ORIGIN = "https://skylent.live"

// Run after the destination's Suspense boundary commits. Hash destinations
// handle their own layout once their asynchronously loaded sections exist.
function RouteScroll() {
  const { pathname, hash } = useLocation()
  useLayoutEffect(() => {
    const skip = document.querySelector<HTMLAnchorElement>(".figma-bypass-link")
    skip?.setAttribute("href", document.getElementById("main-content") ? "#main-content" : "#root")
    if (!hash) window.scrollTo({ top: 0, left: 0, behavior: "instant" })
  }, [pathname, hash])
  return null
}

function DocumentTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = titleForPath(pathname)
    const canonicalPath = canonicalPublicPath(pathname)
    const href = `${CANONICAL_ORIGIN}${canonicalPath}`
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!link) {
      link = document.createElement("link")
      link.rel = "canonical"
      document.head.appendChild(link)
    }
    link.href = href

    // SPA switches don't fetch another HTML document. Keep previews in sync with Express.
    const portal = portalForPath(pathname)
    if (!portal) return
    const image = CANONICAL_ORIGIN + portal.image
    const tags = {
      description: portal.desc,
      "og:title": portal.title, "og:description": portal.desc, "og:url": href,
      "og:image": image, "og:image:alt": portal.alt,
      "twitter:title": portal.title, "twitter:description": portal.desc, "twitter:image": image,
    }
    const restore = [syncImageDimensions(image)]
    for (const [name, content] of Object.entries(tags)) {
      const attr = name.startsWith("og:") ? "property" : "name"
      const tag = document.querySelector<HTMLMetaElement>(`meta[${attr}="${name}"]`)
      if (tag) {
        const previous = tag.content
        tag.content = content
        restore.push(() => { tag.content = previous })
      }
    }
    return () => restore.forEach(reset => reset())
  }, [pathname])
  return null
}

// The old homepage remains available only to its existing Vite regression suite.
const HomePage = lazyWithRetry(() => import.meta.env.DEV && import.meta.env.VITE_SKYLENT_LEGACY_HOME_TEST === "1"
  ? import("./pages/HomePage")
  : import("./pages/EditorialHomePage"))
const HomeDirectionPreview = import.meta.env.DEV ? lazyWithRetry(() => import("./pages/home/HomeDirectionPreview")) : null
const PublicCatalogue = lazyWithRetry(() => import("./pages/founding/PublicCatalogue"))
const FoundingLaunchPage = lazyWithRetry(() => import("./pages/founding/FoundingLaunch"))
const LegalPage = lazyWithRetry(() => import("./pages/LegalPage"))
const PathPage = lazyWithRetry(() => import("./pages/path/PathPage"))
const PathResultPage = lazyWithRetry(() => import("./pages/path/PathResultPage"))
const EducationPage = lazyWithRetry(() => import("./pages/founding/Degrees"))
const SchoolingPage = lazyWithRetry(() => import("./pages/education/SchoolingPage"))
const DegreeDetailPage = lazyWithRetry(
  () => import("./pages/education/DegreeDetailPage"),
)
const ExamsPage = lazyWithRetry(() => import("./pages/education/ExamsPage"))
const OSPage = lazyWithRetry(() => import("./pages/OSPage"))
const InstitutionsPage = lazyWithRetry(() => import("./pages/InstitutionsPage"))
const EmployersPage = lazyWithRetry(() => import("./pages/EmployersPage"))
const UniversitiesPage = lazyWithRetry(() => import("./pages/UniversitiesPage"))
const LabsPage = lazyWithRetry(() => import("./pages/LabsPage"))
const StoriesPage = lazyWithRetry(() => import("./pages/StoriesPage"))
const AboutPage = lazyWithRetry(() => import("./pages/AboutPage"))
const ProgramPage = lazyWithRetry(() => import("./pages/ProgramPage"))
const ProgramsPage = lazyWithRetry(() => import("./pages/ProgramsPage"))
const SkillsPage = lazyWithRetry(() => import("./pages/SkillsPage"))
const CoursesPage = lazyWithRetry(() => import("./pages/CoursesPage"))
const CourseDetailPage = lazyWithRetry(() => import("./pages/CourseDetailPage"))
const WorkshopsPage = lazyWithRetry(() => import("./pages/WorkshopsPage"))
const WorkshopDetailPage = lazyWithRetry(() => import("./pages/WorkshopDetailPage"))
const EventsPage = lazyWithRetry(() => import("./pages/EventsPage"))
const EventDetailPage = lazyWithRetry(() => import("./pages/EventDetailPage"))
const CheckoutPage = lazyWithRetry(() => import("./pages/CheckoutPage"))
const CampusPackPage = lazyWithRetry(() => import("./pages/CampusPackPage"))
const CareerOSLayout = lazyWithRetry(() => import("./pages/career/CareerOSLayout"))
const CareerOSOverviewPage = lazyWithRetry(
  () => import("./pages/career/CareerOSOverviewPage"),
)
const CareerOSProfilePage = lazyWithRetry(
  () => import("./pages/career/CareerOSProfilePage"),
)
const CareerOSProjectsPage = lazyWithRetry(
  () => import("./pages/career/CareerOSProjectsPage"),
)
const CareerOSProjectDetailPage = lazyWithRetry(
  () => import("./pages/career/CareerOSProjectDetailPage"),
)
const CareerOSJobsPage = lazyWithRetry(() => import("./pages/career/CareerOSJobsPage"))
const CareerOSApplicationsPage = lazyWithRetry(
  () => import("./pages/career/CareerOSApplicationsPage"),
)
const CareerOSApplicationDetailPage = lazyWithRetry(
  () => import("./pages/career/CareerOSApplicationDetailPage"),
)
const CareerOSInterviewsPage = lazyWithRetry(
  () => import("./pages/career/CareerOSInterviewsPage"),
)
const CareerOSInterviewDetailPage = lazyWithRetry(
  () => import("./pages/career/CareerOSInterviewDetailPage"),
)
const CareerOSSupportPage = lazyWithRetry(
  () => import("./pages/career/CareerOSSupportPage"),
)
const CareerOSSupportDetailPage = lazyWithRetry(
  () => import("./pages/career/CareerOSSupportDetailPage"),
)
const BlogPage = lazyWithRetry(() => import("./pages/BlogPage"))
const BlogPostPage = lazyWithRetry(() => import("./pages/BlogPostPage"))
const ContactPage = lazyWithRetry(() => import("./pages/ContactPage"))
const VerifyPage = lazyWithRetry(() => import("./pages/VerifyPage"))
const LoginPage = lazyWithRetry(() => import("./pages/LoginPage"))
const ResetPasswordPage = lazyWithRetry(() => import("./pages/ResetPasswordPage"))
const PathComingPage = lazyWithRetry(() => import("./pages/PathComingPage"))
const DashboardStudentPage = lazyWithRetry(() => import("./pages/DashboardStudentPage"))
const DashboardFacultyPage = lazyWithRetry(() => import("./pages/DashboardFacultyPage"))
const DashboardOrgPage = lazyWithRetry(() => import("./pages/DashboardOrgPage"))
const DashboardCollegePage = lazyWithRetry(() => import("./pages/DashboardCollegePage"))
const DashboardRecruiterPage = lazyWithRetry(
  () => import("./pages/DashboardRecruiterPage"),
)
const DashboardAdminPage = lazyWithRetry(() => import("./pages/DashboardAdminPage"))
const CourseBuilderPage = lazyWithRetry(() => import("./pages/CourseBuilderPage"))
const ChangePasswordPage = lazyWithRetry(() => import("./pages/ChangePasswordPage"))
const LearnPage = lazyWithRetry(() => import("./pages/LearnPage"))
const PublicSqlPage = lazyWithRetry(() => import("./pages/PublicSqlPage"))
const NorthwindLabPage = lazyWithRetry(() => import("./pages/NorthwindLabPage"))
const NorthwindProjectPage = lazyWithRetry(() => import("./pages/NorthwindProjectPage"))
const PracticeWorkspacePage = lazyWithRetry(
  () => import("./pages/PracticeWorkspacePage"),
)
const NotFoundPage = lazyWithRetry(() => import("./pages/NotFoundPage"))

function CoursesIndexRedirect() {
  const [params] = useSearchParams()
  const q = params.get("q")
  if (q) return <Navigate to={`/programmes?q=${encodeURIComponent(q)}`} replace />
  return <Navigate to="/programmes" replace />
}

function AppRoutes() {
  const { pathname, search, hash } = useLocation()
  const maintenance = document.querySelector('meta[name="skylent-public-maintenance"][content="1"]') !== null
  const blockedPublicNavigation = maintenance && isPublicMarketingPath(pathname)
  // On SPA navigation from an operational page, request the server-rendered 503 page.
  useEffect(() => {
    if (blockedPublicNavigation) window.location.reload()
  }, [blockedPublicNavigation, pathname])
  useLayoutEffect(() => {
    const root = document.documentElement
    root.toggleAttribute("data-skylent-editorial", usesEditorialWorkspace(pathname))
    const legacy=import.meta.env.DEV&&(import.meta.env.VITE_SKYLENT_LEGACY_HOME_TEST==="1"||import.meta.env.VITE_SKYLENT_TEAL_HOME_TEST==="1")
    const publicBrand=!legacy&&!isNativeAppShell()&&pathname!=="/preview/homepage"&&(isPublicMarketingPath(pathname)||["/labs","/contact","/terms","/privacy","/verify","/checkout","/campus-pack","/login","/signup","/reset-password"].some(path=>pathname===path||pathname.startsWith(path+"/")))
    root.toggleAttribute("data-skylent-career-brand",publicBrand)
    return () => {root.removeAttribute("data-skylent-editorial");root.removeAttribute("data-skylent-career-brand")}
  }, [pathname])
  const legacyCatalogue = isNativeAppShell() || (import.meta.env.DEV && (import.meta.env.VITE_SKYLENT_LEGACY_HOME_TEST === "1" || import.meta.env.VITE_SKYLENT_TEAL_HOME_TEST === "1"))
  if (blockedPublicNavigation) return <RouteFallback />
  // Public degree marketing remains unavailable until an approved university agreement is implemented.
  // Do not change admin authoring, underlying degree data, or native/legacy compatibility.
  if (!legacyCatalogue && !/^\/education\/?$/i.test(pathname) && /^\/(?:degrees?|universities)(?:\/|$)|^\/education(?:\/?$|\/(?:online(?:-degree)?|campus|degrees|offline-degree|undergraduate|postgraduate)(?:\/|$))/i.test(pathname)) {
    return <Navigate to="/colleges" replace />
  }
  return (
    <Suspense fallback={<RouteFallback />}>
      <RouteScroll />
      <DocumentTitle />
      <NativeAppShellController />
      {!legacyCatalogue && (isPublicMarketingPath(pathname) || /^\/(contact|labs|terms|privacy|verify|checkout|campus-pack|reset-password)(\/|$)/.test(pathname)) &&
        <TalkToTeam key={pathname}/>}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/preview/homepage" element={HomeDirectionPreview ? <HomeDirectionPreview /> : <Navigate to="/?public=1" replace />} />
        <Route path="/diagnostic" element={<FoundingLaunchPage />} />
        <Route path="/sprint" element={<FoundingLaunchPage />} />
        <Route path="/colleges" element={<FoundingLaunchPage />} />
        <Route path="/colleges/bootcamps" element={<FoundingLaunchPage />} />
        <Route path="/colleges/tpo-report" element={<FoundingLaunchPage />} />
        <Route path="/colleges/rollout" element={<FoundingLaunchPage />} />
        <Route path="/colleges/contact" element={<FoundingLaunchPage />} />
        <Route path="/skylab" element={<FoundingLaunchPage />} />
        <Route path="/campus" element={<Navigate replace to={{ pathname: "/colleges", search, hash }} />} />
        <Route path="/business" element={<Navigate replace to={{ pathname: "/colleges", search, hash }} />} />

        {/* Dedicated Order Details & Real PayU Checkout */}
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/campus-pack" element={<CampusPackPage />} />

        {/* Core Skylent path product */}
        <Route path="/path" element={<PathPage />} />
        <Route path="/path/result" element={<PathResultPage />} />
        <Route path="/find-my-path" element={<Navigate to="/path" replace />} />
        <Route
          path="/find-my-path/result"
          element={<Navigate to="/path/result" replace />}
        />

        {/* Education: canonical public IA + backwards-compatible legacy routes */}
        <Route path="/education" element={<EducationPage />} />
        <Route
          path="/education/online/:slug"
          element={<DegreeDetailPage mode="ONLINE" />}
        />
        <Route
          path="/education/campus/:slug"
          element={<DegreeDetailPage mode="CAMPUS" />}
        />
        <Route path="/education/degrees/:slug" element={<DegreeDetailPage />} />
        <Route path="/education/school" element={<SchoolingPage />} />
        <Route
          path="/education/schooling"
          element={<Navigate to="/education/school" replace />}
        />
        <Route
          path="/education/online-degree"
          element={<Navigate to="/education?mode=online" replace />}
        />
        <Route
          path="/education/offline-degree"
          element={<Navigate to="/education?mode=campus" replace />}
        />
        <Route
          path="/education/undergraduate"
          element={<Navigate to="/education?level=ug" replace />}
        />
        <Route
          path="/education/postgraduate"
          element={<Navigate to="/education?level=pg" replace />}
        />
        <Route path="/education/exams" element={<ExamsPage />} />
        <Route
          path="/exams"
          element={<Navigate to="/education/exams" replace />}
        />
        <Route path="/exams/:slug" element={<PathComingPage />} />

        {/* Programmes are the learner-facing product layer; keep /programs for compatibility. */}
        <Route path="/programmes" element={legacyCatalogue ? <ProgramsPage /> : <PublicCatalogue />} />
        <Route path="/programmes/:slug" element={legacyCatalogue ? <ProgramPage /> : <PublicCatalogue />} />
        <Route
          path="/programs"
          element={<Navigate to="/programmes" replace />}
        />
        <Route path="/programs/:slug" element={<ProgramPage />} />

        <Route path="/skills" element={<SkillsPage />} />
        <Route path="/career-os" element={<CareerOSLayout />}>
          <Route index element={<CareerOSOverviewPage />} />
          <Route path="profile" element={<CareerOSProfilePage />} />
          <Route path="projects" element={<CareerOSProjectsPage />} />
          <Route path="projects/:id" element={<CareerOSProjectDetailPage />} />
          <Route path="jobs" element={<CareerOSJobsPage />} />
          <Route path="applications" element={<CareerOSApplicationsPage />} />
          <Route
            path="applications/:id"
            element={<CareerOSApplicationDetailPage />}
          />
          <Route path="interviews" element={<CareerOSInterviewsPage />} />
          <Route
            path="interviews/:id"
            element={<CareerOSInterviewDetailPage />}
          />
          <Route path="support" element={<CareerOSSupportPage />} />
          <Route path="support/:id" element={<CareerOSSupportDetailPage />} />
        </Route>

        <Route path="/institutions" element={import.meta.env.DEV && (import.meta.env.VITE_SKYLENT_LEGACY_HOME_TEST==="1"||import.meta.env.VITE_SKYLENT_TEAL_HOME_TEST==="1") ? <InstitutionsPage /> : <Navigate to="/colleges" replace />} />
        <Route path="/employers" element={<EmployersPage />} />
        <Route path="/universities" element={<UniversitiesPage />} />
        <Route path="/labs/sql-practice" element={<PublicSqlPage />} />
        <Route path="/labs/northwind" element={<PublicSqlPage />} />
        <Route path="/labs" element={<LabsPage />} />
        <Route path="/os" element={<OSPage />} />
        <Route path="/courses" element={legacyCatalogue ? <ProgramsPage /> : <PublicCatalogue />} />
        <Route path="/tracks" element={<PublicCatalogue />} />
        <Route path="/certifications" element={<PublicCatalogue />} />
        <Route path="/courses/:slug" element={legacyCatalogue ? <ProgramPage /> : <PublicCatalogue />} />
        <Route path="/workshops" element={<WorkshopsPage />} />
        <Route path="/workshops/:slug" element={<WorkshopDetailPage />} />
        <Route path="/workshop" element={<WorkshopsPage />} />
        <Route path="/workshop/:slug" element={<WorkshopDetailPage />} />
        <Route path="/event" element={<Navigate to="/events" replace />} />
        <Route path="/event/:slug" element={<EventDetailPage />} />
        <Route path="/programme" element={<Navigate to="/programmes" replace />} />
        <Route path="/programme/:slug" element={<ProgramPage />} />
        <Route path="/program" element={<Navigate to="/programmes" replace />} />
        <Route path="/course" element={<Navigate to="/programmes" replace />} />
        <Route path="/course/:slug" element={<CourseDetailPage />} />
        <Route path="/degree" element={<Navigate to="/education" replace />} />
        <Route path="/degrees" element={<Navigate to="/education" replace />} />
        <Route path="/certificate" element={<Navigate to="/verify" replace />} />
        <Route path="/certificates" element={<Navigate to="/verify" replace />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:slug" element={<EventDetailPage />} />
        <Route path="/stories" element={<StoriesPage />} />
        <Route path="/team" element={<Navigate to={{pathname:"/about",search,hash}} replace />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/blog" element={<BlogPage />} />
        <Route path="/blog/:slug" element={<BlogPostPage />} />
        <Route path="/contact" element={<ContactPage />} />
        {REFUND_ALIASES.map(path => <Route key={path} path={path} element={<Navigate replace to={REFUND_POLICY} />} />)}
        <Route path="/terms" element={<LegalPage kind="terms" />} />
        <Route path="/privacy" element={<LegalPage kind="privacy" />} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/verify/:code" element={<VerifyPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* /app is the authenticated workspace entry. Existing role-specific dashboards remain the source of truth. */}
        <Route
          path="/app"
          element={<Navigate to="/dashboard/student" replace />}
        />
        <Route
          path="/app/student"
          element={<Navigate to="/dashboard/student" replace />}
        />
        <Route
          path="/app/faculty"
          element={<Navigate to="/dashboard/faculty" replace />}
        />
        <Route
          path="/app/organisation"
          element={<Navigate to="/dashboard/organisation" replace />}
        />
        <Route
          path="/app/recruiter"
          element={<Navigate to="/dashboard/recruiter" replace />}
        />
        <Route
          path="/app/admin"
          element={<Navigate to="/dashboard/admin" replace />}
        />

        <Route
          path="/dashboard/student"
          element={
            <RoleRouteGuard allowedRoles={["student"]}>
              <DashboardStudentPage />
            </RoleRouteGuard>
          }
        />
        <Route
          path="/dashboard/faculty"
          element={
            <RoleRouteGuard allowedRoles={["faculty"]}>
              <DashboardFacultyPage />
            </RoleRouteGuard>
          }
        />
        <Route
          path="/dashboard/organisation"
          element={
            <RoleRouteGuard allowedRoles={["organisation"]}>
              <DashboardOrgPage />
            </RoleRouteGuard>
          }
        />
        <Route
          path="/dashboard/college"
          element={
            <RoleRouteGuard allowedRoles={["college"]}>
              <DashboardCollegePage />
            </RoleRouteGuard>
          }
        />
        <Route
          path="/dashboard/recruiter"
          element={
            <RoleRouteGuard allowedRoles={["recruiter"]}>
              <DashboardRecruiterPage />
            </RoleRouteGuard>
          }
        />
        <Route
          path="/dashboard/admin"
          element={
            <RoleRouteGuard allowedRoles={["superadmin", "admin"]}>
              <DashboardAdminPage />
            </RoleRouteGuard>
          }
        />
        <Route
          path="/dashboard/curriculum"
          element={
            <RoleRouteGuard allowedRoles={["superadmin", "admin"]}>
              <CourseBuilderPage />
            </RoleRouteGuard>
          }
        />
        <Route path="/account/password" element={<ChangePasswordPage />} />
        <Route
          path="/learn/:slug"
          element={
            <RoleRouteGuard allowedRoles={["student", "admin", "faculty", "superadmin"]}>
              <LearnPage />
            </RoleRouteGuard>
          }
        />
        <Route
          path="/learn/:slug/:lessonId"
          element={
            <RoleRouteGuard allowedRoles={["student", "admin", "faculty", "superadmin"]}>
              <LearnPage />
            </RoleRouteGuard>
          }
        />
        <Route
          path="/os/labs/data-analytics/northwind"
          element={
            <RoleRouteGuard allowedRoles={["student", "admin", "faculty", "superadmin"]}>
              <NorthwindLabPage />
            </RoleRouteGuard>
          }
        />
        <Route
          path="/os/projects/:courseSlug/:projectType"
          element={
            <RoleRouteGuard allowedRoles={["student", "admin", "faculty", "superadmin"]}>
              <NorthwindProjectPage />
            </RoleRouteGuard>
          }
        />
        <Route
          path="/os/practice/:courseSlug"
          element={
            <RoleRouteGuard allowedRoles={["student", "superadmin", "faculty"]}>
              <PracticeWorkspacePage />
            </RoleRouteGuard>
          }
        />

        <Route path="/career" element={<Navigate to="/career-os" replace />} />
        <Route
          path="/jobs"
          element={<Navigate to="/career-os/jobs" replace />}
        />
        <Route
          path="/jobs/:id"
          element={<Navigate to="/career-os/jobs" replace />}
        />
        <Route path="/labs/:labId" element={<Navigate to="/labs" replace />} />
        <Route
          path="/labs/:labId/:experimentId"
          element={<Navigate to="/labs" replace />}
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <DemoStateProvider>
          <style>{globalCSS}</style>
          <AppRoutes />
        </DemoStateProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
