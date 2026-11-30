/**
 * HomePage - Proof-First Skylent Homepage (v143.2)
 * 1. Product-led hero and lab preview
 * 2. Career Tracks & Transparent Paths (What you can learn + Pricing)
 * 3. Inside the Learning Workspace (How you learn + Login Gate)
 * 4. Clean CTA + Legit Footer
 */
import { useEffect } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { PageShell } from "@/components/shared"
import { homeCataloguePhase } from "@/lib/catalogue-availability"
import { useCatalogPrograms } from "@/hooks/useCatalog"
import {
  confirmedOpenTitles,
  HomeClosing,
  HomeElixirFlywheel,
  HomeHero,
  HomeProgrammes,
} from "./home/Repolish"
import "./HomePage.v2.css"
import "./HomeRepolish.css"
import "./HomeProductHero.css"
import degreeUgImg from "@/assets/site/home/hero-classroom-960.webp"
import degreePgImg from "@/assets/site/home/degree-management-960.webp"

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

  
  useEffect(() => {
    if (typeof window === "undefined") return
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const sections = Array.from(document.querySelectorAll(".site-light section:not(.hx-product-hero)"))
    if (!sections.length) return
    if (reduce || !("IntersectionObserver" in window)) {
      sections.forEach((el) => el.classList.add("hx-scroll-fade", "is-visible"))
      return
    }
    sections.forEach((el) => el.classList.add("hx-scroll-fade"))
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible")
            io.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -36px 0px" }
    )
    sections.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  return (
    <PageShell aurora={false}>
      <div className="site-light hm-page hx-page hx-page--home" style={{ background: "#ffffff" }}>
        {/* Section 1: Product-led hero */}
        <HomeHero
          catalogue={catalogue}
          openTitles={catalogue === "confirmed" ? confirmedOpenTitles(catalog.data ?? []) : []}
        />

        {/* Section 2: Transparent Paths + Career Track Cards (FIRST, so users see what they can learn) */}
        <section
          style={{
            background: "#fafaf8",
            borderTop: "1px solid #e2e8f0",
            borderBottom: "1px solid #e2e8f0",
            paddingTop: "clamp(20px, 2.5vw, 28px)",
            paddingBottom: "clamp(20px, 3vw, 32px)",
          }}
        >
          <HomeProgrammes
            programmes={catalog.data ?? []}
            loading={catalogue === "loading"}
            confirmed={true}
            onRetry={() => void catalog.reload()}
          />
        </section>

        <section className="sky-container" aria-labelledby="home-practice-title" style={{ paddingBlock: "2rem" }}>
          <h2 id="home-practice-title" className="hx-h2 hx-h2--sm">What changes when you exclude returns?</h2>
          <p>Compare two queries on the Northwind practice dataset. Check the difference, then edit the SQL yourself.</p>
          <Link className="sk-btn sk-btn-secondary" to="/labs/northwind?task=returns">Work through the SQL case</Link>
          <Link className="sk-btn" to="/verify">Verify an issued certificate</Link>
        </section>

        <section
          className="sky-container"
          aria-labelledby="home-campus-title"
          style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "16px 24px", paddingBlock: "clamp(28px, 5vw, 56px)" }}
        >
          <div>
            <h2 id="home-campus-title" className="hx-h2 hx-h2--sm">Practical learning for your department.</h2>
            <p>Explore the Campus Lab Pack or open your college workspace to review enrolments.</p>
          </div>
          <Link className="sk-btn sk-btn-secondary" to="/institutions">For Colleges</Link>
        </section>

        <HomeElixirFlywheel />

        {/* Visual Degree Pathways Band (UG & PG) */}
        <section
          aria-label="Degree pathways"
          style={{
            background: "#ffffff",
            borderBottom: "1px solid #e2e8f0",
            padding: "clamp(40px, 5vw, 64px) 0",
          }}
        >
          <div className="sky-container">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12, marginBottom: 24 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#5142b5", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 6 }}>
                  UNIVERSITY DEGREE PATHWAYS
                </div>
                <h2 style={{ margin: 0, fontFamily: "var(--font-display, inherit)", fontSize: "clamp(24px, 3vw, 34px)", fontWeight: 700, color: "#0f172a", letterSpacing: "-0.02em" }}>
                  Online &amp; Campus Degrees (Sem 1–8)
                </h2>
              </div>
              <Link to="/education" style={{ fontSize: 14, fontWeight: 600, color: "#5142b5", textDecoration: "none" }}>
                Explore all degrees →
              </Link>
            </div>
            <div className="hx-deg-grid">
              <Link to="/education?level=ug" className="hx-deg-card">
                <div className="hx-deg-card__media">
                  <img src={degreeUgImg} alt="Undergraduate degree pathways" loading="lazy" />
                  <span className="hx-deg-card__pill">BCA &middot; BBA &middot; B.Sc &middot; B.Tech</span>
                </div>
                <div className="hx-deg-card__body">
                  <div className="hx-deg-card__eyebrow">UNDERGRADUATE (UG) &middot; 3–4 YEARS</div>
                  <h3>Undergraduate Degree Pathways</h3>
                  <p>Semester-wise university curriculum paired with practical SkyLab projects &amp; verified portfolio tracking.</p>
                  <span className="hx-deg-card__cta">Explore UG degrees →</span>
                </div>
              </Link>
              <Link to="/education?level=pg" className="hx-deg-card">
                <div className="hx-deg-card__media">
                  <img src={degreePgImg} alt="Postgraduate degree pathways" loading="lazy" />
                  <span className="hx-deg-card__pill">MCA &middot; MBA &middot; M.Sc</span>
                </div>
                <div className="hx-deg-card__body">
                  <div className="hx-deg-card__eyebrow">POSTGRADUATE (PG) &middot; 2 YEARS</div>
                  <h3>Postgraduate Specialisations</h3>
                  <p>Designed for graduates and working professionals with applied capstones and executive case studies.</p>
                  <span className="hx-deg-card__cta">Explore PG degrees →</span>
                </div>
              </Link>
            </div>
          </div>
        </section>

        {/* Section 4: Clean Final CTA */}
        <HomeClosing />
      </div>
    </PageShell>
  )
}
