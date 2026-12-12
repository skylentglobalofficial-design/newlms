import { Link } from "react-router-dom"
import {
  HarborDeskWorkspace,
  LearnFlow,
  NorthwindWorkspace,
} from "../components/product/ProductLanguage"
import { useSiteContent } from "../hooks/useSiteContent"
import { CAREER_OS_IA } from "../lib/product-architecture"
import { liveProgrammeCatalogue } from "../lib/programme-catalogue"
import { PROGRAMS_STUDY_DESK } from "../media"
import { PublicEditorialShell } from "./public-editorial"

const DOCUMENTING = [
  {
    label: "Learner journeys",
    desc: "How someone moved through education, skills, and career — with their consent and verification.",
  },
  {
    label: "Programme experiences",
    desc: "What a professional programme actually involved — curriculum, projects, and the work produced.",
  },
  {
    label: "Learning and projects",
    desc: "Work produced during programmes — artefacts, not invented before/after claims.",
  },
  {
    label: "Career preparation",
    desc: "How Career Portfolio was used — only when the learner agrees to share.",
  },
  {
    label: "Institution stories",
    desc: "How a partner institution runs programmes on Skylent — verified, not promotional.",
  },
] as const

const WORK_STEPS = [
  {
    title: "Learn",
    kind: "learn" as const,
    copy: "Structured written lessons and interactive case briefings inside your enrolled course.",
  },
  {
    title: "Practise",
    kind: "practice" as const,
    copy: "Short checks after a block of teaching, then assignments on the same material.",
  },
  {
    title: "Build",
    kind: "build" as const,
    copy: "A project against material that already exists: Operations Inbox or the Retail Sales extract.",
  },
  {
    title: "Keep",
    kind: "keep" as const,
    copy: "The work sample stays with you. It is not a grade, a certificate, or a job claim.",
  },
]

export default function StoriesPage() {
  const { content, loading, unavailable, reload } = useSiteContent()
  const publishedStories = !loading && !unavailable ? content.testimonials.entries.filter(entry => entry.published && entry.consentConfirmed) : []
  const live = liveProgrammeCatalogue()
  const harbor = live.find((row) =>row.visual === "harbor-desk")
  const northwind = live.find((row) =>row.visual === "northwind")

  return (
    <PublicEditorialShell>
      <section className="pe-hero" aria-labelledby="stories-hero-title">
        <div className="cat-rail pe-hero-stage">
          <div className="pe-hero-copy">
            <p className="pe-eyebrow">
              <i aria-hidden="true" />
              Stories
            </p>
            <h1 id="stories-hero-title">
              <span>Stories from the work</span>
              <span>behind learning.</span>
            </h1>
            <p className="pe-lead">
              Read published learner stories when available, and explore illustrative examples of the work a course can involve.
            </p>
            <p className="pe-note">
              Only approved stories with confirmed permission are displayed. Prepared project examples are not graduate outcomes.
            </p>
          </div>
          <figure className="pe-figure">
            <div className="pe-photo is-desk">
              <img
                src={PROGRAMS_STUDY_DESK}
                alt="Overhead view of a student working at a laptop with open books"
                width={1800}
                height={1200}
                fetchPriority="high"
                decoding="async"
              />
            </div>
            <figcaption>Illustrative study photograph</figcaption>
          </figure>
        </div>
      </section>

      <section className="pe-section" id="published-stories" aria-labelledby="published-stories-title">
        <div className="cat-rail">
          <p className="pe-kicker">Learner voices</p>
          <h2 id="published-stories-title">Published learner stories</h2>
          {loading ? <p role="status">Checking published stories…</p> : unavailable ? <div role="status"><p>Current published stories could not be confirmed.</p><button type="button" className="sk-btn sk-btn-secondary" onClick={() => void reload()}>Try again</button></div> : publishedStories.length === 0 ? <p>No approved learner stories have been published yet. Explore the illustrative project examples below.</p> : <div className="pe-royal-grid">{publishedStories.map(entry => <article className="pe-royal-card" key={entry.id}>{entry.image ? <img src={entry.image.src} alt={entry.image.alt} width="64" height="64" loading="lazy" decoding="async" style={{borderRadius:12,objectFit:"cover"}}/> : null}<blockquote style={{margin:0,lineHeight:1.6}}>{entry.quote}</blockquote><div><strong>{entry.name}</strong><p>{[entry.role,entry.course].filter(Boolean).join(" · ")}</p></div>{entry.sourceUrl ? <a href={entry.sourceUrl} target="_blank" rel="noreferrer">Read original story</a> : null}</article>)}</div>}
        </div>
      </section>

      <section className="pe-royal-band" aria-labelledby="stories-dossiers-title">
        <div className="cat-rail">
          <p className="pe-royal-eyebrow">SKYLENT INSTITUTE OF APPLIED LEARNING · PUBLIC EVIDENCE REGISTRY PREVIEW</p>
          <h2 id="stories-dossiers-title" style={{ color: "#0F172A", fontSize: "clamp(26px, 3vw, 36px)", margin: "8px 0 10px", fontFamily: "var(--font-display)" }}>
            Examples of applied learning work.
          </h2>
          <p style={{ color: "#334155", maxWidth: 780, margin: "0 0 14px", fontSize: 15, lineHeight: 1.6 }}>
            These are <strong>illustrative case examples and a proposed fieldwork model</strong>. They are not issued credentials, verified assessments, partner commitments or learner outcomes.
          </p>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 14px", borderRadius: 999, background: "#F5F3FF", border: "1px solid rgba(196, 184, 255, 0.45)", color: "#5142B5", fontSize: 11.5, fontFamily: "var(--font-mono)", fontWeight: 700, marginBottom: 8 }}>
             DISCLOSURE: ILLUSTRATIVE BENCHMARK PREVIEWS · NOT PUBLISHED GRADUATE OUTCOME CLAIMS
          </div>
          <div className="pe-royal-grid">
            <article className="pe-royal-card">
              <span className="pe-royal-badge">ILLUSTRATIVE SQL CASE</span>
              <h3 style={{ margin: 0, fontSize: 18.5, color: "#0F172A" }}>Env A · Retail Sales Commerce Revenue Leakage Audit</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "#334155", lineHeight: 1.55 }}>
                <strong>5-Dimension Rubric:</strong>Execution (30%) + Judgement (20%) + V1→V2 Revision (20%).<br />
                <strong>Sample V1 → V2 Revision:</strong>Excluded returned orders and tiered discount rows before computing Q3 gross margin.
              </p>
              <Link to="/verify" style={{ marginTop: "auto", color: "#5142B5", fontWeight: 700, fontSize: 13.5, textDecoration: "none" }}>
                Look up an issued certificate →
              </Link>
            </article>
            <article className="pe-royal-card">
              <span className="pe-royal-badge">ILLUSTRATIVE PRODUCT CASE</span>
              <h3 style={{ margin: 0, fontSize: 18.5, color: "#0F172A" }}>Env A · Operations Inbox SaaS Incident Triage &amp; PRD</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "#334155", lineHeight: 1.55 }}>
                <strong>5-Dimension Rubric:</strong>Oral Defence (15%) + Stakeholder Trade-Off Judgement (20%).<br />
                <strong>Sample V1 → V2 Revision:</strong>Scoped out custom SSO to protect the 2-engineer reliability sprint constraint.
              </p>
              <Link to="/verify" style={{ marginTop: "auto", color: "#5142B5", fontWeight: 700, fontSize: 13.5, textDecoration: "none" }}>
                Look up an issued certificate →
              </Link>
            </article>
            <article className="pe-royal-card">
              <span className="pe-royal-badge">FIELDWORK · PROPOSED MODEL</span>
              <h3 style={{ margin: 0, fontSize: 18.5, color: "#0F172A" }}>Env B · Skylent Work Assignment Exchange (MSME &amp; Startup Fieldwork)</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "#334155", lineHeight: 1.55 }}>
                <strong>Proposed model:</strong> Participating organisations could submit scoped problems for supervised learner work. Availability depends on approved partnerships and programme terms.
              </p>
              <Link to="/universities" style={{ marginTop: "auto", color: "#34d399", fontWeight: 700, fontSize: 13.5, textDecoration: "none" }}>
                Explore Institutional &amp; Fieldwork Model →
              </Link>
            </article>
          </div>
        </div>
      </section>

      <nav className="pe-inkbar" aria-label="Stories sections">
        <div className="cat-rail pe-inkbar-inner">
          <a href="#published-stories">Learner stories</a>
          <a href="#work">Work</a>
          <a href="#status">Currently</a>
          <a href="#learning">Evidence</a>
        </div>
      </nav>

      <section
        className="pe-section is-warm"
        id="work"
        aria-labelledby="stories-work-title"
      >
        <div className="cat-rail">
          <p className="pe-kicker">Editorial</p>
          <h2 id="stories-work-title" className="is-quiet">
            The work comes first.
          </h2>
          <p className="pe-lead">
            Skylent is documenting how learning becomes work you can show:
            written lessons, practice, projects, and evidence in Career Portfolio. A
            story here will be a reviewed account of that work — never a
            fabricated outcome.
          </p>
          <p className="pe-note">
            Editorial writing that is not a learner story lives on the{" "}
            <Link to="/blog">blog</Link>.
          </p>
          <LearnFlow steps={WORK_STEPS} />
        </div>
      </section>

      <section
        className="pe-section is-paper is-void"
        id="status"
        aria-labelledby="stories-status-title"
      >
        <div className="cat-rail">
          <h2 id="stories-status-title" className="pe-display">Check an issued credential</h2>
          <p className="pe-lead">Enter the code printed on a Skylent certificate to look up its record.</p>
          <Link to="/verify">Verify a certificate →</Link>
          <ol className="pe-map is-follow">
            {DOCUMENTING.map((item, index) => (
              <li className="pe-map-item" key={item.label}>
                <div className="pe-map-row is-static">
                  <em>{String(index + 1).padStart(2, "0")}</em>
                  <div>
                    <strong>{item.label}</strong>
                    <span>{item.desc}</span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        className="pe-section is-soft"
        id="learning"
        aria-labelledby="stories-evidence-title"
      >
        <div className="cat-rail">
          <p className="pe-kicker">Product evidence</p>
          <h2 id="stories-evidence-title" className="is-quiet">
            The work first. The story later.
          </h2>
          <p className="pe-lead">
            These prepared examples illustrate SQL practice and written product case work. They are not individual learner records.
          </p>

          {live.length >0 ? (
            <div className="pe-specimens">
              {harbor ? (
                <div>
                  <HarborDeskWorkspace
                    compact
                    meta="harbor-desk-case.md · 4 interviews"
                  />
                  <div className="pe-attr">
                    <p>
                      {harbor.courseTitle || harbor.title}
                      <br />
                      <Link to={harbor.href}>Explore programme →</Link>
                    </p>
                  </div>
                </div>
              ) : null}
              {northwind ? (
                <div>
                  <NorthwindWorkspace compact />
                  <div className="pe-attr">
                    <p>
                      {northwind.courseTitle || northwind.title}
                      <br />
                      <Link to={northwind.href}>Explore programme →</Link>
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="pe-note">
              Live programme workspaces will appear here when the catalogue has
              authored programmes.
            </p>
          )}

          <p className="pe-kicker is-spaced">
            Career Portfolio — how verified work becomes a job application
          </p>
          <ul className="pe-plain">
            {CAREER_OS_IA.map((item) => (
              <li key={item.to}>
                <strong>{item.label}.</strong> {item.sub}
              </li>
            ))}
          </ul>
          <p className="pe-actions">
            <Link className="pe-cta-ghost" to="/career-os">
              Explore Career Portfolio
            </Link>
            <Link className="pe-cta-ghost" to="/institutions">
              For institutions
            </Link>
          </p>
        </div>
      </section>

      <section className="pe-close" aria-labelledby="stories-close-title">
        <div className="cat-rail">
          <p className="pe-kicker">Explore Skylent</p>
          <h2 id="stories-close-title">
            See the product stories will document.
          </h2>
          <p className="pe-lead">
            Programmes and courses are the live learning surfaces. Open them
            while verified stories are prepared.
          </p>
          <p className="pe-actions">
            <Link className="pe-cta" to="/programs">
              Explore programmes
              <span className="pe-cta-arrow" aria-hidden="true">
                →
              </span>
            </Link>
            <Link className="pe-cta-ghost" to="/verify">
              Verify graduate credentials
            </Link>
          </p>
        </div>
      </section>
    </PublicEditorialShell>
  )
}
