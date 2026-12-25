import { CourseShowcase } from "./founding/Showcase"
import "./founding/FoundingLaunch.css"
import { useEffect, useState } from "react"
import { Link, Navigate, useLocation, useParams, useSearchParams } from "react-router-dom"
import { PageShell } from "../components/shared"
import { ProgrammeMessage, ProgrammeSkeleton } from "../components/programme/ProgrammeStates"
import CatalogueNotice from "../components/programme/CatalogueNotice"
import PublicLearningDetail from "../components/programme/PublicLearningDetail"
import { isAuthoredCourse } from "../lib/catalog-maturity"
import { useCatalogCourse } from "../hooks/useCatalog"

export default function CourseDetailPage() {
  const { slug } = useParams()
  return <PageShell aurora={false}><CourseDetailContent key={slug} slug={slug} /></PageShell>
}

export function CourseDetailContent({ slug, preview = false }: { slug?: string; preview?: boolean }) {
  const catalog = useCatalogCourse(slug, preview)
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const [enrollOpen, setEnrollOpen] = useState(false)
  useEffect(() => {
    if (!preview && catalog.data?.title) document.title = `${catalog.data.title} · Skylent`
  }, [catalog.data?.title, preview])

  if (catalog.loading) return <ProgrammeSkeleton />
  if (catalog.error) return <ProgrammeMessage alert title="This course could not be loaded." actions={<><button className="sk-btn sk-btn-primary" type="button" onClick={() => void catalog.reload()}>Try again</button><Link className="sk-btn sk-btn-secondary" to="/programmes">Back to courses</Link></>}>The catalogue request failed. Please try again.</ProgrammeMessage>
  const course = catalog.data
  if (!course) return <ProgrammeMessage title="This course is not in the catalogue." actions={<Link className="sk-btn sk-btn-primary" to="/programmes">Browse courses</Link>}>It may have been renamed, withdrawn or not yet published.</ProgrammeMessage>

  const confirmed = !catalog.offline
  // Keep the existing legacy-course eligibility fallback, but an explicit API decision wins.
  const enrollable = confirmed && (course.enrollable ?? isAuthoredCourse(course.slug))
  // The Builder storefront owns batch binding, including draft waitlists. Do not
  // request a standalone quote for a paid Builder course reached by an old link.
  if (confirmed && !preview && course.authoredInApp && course.price > 0 &&
      !isAuthoredCourse(course.slug) && location.pathname.startsWith("/course/")) {
    return <Navigate replace to={"/programmes/" + encodeURIComponent(course.slug) + location.search + location.hash}/>
  }
  const payment = searchParams.get("payment")

  return <>
    {!confirmed ? <CatalogueNotice what="This course" onRetry={() => void catalog.reload()} /> : null}
    {payment === "failed" || payment === "cancelled" ? <div className="pld-payment-notice" role="status">Checkout was not completed. Review your payment status before trying again. <Link to="/dashboard/student">Open your dashboard</Link></div> : null}
    <PublicLearningDetail
      record={{ kind: "course", slug: course.slug, title: course.title, description: course.desc.replace(/Catalogue listing\s*—\s*thinner than Data Analytics\.?/i,"").trim(), longDescription: course.longDesc, category: course.category, coverUrl: course.coverUrl, level: course.level, duration: course.duration, format: course.mode, outcomes: course.outcomes, audience: course.forWhom, curriculum: course.curriculum }}
      confirmed={confirmed} canEnrol={enrollable}
      availability={enrollable ? "Open for enrolment." : "Enrolment is not open for this course. You can explore its published outline."}
      waitlist={preview ? undefined : () => setEnrollOpen(true)}
      enrolTo={`/checkout?${new URLSearchParams({ kind: "course", slug: course.slug })}`}
    />
    {!preview && <CourseShowcase slug={course.slug} title={course.title} waitlist={enrollOpen} close={() => setEnrollOpen(false)}/>}
  </>
}
