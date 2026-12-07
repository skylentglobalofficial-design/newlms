import { Fragment, useEffect } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { useDegreeCatalogue } from "@/hooks/useDegreeCatalogue"
import { useAuth } from "@/context/AuthContext"
import { PageShell } from "@/components/shared"
import { homeCataloguePhase } from "@/lib/catalogue-availability"
import { useCatalogCourses, useCatalogPrograms } from "@/hooks/useCatalog"
import { useSiteContent } from "@/hooks/useSiteContent"
import { SITE_SECTION_KEYS } from "@/lib/site-content"
import { homeRows, HomeProgrammes } from "./home/Repolish"
import { ApprovedHero, ApprovedMentors, ApprovedClosing } from "./home/ApprovedEcosystem"
import HomepageDegrees from "./home/HomepageDegrees"
import { HomeLabExplorer } from "./home/HomeLabExplorer"
import { SkyAIExperience } from "./home/SkyAIExperience"
import { HomeTestimonials } from "./home/HomeTestimonials"
import "./HomePage.v2.css"
import "./HomeRepolish.css"
import "./home/ApprovedEcosystem.css"
import "./home/HomePolish.css"

export default function HomePage() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const location = useLocation()
  const { content, loading: contentLoading } = useSiteContent()

  useEffect(() => {
    if (!ready || !user) return
    if (params.get("public") === "1" || params.get("home") === "1" || location.hash) return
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
  }, [ready, user, params, location.hash, navigate])

  const degreeCatalogue = useDegreeCatalogue()
  const catalog = useCatalogPrograms()
  const courses = useCatalogCourses()
  const catalogue = homeCataloguePhase(catalog.loading || courses.loading, catalog.offline || courses.offline)
  const rows = homeRows(catalog.data ?? [], courses.data ?? [])
  const sections = {
    courses: <HomeProgrammes rows={rows} degreeCatalogue={degreeCatalogue}
      loading={catalogue === "loading"} confirmed={catalogue === "confirmed"}
      onRetry={() => { void catalog.reload(); void courses.reload() }} />,
    degrees: <HomepageDegrees {...degreeCatalogue} />,
    skylab: <HomeLabExplorer />,
    skyai: <SkyAIExperience />,
    mentors: <ApprovedMentors />,
  }

  return (
    <PageShell aurora={false} anchorReady={!contentLoading && !catalog.loading && !courses.loading && degreeCatalogue.settled} homeAvailability={{
      courses: catalogue !== "confirmed" || rows.length > 0,
      degrees: !degreeCatalogue.settled || (!degreeCatalogue.unavailable && degreeCatalogue.degrees.length > 0),
    }}>
      <div className="site-light sk-ecosystem">
        <ApprovedHero />
        {SITE_SECTION_KEYS.filter(key => content.sections[key].visible)
          .sort((a,b) => content.sections[a].order-content.sections[b].order)
          .map(key => <Fragment key={key}>{sections[key]}</Fragment>)}
        <HomeTestimonials />
        <ApprovedClosing />
      </div>
    </PageShell>
  )
}
