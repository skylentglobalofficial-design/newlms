import { useState } from "react"
import { VisitorEnquiry } from "@/components/VisitorEnquiry"
import { Dialog } from "./PortalPreviews"
import { Link } from "react-router-dom"
import { siteMedia } from "@/config/site-media"
import { whatsappUrl } from "@/components/CareerPublicChrome"
import { PortalShell } from "./PublicCatalogue"
import { Photo } from "./CourseMedia"
import "./CourseStudio.css"

export default function Degrees() {
  const [updates, setUpdates] = useState(false)
  const [campus, setCampus] = useState(false)
  return (
    <PortalShell>
      <section className="degree-intro">
        <div className="portal-width portal-split">
          <div>
            <span className="programme-badge">Planned / Admissions Opening Soon</span>
            <h1>
              Degree <em>pathways.</em>
            </h1>
            <p>
              Explore how a degree could combine academic study with practical projects. Skylent provides skills
              training. Only a recognised partner institution can admit students, award a degree or approve credit.
            </p>
            <p>
              Partner names, fees, delivery mode and admission dates are unconfirmed. Applications and payments are
              closed.
            </p>
            <div className="portal-actions">
              <button type="button" className="portal-button" onClick={() => setUpdates(true)}>Degree Updates Waitlist →</button>
              <a
                className="portal-button secondary"
                href={whatsappUrl("Please send me updates on planned degree pathways.")}
              >
                Ask on WhatsApp ↗
              </a>
              <Link className="portal-button secondary" to="/courses">
                Browse skills →
              </Link>
            </div>
          </div>
          <Photo src={siteMedia.degrees} eager alt="Illustrative university campus" />
        </div>
      </section>
      <section className="stone">
        <div className="portal-width portal-split">
          <div>
            <p className="portal-label">Before you apply</p>
            <h2>Eligibility</h2>
            <h3>Undergraduate</h3>
            <p>
              Plan for Class 12 or an equivalent qualification. Specific subjects and minimum marks depend on the
              institution.
            </p>
            <h3>Postgraduate</h3>
            <p>
              Plan for a recognised bachelor’s degree. The institution will confirm prerequisites and any entrance
              test.
            </p>
          </div>
          <div>
            <p className="portal-label">Illustrative structure</p>
            <h2>Semester by semester</h2>
            <ol className="degree-plan">
              {[
                ["Opening semesters", "Build foundations through taught modules and guided lab work."],
                ["Middle semesters", "Choose electives and tackle team projects with feedback."],
                ["Final semester", "Complete a capstone and present the work for assessment."],
              ].map(([name, detail]) => (
                <li key={name}>
                  <strong>{name}</strong>
                  <p>{detail}</p>
                </li>
              ))}
            </ol>
            <p>The number of semesters and the credit structure will depend on the approved programme.</p>
          </div>
        </div>
      </section>
      {updates && <Dialog title="Degree Updates Waitlist" close={() => setUpdates(false)}>
        <p>Receive news about planned pathways. This is an interest list only. Admissions remain closed.</p>
        <label className="degree-interest">I’m enquiring as
          <select value={campus ? "college" : "student"} onChange={e => setCampus(e.target.value === "college")}>
            <option value="student">A student</option>
            <option value="college">A college representative</option>
          </select>
        </label>
        <VisitorEnquiry key={String(campus)} campus={campus} waitlist
          interest={"Degree updates · " + (campus ? "College" : "Student")} />
      </Dialog>}
    </PortalShell>
  )
}
