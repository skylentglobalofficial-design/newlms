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
import classroom from "@/assets/site/home/hero-classroom-960.webp"
import analytics from "@/assets/site/home/program-analytics-800.webp"
import product from "@/assets/site/home/program-product-800.webp"
import workspace from "@/assets/product/U02_my_courses.webp"
import { NORTHWIND, rupees } from "@/components/programme/programme-content"
import "./HomePage.v2.css"
import "./HomeRepolish.css"
import "./HomeProductHero.css"

const learnerPaths = [
  { title: "Undergraduate", body: "Explore degree options after school and see which subjects you could study.", link: "Explore UG degrees", to: "/education?level=ug", image: classroom },
  { title: "Postgraduate", body: "Compare postgraduate study options for the subject you want to pursue next.", link: "Explore PG degrees", to: "/education?level=pg", image: analytics },
  { title: "Working professional", body: "Choose a focused skill course and check the workload before you enrol.", link: "Explore skill courses", to: "/courses?type=certification", image: product },
]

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
        <HomeHero />

        <section className="hx-editorial sky-container" aria-labelledby="home-paths">
          <h2 id="home-paths">Where are you in your education?</h2>
          <div className="hx-paths">
            {learnerPaths.map(path => (
              <Link className="hx-path" to={path.to} key={path.to}>
                <img src={path.image} alt="" loading="lazy" width={800} height={450} />
                <h3>{path.title}</h3><p>{path.body}</p><strong>{path.link} →</strong>
              </Link>
            ))}
          </div>
        </section>

        <HomeProgrammes
          rows={rows}
          loading={catalogue === "loading"}
          confirmed={catalogue === "confirmed"}
          onRetry={() => { void catalog.reload(); void courses.reload() }}
        />

        <section className="hx-editorial sky-container" aria-labelledby="home-workspace">
          <div className="hx-workspace">
            <div>
              <h2 id="home-workspace">Inside your learning workspace</h2>
              <p>Open an enrolled course, return to a lesson, or find your assignments and certificates in the student menu.</p>
              <Link to="/dashboard/student">Open my workspace →</Link>
            </div>
            <figure><a href={workspace} aria-label="View the full-size example of My Courses"><img src={workspace} alt="My Courses in the Skylent LMS, with enrolled courses, assignments and certificates" loading="lazy" width={1600} height={676} /></a><figcaption>My Courses · Example workspace · Select to enlarge</figcaption></figure>
          </div>
        </section>
        <section className="hx-coursework" aria-labelledby="home-output">
          <div className="sky-container hx-workspace">
            <div>
              <h2 id="home-output">What does a finished analysis look like?</h2>
              <p>In the Retail Sales Review, you clean a sales extract, compare categories and explain what the sales team should do next.</p>
              <Link to="/labs/sql-practice?task=returns">Open the case in SkyLab →</Link>
            </div>
            <figure className="hx-case-sheet">
              <figcaption>Data Analytics · Worked example</figcaption>
              <h3>Which category earned the most?</h3>
              <p>After excluding returns and invalid sales, <strong>{NORTHWIND.categories[0].name}</strong> leads with <strong>{rupees(NORTHWIND.topValue)}</strong> in net revenue.</p>
              <dl><dt>What you hand in</dt><dd>Your query, result table and recommendation.</dd>
              <dt>What a reviewer checks</dt><dd>Can they reproduce your numbers and follow the reasoning behind your recommendation?</dd></dl>
            </figure>
          </div>
        </section>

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

        <section className="hx-editorial sky-container hx-workspace" aria-labelledby="home-company">
          <div>
            <h2 id="home-company">Meet Skylent Global</h2>
            <p>Skylent Global is an education company based in Bhubaneswar, Odisha. Our founder, Tarini Prasad Tripathy, started Skylent to help colleges turn classroom learning into practical, measurable and verifiable student skills.</p>
            <Link to="/about">About Skylent →</Link>
          </div>
          <div className="hx-learner-note"><h3>Learning with Skylent?</h3>
            <p>Tell us which task helped you understand a subject, or where a lesson left you stuck. Include the course and lesson so we can follow up.</p>
            <Link to="/contact">Send course feedback →</Link>
          </div>
        </section>
        <HomeExploreLinks />
      </div>
    </PageShell>
  )
}
