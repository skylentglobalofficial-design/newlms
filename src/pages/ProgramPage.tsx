import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { EnrollmentModal, PageShell } from "../components/shared"
import { ProgrammeMessage, ProgrammeSkeleton } from "../components/programme/ProgrammeStates"
import CatalogueNotice from "../components/programme/CatalogueNotice"
import { programmeTruth } from "../components/programme/programme-truth"
import PublicLearningDetail from "../components/programme/PublicLearningDetail"
import { useCatalogProgram } from "../hooks/useCatalog"

export default function ProgramPage() {
  const { slug: paramSlug } = useParams()
  const slug = paramSlug || (typeof window !== "undefined" ? window.location.pathname.split("/").filter(Boolean).pop() : undefined)
  return <PageShell aurora={false}><ProgramDetailContent key={slug} slug={slug} /></PageShell>
}

export function ProgramDetailContent({ slug, preview = false }: { slug?: string; preview?: boolean }) {
  const catalog = useCatalogProgram(slug, preview)
  const [enrollOpen, setEnrollOpen] = useState(false)
  useEffect(() => {
    if (!preview && catalog.data?.name) document.title = `${catalog.data.name} · Skylent`
  }, [catalog.data?.name, preview])
  if (catalog.loading) return <ProgrammeSkeleton />
  if (catalog.error) return <ProgrammeMessage alert title="This programme could not be loaded." actions={<><button type="button" className="sk-btn sk-btn-primary" onClick={() => void catalog.reload()}>Try again</button><Link className="sk-btn sk-btn-secondary" to="/programmes">Back to courses</Link></>}>The catalogue request failed. Please try again.</ProgrammeMessage>
  const program = catalog.data
  if (!program) return <ProgrammeMessage title="This programme is not in the catalogue." actions={<Link className="sk-btn sk-btn-primary" to="/programmes">Browse courses</Link>}>It may have been renamed, withdrawn or not yet published.</ProgrammeMessage>

  const truth = programmeTruth(program)
  const confirmed = !catalog.offline
  // Preserve the existing authored-programme, linked-course and OPEN gates.
  const canEnrol = confirmed && truth.authored && truth.enrollable && !truth.comingLater
  const linkedCourses = program.linkedCourses ?? []
  const linkedCurriculum = linkedCourses.flatMap(course => course.curriculum)
  const curriculum = linkedCurriculum.length ? linkedCurriculum : program.curriculum ?? []
  const availability = canEnrol ? "Open for enrolment. Review the current offer before continuing."
    : truth.comingLater ? "Enrolment has not opened for this programme yet."
    : "Enrolment is not currently available. You can explore the published programme information."
  function openEnrol() { if (canEnrol) setEnrollOpen(true) }

  return <>
    {!confirmed ? <CatalogueNotice what="This programme" onRetry={() => void catalog.reload()} /> : null}
    <PublicLearningDetail
      record={{ kind: "program", slug: program.slug, title: program.name, description: program.desc, category: program.category, coverUrl: program.coverUrl, level: program.level, duration: program.duration, format: program.format, outcomes: program.whatYouWillLearn ?? [], audience: program.whoIsItFor ?? [], curriculum, projectCurriculum: linkedCourses.length ? linkedCourses.flatMap(course => course.curriculum) : curriculum, linkedCourses }}
      confirmed={confirmed} canEnrol={canEnrol} availability={availability} onEnrol={openEnrol}
    />
    {program.slug === "sql-certificate" ? <div className="pld-related-action"><Link to="/labs/sql-practice">Explore the free SQL practice lab →</Link></div> : null}
    {enrollOpen ? <EnrollmentModal item={{ kind: "program", slug: program.slug, title: program.name, enrollmentStatus: program.enrollmentStatus ?? undefined, enrollable: canEnrol, linkedCourseSlugs: program.linkedCourseSlugs }} onClose={() => setEnrollOpen(false)} themeId="professional" /> : null}
  </>
}
