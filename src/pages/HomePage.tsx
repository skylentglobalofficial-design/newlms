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
  const subjects = [...new Set(rows.map(row => row.subject))]

  return (
    <PageShell aurora={false}>
      <div className="site-light hm-page hx-page hx-page--home" style={{ background: "#ffffff" }}>
        {/* Section 1: Product-led hero */}
        <HomeHero subjects={subjects} />

        <HomeProgrammes
          rows={rows}
          loading={catalogue === "loading"}
          confirmed={catalogue === "confirmed"}
          onRetry={() => { void catalog.reload(); void courses.reload() }}
        />

        <section className="hx-proof" aria-labelledby="home-practice-title">
          <div className="sky-container">
            <h2 id="home-practice-title" className="hx-h2 hx-h2--sm">Course projects and certificates</h2>
            <ol className="hx-proof__steps">
              <li>
                <h3>Analyse sales</h3>
                <p>Write a SQL query and use the results to recommend how sales should be reported.</p>
                <Link to="/courses/data-analytics-pro">See Data Analytics</Link>
              </li>
              <li>
                <h3>Prioritise a product change</h3>
                <p>Investigate a support backlog and write a specification for the change you recommend.</p>
                <Link to="/courses/product-management">See Product Management</Link>
              </li>
              <li>
                <h3>Check an issued certificate</h3>
                <p>Verify completion and see assessed work when it is attached to the record.</p>
                <Link to="/verify">Verify a credential</Link>
              </li>
            </ol>
          </div>
        </section>

        <HomeExploreLinks />
      </div>
    </PageShell>
  )
}
