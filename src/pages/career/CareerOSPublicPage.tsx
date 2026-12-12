/**
 * Public entry to Career Portfolio (signed out) — V32 Interactive Dossier & Crisp White + Royal Purple Card Architecture.
 */
import { Link } from "react-router-dom"
import { PageShell } from "../../components/shared"
import { ArrowRight } from "../../components/skylent/primitives"
import { CAREER_OS_FEATURES, publicFeatures, type ProductFeature } from "../../lib/product-manifest"
import "../HomePage.v2.css"
import "../HomeRepolish.css"
import "./CareerOSPublicRepolish.css"

const CARD_META: Record<
  string,
  {
    code: string
    tag: string
    previewLabel: string
    previewValue: string
    svgPath: string
  }
> = {
  profile: {
    code: "01 · Career Profile",
    tag: "Role Alignment",
    previewLabel: "STRUCTURED PROFILE FIELDS",
    previewValue: "Target Role · Domain Focus · GitHub & Portfolio Links · Education",
    svgPath: "M12 12c2.7 0 5-2.3 5-5s-2.3-5-5-5-5 2.3-5 5 2.3 5 5 5zm0 2c-3.3 0-10 1.7-10 5v3h20v-3c0-3.3-6.7-5-10-5z",
  },
  skills: {
    code: "02 · Verified Skills",
    tag: "Lab-Backed Skills",
    previewLabel: "EVIDENCE-TAGGED CAPABILITIES",
    previewValue: "SQL Joins & CTEs · Cohort Retention · PRD Scoping · Grounded RAG",
    svgPath: "M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z",
  },
  gaps: {
    code: "03 · Skill-Gap Match",
    tag: "Readiness Audit",
    previewLabel: "SKILL COMPARISON ENGINE",
    previewValue: "Matched Skills vs. Missing Role Requirements → Direct Module Link",
    svgPath: "M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z",
  },
  learning: {
    code: "04 · Course Progress",
    tag: "Curriculum Gate",
    previewLabel: "LIVE COMPLETION TRACKER",
    previewValue: "5 Modules · 15 Lessons · 3 Concept Quizzes · 60% Career Rise Gate",
    svgPath: "M12 3L1 9l11 6 9-4.91V17h2V9M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z",
  },
  practice: {
    code: "05 · Lab Work",
    tag: "Saved Lab Work",
    previewLabel: "IN-BROWSER STUDIO SNAPSHOTS",
    previewValue: "Saved Retail Sales SQL Queries · Operations Inbox Triage Notes · Pytest Logs",
    svgPath: "M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-8 13H6v-2h6v2zm6-4H6v-2h12v2zm0-4H6V7h12v2z",
  },
  projects: {
    code: "06 · Capstone Projects",
    tag: "Example deliverables",
    previewLabel: "ILLUSTRATIVE PROJECT WORK",
    previewValue: "Retail Sales Review · Operations Inbox 6-Week PRD · V1→V2 Revision",
    svgPath: "M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z",
  },
  evidence: {
    code: "07 · EXECUTION FLIGHT RECORDER",
    tag: "Reviewer Proof",
    previewLabel: "VERIFIABLE WORK SAMPLES",
    previewValue: "Finding · Why It Matters · Executive Recommendation · Attached SQL",
    svgPath: "M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z",
  },
  certificates: {
    code: "08 · VERIFIABLE SKL CREDENTIALS",
    tag: "Public /verify ID",
    previewLabel: "CRYPTOGRAPHIC VERIFICATION",
    previewValue: "Course & Programme Master Certificates · Direct LinkedIn Share",
    svgPath: "M17 3H7c-1.1 0-2 .9-2 2v16l7-3 7 3V5c0-1.1-.9-2-2-2z",
  },
  opportunities: {
    code: "09 · OPPORTUNITIES",
    tag: "Published roles",
    previewLabel: "AVAILABLE WHEN EMPLOYERS PUBLISH",
    previewValue: "Role details · Saved jobs · Applications",
    svgPath: "M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z",
  },
}

function statusLabel(status: ProductFeature["status"]): string {
  if (status === "live") return "Access required"
  if (status === "soon") return "Coming soon"
  if (status === "sample") return "Interactive Preview"
  return "In development"
}

function FeatureCard({ feature, index }: { feature: ProductFeature; index: number }) {
  const meta = CARD_META[feature.id] ?? {
    code: `0${index + 1} · CAREER PORTFOLIO MODULE`,
    tag: "Portfolio Tool",
    previewLabel: "INCLUDED IN CAREER PORTFOLIO",
    previewValue: "Connected to your SkyLab coursework and graded labs.",
    svgPath: "M12 2L2 7l10 5 10-5-10-5zm0 7.5l-6-3 6-3 6 3-6 3z",
  }

  const body = (
    <>
      <div className="cpx-card__head">
        <span className="cpx-card__icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d={meta.svgPath} />
          </svg>
        </span>
        <div className="cpx-card__badges">
          <span className="cpx-card__code">{meta.code}</span>
          <span className="cpx-card__tag">{meta.tag}</span>
        </div>
      </div>

      <h3>{feature.label}</h3>
      <p>{feature.summary}</p>

      <div className="cpx-card__preview">
        <span>{meta.previewLabel}</span>
        <strong>{meta.previewValue}</strong>
      </div>

      <div className="cpx-card__foot">
        <span className={feature.status === "live" ? "cpx-soon cpx-soon--live" : "cpx-soon"}>
          {statusLabel(feature.status)}
        </span>
        <span className="cpx-card__go">Inspect →</span>
      </div>
    </>
  )

  if (!feature.route || feature.route.includes(":")) {
    return <li className="cpx-card">{body}</li>
  }
  return (
    <li className="cpx-card">
      <Link to={feature.route}>{body}</Link>
    </li>
  )
}

const SOURCES = [
  { title: "Live Courses & Programmes", text: "Career Rise uses completed curriculum modules. Portfolio access is checked separately; add eligible project evidence when access is granted.", to: "/courses" },
  { title: "Career profile", text: "Record your target role and self-entered skills. General target-role gap analysis is still in development.", to: "/career-os/profile" },
  { title: "Certificate verification", text: "Check issued credentials and any assessment evidence attached to them. Production issuance and verification need confirmation.", to: "/verify" },
]

const FEATURES = publicFeatures(CAREER_OS_FEATURES).filter((feature) => ["profile", "projects", "opportunities"].includes(feature.id))

export default function CareerOSPublicPage() {
  return (
    <PageShell aurora={false}>
      <div className="site-light hm-page hx-page cpx">
        <section className="cpx-hero" aria-labelledby="cpx-title">
          <div className="sky-container cpx-hero__split">
            <div className="cpx-hero__inner">
              <p className="hx-eyebrow hx-eyebrow--dark">Career Portfolio · Learning and project evidence</p>
              <h1 id="cpx-title" className="cpx-h1">
                Turn your coursework into <em>a portfolio you can explain.</em>
              </h1>
              <p className="cpx-lead">
                Build a profile from your learning, completed project evidence and issued credentials. Career Portfolio tools are available when access is granted. Employers can inspect certificates and any assessment evidence actually attached to them.
              </p>
              <div className="hx-hero__actions">
                <Link className="sk-btn sk-btn-primary hx-btn" to="/signup">
                  Create your account
                  <ArrowRight />
                </Link>
                <Link className="sk-btn sk-btn-secondary hx-btn" to="/verify">
                  Verify a certificate
                </Link>
                <Link className="sk-btn sk-btn-secondary hx-btn" to="/login" state={{ returnTo: "/career-os" }}>
                  Sign in
                </Link>
              </div>
            </div>

            {/* Right-Hand Interactive Proof-of-Work Dossier Preview Card */}
            <aside className="cpx-dossier-preview" aria-label="Sample Career Portfolio Proof-of-Work Dossier">
              <div className="cpx-dossier-preview__top">
                <div>
                  <span className="cpx-dossier-preview__eyebrow">Illustrative portfolio</span>
                  <strong>Retail Sales Commercial Margin &amp; SQL Audit</strong>
                </div>
                <span className="cpx-dossier-preview__badge">Illustrative artefact</span>
              </div>
              <div className="cpx-dossier-preview__rubric">
                {[
                  ["Knowledge", "15%"],
                  ["Execution", "30%"],
                  ["Judgement", "20%"],
                  ["Oral Defence", "15%"],
                  ["V1→V2 Revision", "20%"],
                ].map(([dim, wt]) => (
                  <div key={dim}>
                    <span>{dim}</span>
                    <strong>{wt}</strong>
                  </div>
                ))}
              </div>
              <div className="cpx-dossier-preview__rows">
                <div>
                  <span>ILLUSTRATIVE LAB EVIDENCE</span>
                  <p>166 validated Retail Sales order rows · Category discount leakage SQL query · 3-point executive memo</p>
                </div>
                <div>
                  <span>EXAMPLE SKILLS FROM THE WORK</span>
                  <div className="cpx-dossier-preview__pills">
                    <span>PostgreSQL &amp; CTEs</span>
                    <span>Data Hygiene</span>
                    <span>Margin Analysis</span>
                    <span>Executive Synthesis</span>
                  </div>
                </div>
              </div>
              <div className="cpx-dossier-preview__foot">
                <code>skylent.live/verify</code>
                <Link to="/verify">Verify a certificate →</Link>
              </div>
            </aside>
          </div>

          <div className="sky-container">
            <div className="cpx-pillars" aria-label="Career Portfolio 3-Pillar Architecture">
              <div className="cpx-pillar">
                <span>01 · Execute in SkyLab Labs</span>
                <strong>Practice &amp; project evidence</strong>
                <p>Run read-only SQL in the dedicated lab, practise written cases and explore illustrative Python and AI case checkers.</p>
              </div>
              <div className="cpx-pillar">
                <span>02 · Pass the 60% Merit Gate</span>
                <strong>Career Rise milestone</strong>
                <p>Meet the measured Career Rise module threshold to activate Career Rise. Interview preparation and portfolio tools require separate Career Portfolio access.</p>
              </div>
              <div className="cpx-pillar">
                <span>03 · Share Verifiable Proof</span>
                <strong>Issued credentials &amp; work samples</strong>
                <p>Check an issued SKL certificate and any assessment evidence attached to it. Keeping work in Career Portfolio is not public sharing.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="cpx-parts" aria-labelledby="cpx-journey-title">
          <div className="sky-container">
            <div className="hx-head"><div><p className="hx-eyebrow hx-eyebrow--dark">A connected learning journey</p><h2 id="cpx-journey-title" className="hx-h2">Learn. Build. <em>Keep your work.</em></h2></div><p className="hx-head__aside">An example path, not an individual outcome or an automatic unlock.</p></div>
            <ol className="cpx-grid">
              {[
                {title:"01 · Learn",text:"Open a published programme and complete its actual learning activities.",href:"/programmes",action:"Explore programmes"},
                {title:"02 · Practise",text:"Try local case examples or the real SQL runner; enrolled studios have separate access.",href:"/labs",action:"Explore SkyLab"},
                {title:"03 · Build",text:"Complete course projects and keep eligible work when Career Portfolio access is granted.",href:"/career-os/projects",action:"Explore evidence"},
                {title:"04 · Prepare",text:"Write your profile and explore published roles. An issued certificate can be checked separately.",href:"/career-os/profile",action:"Explore profile"},
              ].map(step=><li className="cpx-card" key={step.title}><Link to={step.href}><h3>{step.title}</h3><p>{step.text}</p><span className="cpx-card__go">{step.action} →</span></Link></li>)}
            </ol>
          </div>
        </section>

        <section className="cpx-parts" aria-labelledby="cpx-parts-title">
          <div className="sky-container">
            <div className="hx-head">
              <div>
                <p className="hx-eyebrow hx-eyebrow--dark">Career Portfolio Workspace · Core Modules</p>
                <h2 id="cpx-parts-title" className="hx-h2">
                  Tools to organise your learning <em>and career preparation.</em>
                </h2>
              </div>
              <p className="hx-head__aside">
                Each module connects directly to the lessons, browser labs, and capstones you complete inside SkyLab.
              </p>
            </div>
            <ul className="cpx-grid">
              {FEATURES.map((feature, index) => (
                <FeatureCard key={feature.id} feature={feature} index={index} />
              ))}
            </ul>
          </div>
        </section>

        <section className="cpx-flow" aria-labelledby="cpx-flow-title">
          <div className="sky-container">
            <h2 id="cpx-flow-title" className="hx-h2 hx-h2--sm">
              What sits beside <em>the profile you build.</em>
            </h2>
            <div className="cpx-flow__row">
              <ul className="cpx-sources">
                {SOURCES.map((source) => (
                  <li key={source.title}>
                    <Link to={source.to}>
                      <b>{source.title}</b>
                      <span>{source.text}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="cpx-arrow" aria-hidden="true">
                <span />
              </div>
              <div className="cpx-hub">
                <b>Career Portfolio</b>
                <span>Profile · Kept projects · Published roles</span>
              </div>
            </div>
            <p className="cpx-note">Career Rise activation and Career Portfolio access are separate. Opportunities appear when employers publish listings; neither milestone guarantees a job or internship.</p>
          </div>
        </section>

        <section className="hx-close" aria-labelledby="cpx-close-title">
          <div className="hx-hero__glow" aria-hidden="true" />
          <div className="sky-container hx-close__inner">
            <h2 id="cpx-close-title" className="hx-close__title">
              Sign in to build <em>your profile.</em>
            </h2>
            <div className="hx-hero__actions">
              <Link className="sk-btn sk-btn-primary hx-btn" to="/courses">
                Explore programmes
                <ArrowRight />
              </Link>
              <Link className="sk-btn hx-btn hx-btn--ghost" to="/login" state={{ returnTo: "/career-os" }}>
                Sign in to Career Portfolio
              </Link>
            </div>
          </div>
        </section>
      </div>
    </PageShell>
  )
}
