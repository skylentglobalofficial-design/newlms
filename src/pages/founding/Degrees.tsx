import { useEffect, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { VisitorEnquiry } from "@/components/VisitorEnquiry"
import { siteMedia } from "@/config/site-media"
import { whatsappUrl } from "@/components/CareerPublicChrome"
import { PortalShell } from "./PublicCatalogue"
import { Photo } from "./CourseMedia"
import "./CourseStudio.css"
import "./Pathways.css"

const pathways = [
  ["Undergraduate", "For learners planning their next step after Class 12 or equivalent.", "Practise SQL on retail data and turn your analysis into a small application."],
  ["Postgraduate", "For graduates considering further study after a recognised bachelor’s degree.", "Plan a capstone, test a prototype and present the decisions behind it."],
]
const stages = [
  ["University study", "The partner university would admit students, set academic requirements, award credits and issue the degree."],
  ["SkyLab workspace", "You would run exercises in your browser, submit changes on GitHub and use review feedback to improve your capstone.", "/skylab"],
  ["Graduation and portfolio", "After meeting university requirements, graduate with a degree and share verifiable GitHub evidence of your own work."],
]
const questions = [
  ["Can I apply now?", "No. There is no signed university partner yet. Registering interest will not reserve a seat."],
  ["Who decides eligibility and fees?", "The university would publish entry criteria, fees, delivery mode and dates before taking applications."],
  ["Can I earn degree credit through a workshop?", "A Skylent workshop does not award academic credit. Only the university can approve credit under an agreed programme."],
  ["What can I study today?", "Explore the available skills catalogue or try the free in-browser SQL lab while you wait."],
]

export default function Degrees() {
  const [campus, setCampus] = useState(false)
  const {hash}=useLocation()
  useEffect(()=>{
    if(hash==="#updates") document.getElementById("updates")?.scrollIntoView()
  },[hash])
  return <PortalShell>
    <section className="degree-intro">
      <div className="portal-width portal-split">
        <div>
          <span className="programme-badge">Planned · Partner TBA</span>
          <h1>Degree <em>pathways.</em></h1>
          <p>Explore how a degree could combine academic study with practical projects. Skylent provides skills training. Only a recognised partner institution can admit students, award a degree or approve credit.</p>
          <p>Partner names, fees, delivery mode and admission dates are unconfirmed. Applications and payments are closed.</p>
          <div className="portal-actions degree-actions">
            <a className="portal-button" href="#updates">Register Enrolment Interest →</a>
            <a className="portal-button secondary" href={whatsappUrl("Please send me updates on planned degree pathways.")}>WhatsApp ↗</a>
            <Link className="fl-text-link" to="/programmes">Browse skills →</Link>
          </div>
        </div>
        <Photo src={siteMedia.degrees} eager alt="Illustrative campus scene with students walking between buildings"/>
      </div>
    </section>
    <section className="stone"><div className="portal-width">
      <p className="portal-label">Study options</p><h2>Planned degree pathways</h2>
      <div className="path-grid">
        {pathways.map(([name,entry,project])=><article key={name}>
          <span className="programme-badge">Planned · Partner TBA</span>
          <h3>{name}</h3><p>{entry}</p><p><strong>Example project</strong></p><p>{project}</p>
        </article>)}
      </div>
    </div></section>
    <section><div className="portal-width">
      <p className="portal-label">Proposed model</p><h2 className="path-model-heading">How Skylent + University works</h2>
      <ol className="path-grid path-stages">
        {stages.map(([title,text,preview],index)=><li key={title}>
          <span>0{index+1}</span><h3>{title}</h3><p>{text}</p>
          {preview&&<Link className="fl-text-link" to={preview}>Preview SkyLab →</Link>}
        </li>)}
      </ol>
    </div></section>
    <section className="stone" id="updates"><div className="portal-width portal-split path-enquiry">
      <div>
        <p className="portal-label">Degree updates</p><h2>Register Enrolment Interest</h2>
        <p>We’ll email you when there’s a confirmed pathway. This is an interest list only. Admissions remain closed.</p>
        <div className="fl-faq">{questions.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
      </div>
      <div className="path-form">
        <label className="degree-interest">I’m enquiring as
          <select value={campus ? "college" : "student"} onChange={e => setCampus(e.target.value === "college")}>
            <option value="student">A student</option>
            <option value="college">A college representative</option>
          </select>
        </label>
        <VisitorEnquiry key={String(campus)} campus={campus} intent="education" interest={"Degree updates · "+(campus?"College":"Student")}/>
      </div>
    </div></section>
  </PortalShell>
}
