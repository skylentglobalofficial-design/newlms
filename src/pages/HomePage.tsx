import { useEffect, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { useDegreeCatalogue } from "@/hooks/useDegreeCatalogue"
import { useAuth } from "@/context/AuthContext"
import { PageShell } from "@/components/shared"
import { homeCataloguePhase } from "@/lib/catalogue-availability"
import { useCatalogCourses, useCatalogPrograms } from "@/hooks/useCatalog"
import {
  homeRows,
  HomeExploreLinks,
  HomeHero,
  HomeDegrees,
  HomeProgrammes,
} from "./home/Repolish"
import workspace from "@/assets/product/U02_my_courses.webp"
import lesson from "@/assets/product/U03_learning_player.webp"
import portfolio from "@/assets/product/U07_career_evidence.webp"
import { HARBOR, NORTHWIND, rupees } from "@/components/programme/programme-content"
import "./HomePage.v2.css"
import "./HomeRepolish.css"
import "./HomeProductHero.css"

const workspaceViews = [
  { name: "My courses", image: workspace, detail: "Find your enrolled courses and pick up where you left off." },
  { name: "Lesson", image: lesson, detail: "Move between lessons and follow the work in your course." },
  { name: "Portfolio", image: portfolio, detail: "Find your projects and the evidence attached to your learning record." },
]

function WorkspacePreview() {
  const [view, setView] = useState(workspaceViews[0])
  return (
    <section className="hx-editorial sky-container hx-workspace" aria-labelledby="home-workspace">
      <div>
        <h2 id="home-workspace">A look inside SkyLab.</h2>
        <fieldset className="hx-subject-choice">
          <legend>Explore the learning workspace</legend>
          {workspaceViews.map(option => (
            <label key={option.name}>
              <input type="radio" name="workspace-view" checked={view === option} onChange={() => setView(option)} />
              <span>{option.name}</span>
            </label>
          ))}
        </fieldset>
        <p>{view.detail}</p>
        <Link to="/dashboard/student">Open my workspace →</Link>
      </div>
      <figure>
        <a href={view.image} aria-label={`Enlarge the ${view.name} workspace capture`}>
          <img src={view.image} alt={`Skylent student workspace · ${view.name}`} loading="lazy" width={1600} height={676} />
        </a>
        <figcaption>{view.name} · Example workspace · Select to enlarge</figcaption>
      </figure>
    </section>
  )
}

function CourseworkExample() {
  const [subject, setSubject] = useState("Data Analytics")
  const analyticsSelected = subject === "Data Analytics"

  return (
    <section className="hx-coursework" aria-labelledby="home-output">
      <div className="sky-container hx-workspace">
        <div>
          <h2 id="home-output">See what you’ll work on</h2>
          <fieldset className="hx-subject-choice">
            <legend>Choose a course example</legend>
            {["Data Analytics", "Product Management"].map(name => (
              <label key={name}>
                <input type="radio" name="home-example" checked={subject === name}
                  onChange={() => setSubject(name)} />
                <span>{name}</span>
              </label>
            ))}
          </fieldset>
          <p>{analyticsSelected
            ? "A sales team wants to know which category earned the most. Start with its orders, remove returns and compare the results."
            : "A retailer keeps losing track of failed deliveries. Read the incident notes, choose one problem and decide what the team should build first."}</p>
          <Link to={analyticsSelected ? "/labs/sql-practice?task=returns" : "/courses/product-management"}>
            {analyticsSelected ? "Open the SQL exercise" : "Explore Product Management"} →
          </Link>
        </div>
        <figure className="hx-case-sheet">
          <figcaption>{subject} · Worked example</figcaption>
          <h3>{analyticsSelected ? "Net revenue by category" : "Weekend incident review"}</h3>
          {analyticsSelected ? (
            <ul className="hx-case-bars">{NORTHWIND.categories.map(({name, value}) => (
              <li key={name}><span>{name}</span><b>{rupees(value)}</b>
                <i aria-hidden="true" style={{width: `${100 * value / NORTHWIND.topValue}%`}} /></li>
            ))}</ul>
          ) : (
            <p>Of {HARBOR.exceptions} incidents logged, {HARBOR.deliveryFailures} involved failed deliveries. Your team has {HARBOR.constraint} to address one problem.</p>
          )}
          <details key={subject}><summary>See the submission and example feedback</summary>
            <p>{analyticsSelected
              ? "Submit your query, result table and a recommendation. A reviewer checks that the query reproduces your figures and that the recommendation follows from them."
              : "Write a one-page priority memo. Name the user, the evidence behind your choice and what you would leave out. A reviewer checks whether the team could act on that decision."}</p>
            <p><strong>Example reviewer feedback</strong> · {analyticsSelected
              ? "Show how you treated returned orders. Include the total before and after the filter so someone can check your conclusion."
              : "Your memo names the delivery issue. Add the measure you will use after one sprint to decide whether your fix worked."}</p>
          </details>
        </figure>
      </div>
    </section>
  )
}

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

  const degreeCatalogue = useDegreeCatalogue()
  const catalog = useCatalogPrograms()
  const courses = useCatalogCourses()
  const catalogue = homeCataloguePhase(catalog.loading || courses.loading, catalog.offline || courses.offline)
  const rows = homeRows(catalog.data ?? [], courses.data ?? [])

  return (
    <PageShell aurora={false}>
      <div className="site-light hm-page hx-page hx-page--home">
        <HomeHero />
        <HomeProgrammes
          rows={rows}
          degreeCatalogue={degreeCatalogue}
          loading={catalogue === "loading"}
          confirmed={catalogue === "confirmed"}
          onRetry={() => { void catalog.reload(); void courses.reload() }}
        />

        <HomeDegrees {...degreeCatalogue} />
        <CourseworkExample />
        <WorkspacePreview />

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
