import { Link } from "react-router-dom"
import { downloadSheets } from "./PrintSheet"
import "./CampusPlan.css"

const stages = [
  ["1-Page MoU", "Confirm the department, dates, learning goals and reporting scope."],
  ["Cohort onboarding", "Share the roster, check lab access and brief the faculty coordinator."],
  ["First SkyLab session", "Share initial attendance. The final TPO report follows both workshop days and project review."],
]
const measures = [
  ["Batch skill readiness", 74],
  ["SQL completion", 82],
  ["Lab completion", 78],
] as const
const evidence = [
  ["Placement-readiness tiers", "Independent project · Guided practice · Core skills to revisit"],
  ["Shareable project portfolio per student", "Student ID · Project link · Mentor-reviewed work · Mentor notes"],
  ["NAAC / IQAC summary", "Attendance · Lab completion · Assessment rubric · Next actions"],
]
const sample = "Sample dashboard layout · Illustrative scores only. No student records."
const timeline = "72-hour rollout after dates and scope are confirmed"
const audience = "B.Tech · BCA · MCA · MBA"

export function CampusPlan({ fee }: { fee:string }) {
  const options = [
    ["2-Day On-Campus Bootcamp", "₹0 college cost · " + fee + " optional student fee", "A working project and a department skills report."],
    ["6-Week Skill Sprint", "Credit-aligned plan", "Map weekly labs and mentor reviews to your syllabus. Credit requires college approval."],
    ["90-Day Placement Readiness Cohort", "Portfolio and interview practice", "Track practical assessments, reviewed projects and mock interviews."],
  ]
  function download() {
    downloadSheets("Campus-Proposal-and-Sample-Report", [
      { title:"Campus proposal", subtitle:audience, sections:[
        ...options.map(([title, format, outcome]) => ({title, lines:[format, outcome]})),
        { title:timeline, lines:stages.map(([title, task], i) => "Day " + (i+1) + " · " + title + " — " + task) },
        { title:"Next steps", lines:["Share your department, student count and preferred dates with ceo@skylent.live. Confirm fees and credit recognition with your institution before launch."] },
      ] },
      { title:"Sample NAAC / IQAC & TPO report", subtitle:sample, sections:[
        { title:"Department and cohort", lines:["Department ______    Reporting period ______    Batch size ______    Attendance ______"] },
        { title:"Sample skills overview", lines:measures.map(([label, value]) => label + " · " + value + "%") },
        ...evidence.map(([title, line]) => ({title, lines:[line]})),
        {title:"Coordinator review", lines:["Name ______    Date ______    Follow-up ______", "For internal documentation only. This example does not certify accreditation or placement."]},
      ] },
    ])
  }
  return <>
    <section id="campus-preview">
      <div className="portal-width">
        <p className="portal-label">For placement teams &amp; IQAC coordinators</p>
        <h2>Skylent Institutional Readiness Dashboard</h2>
        <div className="campus-report">
          <p>{sample}</p>
          <div className="campus-indicators">{measures.map(([label, value]) =>
            <div key={label}>{label}<strong>{value}%</strong><progress aria-label={label} value={value} max={100}/></div>
          )}</div>
          <dl>{evidence.map(([title, line]) => <div key={title}><dt>{title}</dt><dd>{line}</dd></div>)}</dl>
        </div>
        <button className="portal-button" type="button" onClick={download}>Download Campus Proposal &amp; Sample NAAC/TPO Report Pack ↓</button>
        <Link className="fl-text-link" to="/colleges/tpo-report">Explore department reports →</Link>
      </div>
    </section>
    <section className="stone" id="campus-programmes">
      <div className="portal-width">
        <p className="portal-label">{audience}</p>
        <h2>Choose a campus programme</h2>
        <div className="campus-options">{options.map(([title, format, outcome]) =>
          <article key={title}><h3>{title}</h3><strong>{format}</strong><p>{outcome}</p></article>
        )}</div>
        <h2>72-Hour Rollout</h2>
        <p>Once dates and scope are confirmed, here’s how the first three days work.</p>
        <ol className="campus-options" data-clear-launcher>{stages.map(([title, task],i) =>
          <li key={title}><span className="portal-label">Day {i+1}</span><h3>{title}</h3><p>{task}</p></li>
        )}</ol>
        <Link className="portal-button" to="/colleges/rollout">Plan the rollout →</Link>
      </div>
    </section>
  </>
}
