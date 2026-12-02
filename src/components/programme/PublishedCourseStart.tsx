import { Link } from "react-router-dom"
import { usePublicOffer } from "../../hooks/usePublicOffer"
import type { CatalogCourseDetail } from "../../lib/catalog-api"
import { firstPublicActivity } from "../../lib/learner-discovery"

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })

export default function PublishedCourseStart({ course, confirmed }: { course: CatalogCourseDetail; confirmed: boolean }) {
  const offer = usePublicOffer("course", course.slug, confirmed && course.enrollable === true)
  const first = firstPublicActivity(course)
  const checkout = new URLSearchParams({ kind: "course", slug: course.slug })

  return (
    <section className="cat-group" aria-label="Before you enrol">
      {course.outcomes[0] && <p><strong>What you’ll be able to do</strong> {course.outcomes[0]}</p>}
      {course.forWhom[0] && <p><strong>Who it’s for</strong> {course.forWhom[0]}</p>}
      {course.duration && <p><strong>Course duration</strong> {course.duration}</p>}
      {first && <p><strong>Start in SkyLab with</strong> {first.title}{first.duration ? ` · ${first.duration}` : ""}</p>}
      <p role="status">
        {offer.status === "open" ? `Course fee ${rupees.format(offer.price)}` :
          offer.status === "loading" ? "Checking the course fee…" :
          offer.status === "closed" || (confirmed && course.enrollable === false) ? "Enrolment is closed." :
          "The current fee and availability could not be confirmed."}
      </p>
      {offer.status === "open" && <Link to={`/checkout?${checkout}`} className="cat-btn cat-btn-primary">Review enrolment</Link>}
    </section>
  )
}
