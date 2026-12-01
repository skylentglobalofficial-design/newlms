import { Link } from "react-router-dom"
import { PageShell } from "../components/shared"
import "./HomePage.v2.css"
import "./HomeRepolish.css"
import "./InstitutionsRepolish.css"

export default function EmployersPage() {
  return (
    <PageShell aurora={false}>
      <div className="site-light hm-page hx-page inx">
        <section className="hx-hero" aria-labelledby="employer-title">
          <div className="hx-hero__glow" aria-hidden="true" />
          <div className="sky-container hx-hero__inner inx-hero">
            <div>
              <p className="hx-eyebrow">For employers</p>
              <h1 id="employer-title" className="hx-hero__title">Check an issued <em>Skylent credential.</em></h1>
              <p className="hx-hero__lead">
                Have a certificate code from a candidate? Use it to check the issued credential and see the assessed evidence available on that record.
              </p>
              <div className="hx-hero__actions">
                <Link className="sk-btn sk-btn-primary hx-btn" to="/verify">Open credential lookup</Link>
              </div>
            </div>
            <div className="inx-brief" aria-labelledby="employer-early-access">
              <h2 id="employer-early-access">Employer early access</h2>
              <p>Tell us which entry-level tasks you assess and what evidence you would trust when reviewing a candidate.</p>
              <Link className="sk-btn sk-btn-secondary" to="/contact?for=employer">Request early access</Link>
              <p className="inx-brief__contact"><a href="mailto:support@skylent.live">support@skylent.live</a></p>
            </div>
          </div>
        </section>
      </div>
    </PageShell>
  )
}
