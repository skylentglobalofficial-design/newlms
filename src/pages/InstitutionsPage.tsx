import { Link } from "react-router-dom"
import { PageShell } from "../components/shared"
import "./HomePage.v2.css"
import "./HomeRepolish.css"
import "./AboutRepolish.css"
import "./InstitutionsRepolish.css"

const PILOT_WEEKS = [
  { title: "Read the data", text: "Inspect retail sales and use SQL to check what each row represents." },
  { title: "Calculate net revenue", text: "Compare sales by category and explain how you handled discounts and returns." },
  { title: "Submit a recommendation", text: "Hand in a query and short business recommendation with supporting results." },
  { title: "Review the work", text: "Apply the agreed rubric, give feedback, and review results with the department." },
]

export default function InstitutionsPage() {
  return (
    <PageShell aurora={false}>
      <div className="site-light hm-page hx-page abx inx">
        <section className="hx-hero" aria-labelledby="inx-title">
          <div className="hx-hero__glow" aria-hidden="true" />
          <div className="sky-container hx-hero__inner inx-hero">
            <div>
              <p className="hx-eyebrow">For colleges and placement cells</p>
              <h1 id="inx-title" className="hx-hero__title">Skylent <em>Campus Lab Pack</em></h1>
              <p className="hx-hero__lead">
                Plan a four-week SQL pilot for one department. Students work on a sales case, faculty review submissions with an agreed rubric, and the placement team gets a cohort summary.
              </p>
              <div className="hx-hero__actions">
                <Link className="sk-btn sk-btn-primary hx-btn" to="/contact?for=institution">Discuss a campus pilot</Link>
              </div>
            </div>
            <div className="inx-brief" aria-labelledby="inx-brief-title">
              <p className="inx-brief__label">Retail Sales SQL case</p>
              <h2 id="inx-brief-title">Would you change the revenue report after accounting for returns?</h2>
              <p>Try the same browser lab a student uses to investigate the question.</p>
              <Link className="sk-btn sk-btn-secondary" to="/labs/sql-practice?task=returns&from=college">Try the SQL lab</Link>
            </div>
          </div>
        </section>

        <section className="abx-section" aria-labelledby="inx-steps">
          <div className="sky-container">
            <h2 id="inx-steps" className="hx-h2 hx-h2--sm">What students do each week</h2>
            <ol className="inx-steps">
              {PILOT_WEEKS.map((step, index) => (
                <li key={step.title}>
                  <span className="inx-week">Week {index + 1}</span>
                  <b>{step.title}</b>
                  <span>{step.text}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="abx-section" aria-labelledby="inx-provides">
          <div className="sky-container">
            <h2 id="inx-provides" className="hx-h2 hx-h2--sm">What the department receives</h2>
            <ul className="inx-provides">
              <li><b>Student work</b><span>Submitted SQL, results and a written recommendation.</span></li>
              <li><b>Faculty feedback</b><span>Your department nominates reviewers. Agree on criteria for query accuracy, returns and the written recommendation.</span></li>
              <li><b>Cohort summary</b><span>Submission, review and reattempt status. Agree on the reporting format during pilot setup.</span></li>
            </ul>
            <details className="inx-rubric">
              <summary>See what faculty would review for the Retail Sales task</summary>
              <p>Students submit their SQL, the revenue totals with and without returns, and a short recommendation.</p>
              <ul>
                <li><strong>Query accuracy.</strong> Compare the same categories and filters in both results.</li>
                <li><strong>Treatment of returns.</strong> Explain which rows are counted and how that changes the result.</li>
                <li><strong>Recommendation.</strong> Cite a number from the query and explain what the reporting team should do.</li>
              </ul>
            </details>
            <p className="inx-note">Ask about Python Fundamentals or Product Management if they fit a later cohort.</p>
          </div>
        </section>

        <section className="hx-close" aria-labelledby="inx-close">
          <div className="hx-hero__glow" aria-hidden="true" />
          <div className="sky-container hx-close__inner">
            <h2 id="inx-close" className="hx-close__title">Plan the pilot for <em>your department.</em></h2>
            <p>Share your department, expected cohort size and preferred start month.</p>
            <div className="hx-hero__actions">
              <Link className="sk-btn sk-btn-primary hx-btn" to="/contact?for=institution">Discuss a campus pilot</Link>
              <Link className="sk-btn hx-btn hx-btn--ghost" to="/dashboard/college">Sign in to your existing college workspace</Link>
            </div>
          </div>
        </section>
      </div>
    </PageShell>
  )
}
