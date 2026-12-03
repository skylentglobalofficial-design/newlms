import { Link } from "react-router-dom"
import { PageShell } from "../components/shared"
import { ArrowRight } from "../components/skylent/primitives"
import "./HomePage.v2.css"
import "./HomeRepolish.css"
import "./AboutRepolish.css"

const PRODUCTS = [
  {
    title: "Courses",
    text: "Browse the curriculum and see which courses are open for enrolment.",
    to: "/courses",
  },
  {
    title: "Browser labs",
    text: "Try the retail sales dataset. Write a SQL query and run it in your browser.",
    to: "/labs/sql-practice",
  },
  {
    title: "Campus Lab Pack",
    text: "Discuss a departmental SQL pilot, faculty review and cohort reporting with Skylent.",
    to: "/institutions",
  },
  {
    title: "Certificate verification",
    text: "Check an issued certificate and see any assessed evidence attached to the record.",
    to: "/verify",
  },
]

export default function AboutPage() {
  return (
    <PageShell aurora={false}>
      <div className="site-light hm-page hx-page abx">
        <section className="abx-hero" aria-labelledby="abx-title">
          <div className="sky-container abx-hero__split">
            <div>
              <p className="hx-eyebrow hx-eyebrow--dark">Skylent Global Pvt. Ltd. · Bhubaneswar, Odisha</p>
              <h1 id="abx-title" className="abx-h1">
                Practical learning for <em>work you can show.</em>
              </h1>
              <p className="abx-lead">
                Skylent helps students build skills through lessons, browser labs and projects. We work with colleges to bring practical tasks and faculty review into their skill programmes.
              </p>
              <div className="hx-hero__actions abx-actions">
                <Link className="sk-btn sk-btn-primary hx-btn" to="/labs/sql-practice">
                  Try the SQL lab
                </Link>
                <Link className="sk-btn sk-btn-secondary hx-btn" to="/institutions">
                  For colleges
                </Link>
              </div>
            </div>
            <figure className="abx-media">
              <img src="/images/home-workflow-study.jpg" width="1800" height="1200" alt="" />
            </figure>
          </div>
        </section>

        <section className="abx-section" aria-labelledby="abx-products">
          <div className="sky-container">
            <h2 id="abx-products" className="hx-h2 hx-h2--sm">Explore Skylent</h2>
            <ul className="abx-products">
              {PRODUCTS.map((item) => (
                <li key={item.title} className="abx-product-card">
                  <Link to={item.to}>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                    <span className="abx-product-card__arrow" aria-hidden="true"><ArrowRight /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="abx-section abx-contact" aria-labelledby="abx-contact">
          <div className="sky-container abx-contact__inner">
            <div>
              <h2 id="abx-contact" className="hx-h2 hx-h2--sm">Talk to Skylent</h2>
              <p>For course, campus pilot or verification enquiries.</p>
            </div>
            <Link className="sk-btn sk-btn-secondary hx-btn" to="/contact">Contact us</Link>
          </div>
        </section>
      </div>
    </PageShell>
  )
}
