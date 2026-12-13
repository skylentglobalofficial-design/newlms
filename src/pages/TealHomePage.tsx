import { useEffect } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import HomeDirectionPreview from "./home/HomeDirectionPreview"
import { FoundingHome } from "./founding/FoundingLaunch"

/** Public home uses the reviewed teal component. Preserve the existing role redirect. */
export default function TealHomePage() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const location = useLocation()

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

  return import.meta.env.DEV && import.meta.env.VITE_SKYLENT_TEAL_HOME_TEST === "1"
    ? <HomeDirectionPreview production />
    : <FoundingHome />
}
