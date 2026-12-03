import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { EnrollmentModal, PageShell } from "../components/shared"
import ProfessionalProgrammeTemplate from "../components/programme/ProfessionalProgrammeTemplate"
import ProgrammeListing from "../components/programme/ProgrammeListing"
import { ProgrammeMessage, ProgrammeSkeleton } from "../components/programme/ProgrammeStates"
import CatalogueNotice, { STATUS_NOT_CONFIRMED } from "../components/programme/CatalogueNotice"
import { authoredProgrammeContent } from "../components/programme/programme-content"
import { programmeTruth } from "../components/programme/programme-truth"
import { programs } from "../data"
import { type CatalogEnrollmentStatus } from "../lib/catalog-api"
import { programmeAfterEnrolCopy, programmePublicView, type LinkedLearning } from "../lib/catalog-maturity"
import { useCatalogProgram } from "../hooks/useCatalog"

export default function ProgramPage() {
  const { slug: paramSlug } = useParams()
  const slug = paramSlug || (typeof window !== "undefined" ? window.location.pathname.split("/").filter(Boolean).pop() : undefined)
  return (
    <PageShell aurora={false}>
      <ProgramDetailContent key={slug} slug={slug} />
    </PageShell>
  )
}

export function ProgramDetailContent({ slug, preview = false }: { slug?: string; preview?: boolean }) {
  const catalog = useCatalogProgram(slug, preview)
  const [enrollOpen, setEnrollOpen] = useState(false)
  useEffect(() => {
    const name = catalog.data?.name
    if (!preview && name) document.title = `${name} · Skylent`
  }, [catalog.data, preview])

  if (catalog.loading) {
    return (
      <div className="site-light">
        <ProgrammeSkeleton />
      </div>
    )
  }

  if (catalog.error) {
    return (
      <div className="site-light">
        <ProgrammeMessage
          alert
          title="This programme could not be loaded."
          actions={
            <>
              <button type="button" className="sk-btn sk-btn-primary" onClick={() => { void catalog.reload() }}>
                Try again
              </button>
              <Link className="sk-btn sk-btn-secondary" to="/programmes">
                Back to programmes
              </Link>
            </>
          }
        >
          The catalogue request failed. That is a problem on our side, not a missing programme.
        </ProgrammeMessage>
      </div>
    )
  }

  const program = catalog.data
  if (!program) {
    return (
      <div className="site-light">
        <ProgrammeMessage
          title="This programme is not in the catalogue."
          actions={
            <Link className="sk-btn sk-btn-primary" to="/programmes">
              Back to programmes
            </Link>
          }
        >
          Nothing is published at this address. It may have been renamed or withdrawn.
        </ProgrammeMessage>
      </div>
    )
  }

  // Enrolment decision: unchanged. The API must say OPEN, link a course, and one linked course must be authored.
  const authoredRecord = programs.find((item) => item.slug === program.slug)
  const overlayView = authoredRecord ? programmePublicView(authoredRecord) : null
  const truth = programmeTruth(program)
  const { linked, comingLater, enrollable } = truth
  const maturity = comingLater ? "coming_later" as const : "listing" as const
  const enrolSummary = programmeAfterEnrolCopy({ maturity, linked })
  const authoredLinked = linked.filter((item) => item.authored)
  const cta = program.slug === "sql-certificate"
    ? "Try the SQL lab"
    : comingLater
    ? "Coming later"
    : enrollable
      ? authoredLinked.length > 0 && authoredLinked.length === linked.length
        ? overlayView?.ctaLabel ?? "Start this programme"
        : overlayView?.ctaLabel ?? "Open linked course"
      : "Enrolment unavailable"

  // Published record shown because the API is unreachable: nothing is claimed as open and enrolment is paused.
  const confirmed = !catalog.offline
  const afterEnrol = confirmed
    ? enrolSummary
    : `${STATUS_NOT_CONFIRMED}. Enrolment is paused until the catalogue can be checked. ${enrolSummary}`

  function openEnrol() {
    if (!confirmed || comingLater || !enrollable) return
    if (!truth.authored && !truth.enrollable) return
    setEnrollOpen(true)
  }

  // The authored template needs the programme's own material and the API link to its course.
  const content = authoredProgrammeContent(program.slug)
  const authored = content && truth.authored && program.linkedCourseSlugs.includes(content.courseSlug) ? content : null

  if (!truth.authored) {
    const sql = program.slug === "sql-certificate"
    return (
      <div className="site-light">
        <ProgrammeMessage title={program.name} actions={
          <>
            {sql ? <Link className="sk-btn sk-btn-primary" to="/labs/sql-practice">Try the free SQL lab</Link> : null}
            <Link className="sk-btn sk-btn-secondary" to="/courses">Browse courses</Link>
          </>
        }>
          <p>{sql
            ? "Explore business SQL in the Retail Sales lab. This certificate programme has no standalone enrolment."
            : "Explore the linked learning materials below. Enrolment in this programme has not opened."}</p>
          {authoredLinked.length ? (
            <ul>{authoredLinked.map(item => <li key={item.slug}><Link to={item.to}>{item.title}</Link></li>)}</ul>
          ) : null}
        </ProgrammeMessage>
      </div>
    )
  }

  return (
    <div className="site-light">
      {confirmed ? null : <CatalogueNotice what="This programme" onRetry={() => void catalog.reload()} />}
      {authored ? (
        <ProfessionalProgrammeTemplate
          program={program}
          content={authored}
          truth={truth}
          cta={cta}
          afterEnrol={afterEnrol}
          onEnrol={openEnrol}
          confirmed={confirmed}
        />
      ) : (
        <ProgrammeListing
          program={program}
          truth={truth}
          cta={cta}
          honesty={programmeListingHonesty(program.enrollmentStatus, linked, confirmed)}
          afterEnrol={afterEnrol}
          onEnrol={openEnrol}
          confirmed={confirmed}
        />
      )}

      {enrollOpen ? (
        <EnrollmentModal
          item={{
            kind: "program",
            slug: program.slug,
            title: program.name,
            enrollmentStatus: program.enrollmentStatus ?? undefined,
            enrollable,
            linkedCourseSlugs: program.linkedCourseSlugs,
          }}
          onClose={() => setEnrollOpen(false)}
          themeId="professional"
        />
      ) : null}
    </div>
  )
}

function programmeListingHonesty(
  status: CatalogEnrollmentStatus | null,
  linked: LinkedLearning[],
  confirmed = true,
): string {
  const authored = linked.filter((item) => item.authored)
  if (!confirmed) {
    // Drawn from the published record: nothing about availability is stated as current.
    return authored.length
      ? `${STATUS_NOT_CONFIRMED}. This programme opens ${authored.map((item) => item.title).join(" and ")}, but its availability could not be checked just now, so enrolment is paused.`
      : `${STATUS_NOT_CONFIRMED}. This programme's availability could not be checked just now, so enrolment is paused.`
  }
  if (status === "coming_soon" || status === "waitlist") {
    return "Enrolment for this programme has not opened yet. No class schedule or batch has been set."
  }
  if (authored.length && linked.length === authored.length) {
    return `This pathway includes the authored 15-lesson ${authored[0].title} course in SkyLab, which is ready for immediate Recorded + SkyLab study.`
  }
  if (authored.length) {
    return `This pathway combines our authored 15-lesson ${authored.map((item) => item.title).join(" and ")} courses in SkyLab, which are ready for immediate Recorded + SkyLab study.`
  }
  if (linked.length) {
    return "The course for this programme is still being prepared, so enrolment is not open yet. You can see its outline now."
  }
  return "The courses for this programme are still being prepared."
}
