import { lazy, useEffect } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { FoundingHome } from "./founding/FoundingLaunch"

const HomeDirectionPreview = import.meta.env.DEV ? lazy(() => import("./home/HomeDirectionPreview")) : null

/** Signed-in visitors open their portal unless they request the public view. */
export default function EditorialHomePage() {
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

  return HomeDirectionPreview && import.meta.env.VITE_SKYLENT_TEAL_HOME_TEST === "1"
    ? <HomeDirectionPreview production />
    : <FoundingHome />
}
