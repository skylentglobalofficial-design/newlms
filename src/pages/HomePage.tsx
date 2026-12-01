import { useEffect } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { PageShell } from "@/components/shared"
import { homeCataloguePhase } from "@/lib/catalogue-availability"
import { useCatalogPrograms } from "@/hooks/useCatalog"
import {
  confirmedOpenTitles,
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
  const catalogue = homeCataloguePhase(catalog.loading, catalog.offline)

  return (
    <PageShell aurora={false}>
      <div className="site-light hm-page hx-page hx-page--home" style={{ background: "#ffffff" }}>
        {/* Section 1: Product-led hero */}
        <HomeHero
          catalogue={catalogue}
          openTitles={catalogue === "confirmed" ? confirmedOpenTitles(catalog.data ?? []) : []}
        />

        <HomeProgrammes
          programmes={catalog.data ?? []}
          loading={catalogue === "loading"}
          confirmed={catalogue === "confirmed"}
          onRetry={() => void catalog.reload()}
        />

        <section className="hx-proof" aria-labelledby="home-practice-title">
          <div className="sky-container">
            <h2 id="home-practice-title" className="hx-h2 hx-h2--sm">From first practice to proof of work</h2>
            <ol className="hx-proof__steps">
              <li>
                <h3>Learn the skill</h3>
                <p>Start with guided lessons in a track that matches the work you want to do.</p>
                <Link to="/courses">Find a course</Link>
              </li>
              <li>
                <h3>Apply it in a case</h3>
                <p>Compare sales with and without returns, then change the query yourself.</p>
                <Link to="/labs/northwind?task=returns">Try the returns task</Link>
              </li>
              <li>
                <h3>Share assessed work</h3>
                <p>Build a capstone in a supported programme. Share issued credentials and the assessed evidence attached to them.</p>
                <Link to="/verify">Verify a credential</Link>
              </li>
            </ol>
          </div>
        </section>

        <section className="hx-inst" aria-labelledby="home-campus-title">
          <div className="sky-container hx-inst__inner">
            <div>
              <h2 id="home-campus-title" className="hx-h2 hx-h2--sm">Bring practical SQL to your department</h2>
              <p>A proposed four-week pilot for one college department, with a shared rubric and a cohort report.</p>
            </div>
            <Link className="sk-btn sk-btn-primary" to="/institutions">See the Campus Lab Pack</Link>
          </div>
        </section>

        <HomeExploreLinks />
      </div>
    </PageShell>
  )
}
