import { useEffect, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { EnrollmentModal, PageShell } from "../components/shared"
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
  const [enrollOpen, setEnrollOpen] = useState(false)
  useEffect(() => {
    if (!preview && catalog.data?.title) document.title = `${catalog.data.title} · Skylent`
  }, [catalog.data?.title, preview])

  if (catalog.loading) return <ProgrammeSkeleton />
  if (catalog.error) return <ProgrammeMessage alert title="This course could not be loaded." actions={<><button className="sk-btn sk-btn-primary" type="button" onClick={() => void catalog.reload()}>Try again</button><Link className="sk-btn sk-btn-secondary" to="/courses">Back to courses</Link></>}>The catalogue request failed. Please try again.</ProgrammeMessage>
  const course = catalog.data
  if (!course) return <ProgrammeMessage title="This course is not in the catalogue." actions={<Link className="sk-btn sk-btn-primary" to="/courses">Browse courses</Link>}>It may have been renamed, withdrawn or not yet published.</ProgrammeMessage>

  const confirmed = !catalog.offline
  // Keep the existing legacy-course eligibility fallback, but an explicit API decision wins.
  const enrollable = confirmed && (course.enrollable ?? isAuthoredCourse(course.slug))
  // This course has a single server-quoted offer. Checkout still re-fetches it before payment.
  const directCheckout = course.slug === "data-analytics" ||
    (course.authoredInApp === true && !isAuthoredCourse(course.slug) && course.slug !== "python-programming")
  const payment = searchParams.get("payment")
  function openEnrol() { if (enrollable && confirmed) setEnrollOpen(true) }

  return <>
    {!confirmed ? <CatalogueNotice what="This course" onRetry={() => void catalog.reload()} /> : null}
    {payment === "failed" || payment === "cancelled" ? <div className="pld-payment-notice" role="status">Checkout was not completed. Review your payment status before trying again. <Link to="/dashboard/student">Open your dashboard</Link></div> : null}
    <PublicLearningDetail
      record={{ kind: "course", slug: course.slug, title: course.title, description: course.desc, longDescription: course.longDesc, category: course.category, coverUrl: course.coverUrl, level: course.level, duration: course.duration, format: course.mode, outcomes: course.outcomes, audience: course.forWhom, curriculum: course.curriculum }}
      confirmed={confirmed} canEnrol={enrollable}
      availability={enrollable ? "Open for enrolment." : "Enrolment is not open for this course. You can explore its published outline."}
      onEnrol={openEnrol}
      enrolTo={directCheckout ? `/checkout?${new URLSearchParams({ kind: "course", slug: course.slug })}` : undefined}
    />
    {enrollOpen ? <EnrollmentModal item={{ kind: "course", slug: course.slug, title: course.title, enrollable }} onClose={() => setEnrollOpen(false)} themeId="professional" /> : null}
  </>
}
