import { Link } from "react-router-dom"
import { CertificateOsPreview } from "../components/product/ProductLanguage"
import { PROGRAMS_STUDY_LIBRARY, PROGRAMS_STUDY_UNIVERSITY } from "../media"
import { PublicEditorialShell } from "./public-editorial"

const CHAPTERS = [
  {
    n: "01",
    title: "Academic structure",
    desc: "Faculty and programme leads define outcomes, credit alignment, and assessment structure with Skylent. Curriculum mapping sits across schools and departments — not as a student course catalogue.",
  },
  {
    n: "02",
    title: "Programme delivery",
    desc: "LMS workflows, faculty tools, learner progress, and skills tracks on shared institutional rails. Delivery uses what already ships for learners: written programmes, quizzes, and assignments inside enrolled courses.",
  },
  {
    n: "03",
    title: "Learner experience",
    desc: "Formative and summative assessment data tied directly to learner records, with real-time cohort analytics, CSV exports, and 20-minute Faculty TA SLA tracking.",
  },
  {
    n: "04",
    title: "Career and skills connection",
    desc: "Where programmes qualify, learners move into TalentBridge for portfolios, applications, and interview prep. Opportunities stay empty until a partner publishes a role.",
  },
] as const

const IMPLEMENTATION = [
  "Curriculum mapping across schools and departments",
  "Faculty dashboards and assessment workflows",
  "Learner progress parents and admins can audit",
  "TalentBridge for qualifying professional pathways",
] as const

const EXAMPLE_REFERENCES = [
  {
    n: "01",
    name: "A technology bachelor's pathway",
    focus: "Undergraduate B.Tech / B.Sc curriculum track integrating SkyLab SQL, Python, and AI execution labs alongside university credit modules.",
  },
  {
    n: "02",
    name: "A postgraduate computing pathway",
    focus: "Postgraduate M.Sc / M.Tech specialisation pairing advanced systems coursework with graded industry capstones.",
  },
  {
    n: "03",
    name: "A management master's pathway",
    focus: "Postgraduate MBA / Product Leadership track featuring Operations Inbox executive case studios and Boardroom Cold Call evaluations.",
  },
] as const

export default function UniversitiesPage() {
  return (
    <PublicEditorialShell>
      <section className="pe-hero" aria-labelledby="uni-hero-title">
        <div className="cat-rail pe-hero-stage">
          <div className="pe-hero-copy">
            <p className="pe-eyebrow">
              <i aria-hidden="true" />
              Universities
            </p>
            <h1 id="uni-hero-title">
              <span>Degree pathways</span>
              <span>with institutional depth.</span>
            </h1>
            <p className="pe-lead">
              Curriculum design, delivery infrastructure, assessment, and a TalentBridge profile — structured for
              multi-department universities. This is a partnership and product page, not a student course catalogue.
            </p>
            <p className="pe-note">
              Designed for autonomous colleges and multi-department universities integrating SkyLab labs and TalentBridge cohort tracking.
            </p>
            <p className="pe-actions">
              <Link className="pe-cta" to="/contact">
                Talk to partnerships
                <span className="pe-cta-arrow" aria-hidden="true">
                  →
                </span>
              </Link>
              <Link className="pe-cta-ghost" to="/institutions">
                All institution types
              </Link>
            </p>
          </div>
          <figure className="pe-figure">
            <div className="pe-photo is-university">
              <img
                src={PROGRAMS_STUDY_UNIVERSITY}
                alt="Adult learners working together in a university library"
                width={1800}
                height={1200}
                fetchPriority="high"
                decoding="async"
              />
            </div>
            <figcaption>Integrated academic pathways and applied SkyLab lab cohorts</figcaption>
          </figure>
        </div>
      </section>

      <nav className="pe-inkbar" aria-label="University model">
        <div className="cat-rail pe-inkbar-inner">
          <a href="#structure">01 Structure</a>
          <a href="#delivery">02 Delivery</a>
          <a href="#experience">03 Experience</a>
          <a href="#career">04 Career</a>
        </div>
      </nav>

            <section className="pe-royal-band" aria-labelledby="uni-nep-abc-title">
        <div className="cat-rail">
          <p className="pe-royal-eyebrow">SKYLENT INSTITUTE OF APPLIED LEARNING · ACADEMIC &amp; FIELDWORK ARCHITECTURE</p>
          <h2 id="uni-nep-abc-title" style={{ color: "var(--sk-public-ink,#20251d)", fontSize: "clamp(26px, 3vw, 36px)", margin: "8px 0 10px", fontFamily: "var(--font-display)" }}>
            60-Hour Applied Workload Architecture, Partner Fieldwork Exchange &amp; Institutional Governance.
          </h2>
          <p style={{ color: "var(--sk-public-ink,#20251d)", maxWidth: 780, margin: "0 0 14px", fontSize: 15, lineHeight: 1.6 }}>
            Skylent collaborates with colleges, universities, and industry partners across six long-term academic schools—combining structured instruction, Simulated Enterprise Labs (Environment A), and supervised Partner Work Assignments (Environment B).
          </p>
          <div className="pe-royal-grid">
            <article className="pe-royal-card">
              <span className="pe-royal-badge">60 NOTIONAL HOURS · WORKLOAD DESIGN</span>
              <h3 style={{ margin: 0, fontSize: 18, color: "var(--sk-public-ink,#20251d)" }}>Illustrative 60-Hour Applied Track</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "var(--sk-public-ink,#20251d)", lineHeight: 1.55 }}>
                <strong>12h</strong> Guided Instruction · <strong>12h</strong> Independent Study · <strong>18h</strong> Simulated Enterprise Work · <strong>12h</strong> Supervised Project / Fieldwork · <strong>6h</strong> Oral Defence &amp; Revision (Total: <strong>60 Hours</strong>).
              </p>
            </article>
            <article className="pe-royal-card">
              <span className="pe-royal-badge">ENV A → ENV B → ENV C PROGRESSION</span>
              <h3 style={{ margin: 0, fontSize: 18, color: "var(--sk-public-ink,#20251d)" }}>Work Assignment Exchange &amp; Internships</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "var(--sk-public-ink,#20251d)", lineHeight: 1.55 }}>
                Learners progress from synthetic enterprise simulations (Retail Sales, Operations Inbox) to faculty-scoped MSME, startup, and NGO fieldwork projects aligned with UGC 2024 internship guidelines.
              </p>
            </article>
            <article className="pe-royal-card">
              <span className="pe-royal-badge">REGULATORY &amp; CREDIT TRANSPARENCY</span>
              <h3 style={{ margin: 0, fontSize: 18, color: "var(--sk-public-ink,#20251d)" }}>Clear Statutory Boundaries (UGC Sec 22)</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "var(--sk-public-ink,#20251d)", lineHeight: 1.55 }}>
                Skylent Global Pvt. Ltd. is an independent applied-learning institution and does not unilaterally award university degrees or ABC credits; credit recognition is determined solely by authorised partner HEIs.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="pe-section is-warm" id="work" aria-labelledby="uni-work-title">
        <div className="cat-rail pe-ink-stage">
          <div>
            <p className="pe-kicker">Programme workspace</p>
            <h2 id="uni-work-title">Build the degree around the work.</h2>
            <p className="pe-lead">
              Partner institutions combine their credit-bearing academic modules with SkyLab execution labs, graded capstones, and real-time cohort analytics.
            </p>
            <p className="pe-note">
              Institutional cohorts include dedicated College & Organisation dashboards for tracking student progress.
            </p>
          </div>
          <div className="pe-product">
            <CertificateOsPreview />
            <p className="pe-caption">
              Learner programme workspace already in SkyLab. Not a faculty dashboard and not a certificate being
              issued.
            </p>
          </div>
        </div>
      </section>

      <section className="pe-section is-paper" id="collaboration" aria-labelledby="uni-model-title">
        <div className="cat-rail">
          <p className="pe-kicker">Collaboration model</p>
          <h2 id="uni-model-title" className="is-quiet">From academic design to career handoff.</h2>
          <p className="pe-lead">A delivery model for universities — not a student course catalogue.</p>
          {CHAPTERS.map((chapter, index) => (
            <article
              className={index % 2 === 1 ? "pe-folio is-flip" : "pe-folio"}
              key={chapter.n}
              id={["structure", "delivery", "experience", "career"][index]}
            >
              <p className="pe-folio-n" aria-hidden="true">
                {chapter.n}
              </p>
              <div className="pe-folio-copy">
                <p className="pe-kicker">{chapter.n}</p>
                <h3>{chapter.title}</h3>
                <p>{chapter.desc}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="pe-section is-warm" id="implementation" aria-labelledby="uni-impl-title">
        <div className="cat-rail pe-split is-photo">
          <figure className="pe-figure">
            <div className="pe-photo is-library">
              <img
                src={PROGRAMS_STUDY_LIBRARY}
                alt="College students studying at a library table"
                width={1800}
                height={1200}
                decoding="async"
              />
            </div>
            <figcaption>Shared study space across a campus</figcaption>
          </figure>
          <div>
            <p className="pe-kicker">Implementation</p>
            <h2 id="uni-impl-title">Shared infrastructure across departments.</h2>
            <p className="pe-lead">
              Universities would use Skylent for multi-program curriculum, faculty workflows, and learner lifecycle
              visibility — with skills and career products where programmes require them. Institutional coordinators can export cohort progress and verify graduate capstones.
            </p>
            <ol className="pe-plain">
              {IMPLEMENTATION.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p className="pe-note">Contact our partnerships team to configure a university cohort pilot.</p>
          </div>
        </div>
      </section>

      <section className="pe-section is-paper" id="examples" aria-labelledby="uni-examples-title">
        <div className="cat-rail">
          <p className="pe-kicker">External reference examples</p>
          <h2 id="uni-examples-title">Shapes a university pathway can take.</h2>
          <p className="pe-lead">
            External reference example · Not a Skylent offering. No university name, fee, accreditation or intake is published here.
          </p>
          <div className="pe-examples is-anatomy">
            {EXAMPLE_REFERENCES.map((program) => (
              <article className="pe-example" key={program.name}>
                <p className="pe-kicker">{program.n}</p>
                <div>
                  <h3>{program.name}</h3>
                  <p>{program.focus}</p>
                </div>
                <p className="pe-kicker">Not a Skylent offering</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="pe-close" aria-labelledby="uni-close-title">
        <div className="cat-rail">
          <p className="pe-kicker">Institutional partnerships</p>
          <h2 id="uni-close-title">Discuss a university deployment with Skylent.</h2>
          <p className="pe-lead">
            We map academic structure, delivery workflows, and career handoff before any programme goes live.
          </p>
          <p className="pe-actions">
            <Link className="pe-cta" to="/contact">
              Contact partnerships
              <span className="pe-cta-arrow" aria-hidden="true">
                →
              </span>
            </Link>
            <Link className="pe-cta-ghost" to="/institutions">
              View all institutions
            </Link>
          </p>
        </div>
      </section>
    </PublicEditorialShell>
  )
}
