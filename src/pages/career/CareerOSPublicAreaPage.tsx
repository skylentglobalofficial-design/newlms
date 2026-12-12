import { Link, useLocation } from "react-router-dom"
import { PageShell } from "../../components/shared"
import { CareerPublicSubnav } from "../../components/product/Architecture"
import { CAREER_OS_IA } from "../../lib/product-architecture"
import "./CareerOS.css"

const AREA_PREVIEW_ITEMS: Record<
  string,
  {
    kicker: string
    headline: string
    bullets: readonly string[]
  }
> = {
  profile: {
    kicker: "Career profile",
    headline: "Describe the work you want to do and the experience you already have.",
    bullets: [
      "Record your target role and self-entered skills.",
      "Add education, experience and a resume to your profile.",
      "Target-role skill-gap analysis is in development; a profile is not a readiness score.",
    ],
  },
  projects: {
    kicker: "Projects & evidence",
    headline: "Keep work from your own learning projects as career evidence.",
    bullets: [
      "Explore the SQL sales analysis and written product case as examples of learning work.",
      "Keep eligible project records from your own course workspaces.",
      "A kept project is not automatically publicly shared or independently verified.",
    ],
  },
  jobs: {
    kicker: "Published opportunities",
    headline: "Explore roles when employers publish them.",
    bullets: [
      "Browse real listings and their published requirements.",
      "Save roles and submit applications through the employer workflow where available.",
      "Any job-specific match is separate from general career readiness. Listings and placement are not guaranteed.",
    ],
  },
  applications: {
    kicker: "Application tracking",
    headline: "Track your own submitted applications and their recorded status.",
    bullets: [
      "Review the applications associated with your account.",
      "Share only the information you explicitly choose to share.",
      "Actual employer decisions and follow-ups depend on the employer.",
    ],
  },
  interviews: {
    kicker: "Interview preparation",
    headline: "Explore the question bank and manage recorded interview rounds.",
    bullets: [
      "Practise explaining the work you have done.",
      "Review available interview questions and scheduled rounds.",
      "Practice is not a promise of an interview or a job.",
    ],
  },
  support: {
    kicker: "Career workflow support",
    headline: "Request help with the career workflow.",
    bullets: [
      "Submit a support request about your career profile or learning evidence.",
      "Review the status of your existing requests.",
      "Support availability and response timing depend on the service.",
    ],
  },
}

function areaFromPath(pathname: string) {
  const match = CAREER_OS_IA.find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))
  return match ?? null
}

function subnavId(pathname: string): string {
  return areaFromPath(pathname)?.id ?? "overview"
}

export default function CareerOSPublicAreaPage() {
  const { pathname } = useLocation()
  const area = areaFromPath(pathname)
  const navId = subnavId(pathname)

  if (!area) {
    return (
      <PageShell aurora={false}>
        <div className="cos-public-page">
          <div className="sk-rail">
            <CareerPublicSubnav current={navId} />
            <p className="cos-public-lead">This Career Portfolio destination is not recognised.</p>
            <Link to="/career-os">Back to Career Portfolio overview</Link>
          </div>
        </div>
      </PageShell>
    )
  }

  const preview = AREA_PREVIEW_ITEMS[area.id] ?? AREA_PREVIEW_ITEMS.profile

  return (
    <PageShell aurora={false}>
      <div className="cos-public-page">
        <section className="cos-public-area" aria-labelledby="cos-area-title">
          <div className="sk-rail">
            <CareerPublicSubnav current={navId} />
            <p className="cos-eyebrow">CAREER PORTFOLIO · WORKSPACE PREVIEW</p>
            <h1 id="cos-area-title">{area.label}</h1>
            <p className="cos-public-lead">{preview.headline}</p>
            <p className="cos-public-lead">This is a public preview. The signed-in Career Portfolio requires a separate entitlement; sign-in alone does not unlock it.</p>

            <div
              style={{
                marginTop: 20,
                marginBottom: 24,
                padding: "22px 24px",
                borderRadius: 14,
                border: "1px solid var(--sk-public-line)",
                background: "#ffffff",
              }}
            >
              <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--sk-public-brand)", marginBottom: 10 }}>
                {preview.kicker} · What You Build Inside {area.label}
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 10, color: "var(--sk-public-ink)", fontSize: 14.5, lineHeight: 1.55 }}>
                {preview.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>

            <div className="cos-public-actions" style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              <Link className="sk-btn sk-btn-primary" to="/login" state={{ returnTo: pathname }}>
                Sign in to open {area.label} →
              </Link>
              <Link className="sk-btn sk-btn-secondary" to="/verify">
                Verify an issued certificate
              </Link>
              <Link className="sk-btn sk-btn-secondary" to="/career-os">
                Career Portfolio Overview
              </Link>
            </div>
          </div>
        </section>
      </div>
    </PageShell>
  )
}
