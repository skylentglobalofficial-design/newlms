import { useEffect } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useDegreeCatalogue } from "@/hooks/useDegreeCatalogue"
import { useAuth } from "@/context/AuthContext"
import { PageShell } from "@/components/shared"
import { homeCataloguePhase } from "@/lib/catalogue-availability"
import { useCatalogCourses, useCatalogPrograms } from "@/hooks/useCatalog"
import { homeRows, HomeExploreLinks, HomeProgrammes } from "./home/Repolish"
import { ApprovedHero, ApprovedDegrees, SkyLabShowcase, SkyAIShowcase, ApprovedMentors } from "./home/ApprovedEcosystem"
import "./HomePage.v2.css"
import "./HomeRepolish.css"
import "./home/ApprovedEcosystem.css"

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
      <div className="site-light sk-ecosystem">
        <ApprovedHero />
        <HomeProgrammes rows={rows} degreeCatalogue={degreeCatalogue}
          loading={catalogue === "loading"} confirmed={catalogue === "confirmed"}
          onRetry={() => { void catalog.reload(); void courses.reload() }} />
        <HomeExploreLinks />
        <ApprovedDegrees {...degreeCatalogue} />
        <SkyLabShowcase />
        <SkyAIShowcase />
        <ApprovedMentors />
      </div>
    </PageShell>
  )
}
