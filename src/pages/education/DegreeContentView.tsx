import { useEffect } from "react"
import type { Degree } from "../../lib/degrees"
import { degreeLevelName, deliveryModeLabel } from "../../lib/degrees"
import { ApprovedDegreeHero, degreeSectionLabel } from "./ApprovedDegreeHero"
import { DegreeEnquiry } from "./DegreeEnquiry"
import { DegreeShell } from "./DegreeParts"
import "./DegreeContent.css"

function EmptyDetail({ children }: { children: string }) {
  return <p className="dg-content-empty">{children}</p>
}
function List({ values }: { values: string[] }) {
  return <ul className="dg-content-list">{values.map((value, index) => <li key={index}>{value}</li>)}</ul>
}

export default function DegreeContentView({ degree }: { degree: Degree }) {
  useEffect(() => { document.title = degree.title + " · Skylent" }, [degree.title])
  const stages = degree.curriculum ?? []
  const outcomes = degree.content?.outcomes ?? []
  const skills = degree.skills ?? []
  const roles = degree.careerRoles ?? []
  const facts = [
    { label: "Level", value: degreeLevelName(degree.level) },
    { label: "Delivery", value: deliveryModeLabel(degree.deliveryMode) },
    { label: "Discipline", value: degree.discipline },
    { label: "Duration", value: degree.duration },
    { label: "Institution", value: degree.institution?.name },
  ].filter(row => row.value)
  const admissions = [
    { label: "Eligibility", value: degree.eligibility },
    { label: "Intake", value: degree.intake },
    { label: "Tuition fee", value: degree.tuitionFee },
    { label: "Awarding body", value: degree.institution?.awardingBody },
    { label: "Location", value: degree.location ? [degree.location.city, degree.location.country].filter(Boolean).join(", ") : undefined },
  ].filter(row => row.value)

  return (
    <DegreeShell>
      <ApprovedDegreeHero degree={degree} />
      <div className="dg-content-wrap dg-content-body">
        <section id="overview" className="dg-overview-grid" aria-labelledby="degree-overview-title">
          <article className="dg-content-card">
            <p className="dg-content-kicker">The programme</p>
            <h2 id="degree-overview-title">{degreeSectionLabel(degree, "overview")}</h2>
            {degree.content?.overview || degree.description
              ? <p className="dg-preserve-lines">{degree.content?.overview || degree.description}</p>
              : <EmptyDetail>A detailed programme overview will appear here when it is published.</EmptyDetail>}
            <dl className="dg-content-facts">{facts.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>
          </article>
          <article className="dg-content-card">
            <p className="dg-content-kicker">What you study</p>
            <h2>Curriculum highlights</h2>
            {stages.length ? <ol className="dg-stage-highlights">{stages.slice(0, 4).map((stage, index) => (
              <li key={index}><span>{String(index + 1).padStart(2, "0")}</span><div><b>{stage.label}</b><p>{stage.subjects.slice(0, 2).join(" · ")}</p></div></li>
            ))}</ol> : <EmptyDetail>The curriculum has not been published for this listing yet.</EmptyDetail>}
            <a className="dg-content-link" href="#curriculum">View curriculum <span aria-hidden="true">→</span></a>
          </article>
          <article className="dg-content-card dg-content-card--lavender">
            <p className="dg-content-kicker">Your learning</p>
            <h2>Skills &amp; outcomes</h2>
            {outcomes.length || skills.length
              ? <List values={(outcomes.length ? outcomes : skills).slice(0, 4)} />
              : <EmptyDetail>Learning outcomes will be listed once they are confirmed.</EmptyDetail>}
            <a className="dg-content-link" href="#outcomes">Explore outcomes <span aria-hidden="true">→</span></a>
          </article>
        </section>

        <section id="curriculum" className="dg-detail-section" aria-labelledby="degree-curriculum-title">
          <div className="dg-section-heading"><div><p className="dg-content-kicker">Learning journey</p><h2 id="degree-curriculum-title">{degreeSectionLabel(degree, "curriculum")}</h2></div>
            {degree.content?.brochureUrl ? <a className="dg-content-link" href={degree.content.brochureUrl} target="_blank" rel="noopener noreferrer">{degree.content.brochureLabel || "View brochure"} ↗</a> : null}
          </div>
          {stages.length ? <div className="dg-curriculum-list">{stages.map((stage, index) => (
            <details key={index} open={index === 0}>
              <summary><span className="dg-stage-number">{String(index + 1).padStart(2, "0")}</span><span>{stage.label}</span><span className="dg-stage-toggle" aria-hidden="true">+</span></summary>
              <div className="dg-stage-content"><List values={stage.subjects} />{stage.teaching ? <p className="dg-stage-teaching">{stage.teaching}</p> : null}</div>
            </details>
          ))}</div> : <div className="dg-content-card"><EmptyDetail>The detailed curriculum is not published yet. Send an enquiry for information about this pathway.</EmptyDetail><a className="dg-content-link" href="#ask">Ask about the curriculum →</a></div>}
        </section>

        <section id="outcomes" className="dg-detail-section" aria-labelledby="degree-outcomes-title">
          <div className="dg-section-heading"><div><p className="dg-content-kicker">Where learning leads</p><h2 id="degree-outcomes-title">{degreeSectionLabel(degree, "outcomes")}</h2></div></div>
          <div className="dg-outcomes-grid">
            <article className="dg-content-card"><h3>Learning outcomes</h3>{outcomes.length ? <List values={outcomes} /> : <EmptyDetail>Detailed outcomes are not published yet.</EmptyDetail>}
              {skills.length ? <><h3 className="dg-spaced-heading">Skills you will develop</h3><ul className="dg-skill-tags">{skills.map(skill => <li key={skill}>{skill}</li>)}</ul></> : null}
            </article>
            <article className="dg-content-card"><h3>Career pathways</h3>{roles.length ? <List values={roles} /> : <EmptyDetail>Career pathways will appear here when published.</EmptyDetail>}</article>
          </div>
        </section>

        <section id="admissions" className="dg-detail-section dg-admissions" aria-labelledby="degree-admissions-title">
          <div className="dg-section-heading"><div><p className="dg-content-kicker">Plan your next step</p><h2 id="degree-admissions-title">{degreeSectionLabel(degree, "admissions")}</h2></div></div>
          <div className="dg-content-card">
            {degree.sample ? <p className="dg-planned-note">This is a proposed pathway. The institution, intake and final academic details are subject to confirmation.</p> : null}
            {degree.content?.admissions ? <p className="dg-preserve-lines">{degree.content.admissions}</p> : null}
            {!degree.institution?.awardingBody ? <p className="dg-content-empty">The degree-awarding body has not been published yet.</p> : null}
            {admissions.length ? <dl className="dg-content-facts dg-admissions-facts">{admissions.map(row => <div key={row.label}><dt>{row.label}</dt><dd className="dg-preserve-lines">{row.value}</dd></div>)}</dl> : <EmptyDetail>Fees, entry requirements and intake dates have not been published yet.</EmptyDetail>}
            <a className="dg-ref-button dg-ref-button--primary" href="#ask">{degree.content?.enquiryLabel || "Ask about this degree"} →</a>
          </div>
        </section>
      </div>
      <DegreeEnquiry degree={degree} index="05" ruled />
    </DegreeShell>
  )
}
