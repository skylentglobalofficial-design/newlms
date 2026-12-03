import { useEffect } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { PageShell } from "@/components/shared"
import { homeCataloguePhase } from "@/lib/catalogue-availability"
import { useCatalogCourses, useCatalogPrograms } from "@/hooks/useCatalog"
import {
  homeRows,
  HomeExploreLinks,
  HomeHero,
  HomeProgrammes,
} from "./home/Repolish"
import "./HomePage.v2.css"
import "./HomeRepolish.css"
import "./HomeProductHero.css"

export default function HomePage() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  useEffect(() => {
    if (!ready || !user) return
    if (params.get("public") === "1" || params.get("home") === "1") return
    const target =
      user.role === "admin" || user.role === "superadmin"
        ? "/dashboard/admin"
        : user.role === "faculty"
          ? "/dashboard/faculty"
          : user.role === "college"
            ? "/dashboard/college"
            : user.role === "recruiter"
              ? "/dashboard/recruiter"
              : user.role === "organisation"
                ? "/dashboard/organisation"
                : "/dashboard/student"
    navigate(target, { replace: true })
  }, [ready, user, params, navigate])

  const catalog = useCatalogPrograms()
  const courses = useCatalogCourses()
  const catalogue = homeCataloguePhase(catalog.loading || courses.loading, catalog.offline || courses.offline)
  const rows = homeRows(catalog.data ?? [], courses.data ?? [])

  return (
    <PageShell aurora={false}>
      <div className="site-light hm-page hx-page hx-page--home" style={{ background: "#ffffff" }}>
        {/* Section 1: Product-led hero */}
        <HomeHero />

        <HomeProgrammes
          rows={rows}
          loading={catalogue === "loading"}
          confirmed={catalogue === "confirmed"}
          onRetry={() => { void catalog.reload(); void courses.reload() }}
        />

        <section className="hx-campus" aria-labelledby="home-campus-title">
          <div className="sky-container hx-campus__inner">
            <div>
              <p className="hx-campus__label">For college departments</p>
              <h2 id="home-campus-title">Skylent Campus Lab Pack</h2>
              <p>Run a four-week SQL pilot. Students submit a business recommendation, faculty assess it with an agreed rubric, and the department gets a cohort summary.</p>
              <Link className="sk-btn sk-btn-primary" to="/institutions">Explore the campus pilot</Link>
            </div>
            <dl className="hx-campus__workflow">
              <div><dt>Student</dt><dd>Submit SQL, results and a recommendation</dd></div>
              <div><dt>Faculty</dt><dd>Review the work against a rubric</dd></div>
              <div><dt>Department</dt><dd>Track submissions, reviews and reattempts</dd></div>
            </dl>
          </div>
        </section>

        <HomeExploreLinks />
      </div>
    </PageShell>
  )
}
