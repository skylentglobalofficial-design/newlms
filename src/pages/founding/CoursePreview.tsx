import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { SkyLabPreview } from "./SkyLabPreview"
import "./CoursePreview.css"

type Project = {
  title: string
  output: ReactNode
  label: string
  summary: string
  detailLabel: string
  detail: ReactNode
  track?: string
}

// Illustrative project files only. These are not platform or learner metrics.
function SampleTable({ name, headers, rows }: { name: string; headers: string[]; rows: string[][] }) {
  return <table aria-label={name}>
    <thead><tr>{headers.map(header => <th scope="col" key={header}>{header}</th>)}</tr></thead>
    <tbody>{rows.map(row => <tr key={row[0]}>{row.map((cell, i) => <td key={headers[i]}>{cell}</td>)}</tr>)}</tbody>
  </table>
}

const product: Project = {
  title: "Harbor Desk",
  output: <SampleTable name="Delivery handover prototype" headers={["Delivery", "Owner", "Next step"]} rows={[
    ["HD-021", "Asha", "Call driver"], ["HD-022", "Ravi", "Check stock"], ["HD-023", "Mira", "Confirm ETA"],
  ]}/>,
  label: "Product decision",
  summary: "Give every delayed delivery an owner and a next step so the next shift can pick up where the last one left off.",
  detailLabel: "View acceptance criteria",
  detail: "Block handover while a delivery has no owner or next step. Keep the last update visible after a shift change.",
  track: "product-management",
}
const fullStack: Project = {
  title: "Transfer activity",
  output: <SampleTable name="Transfer API log" headers={["Time", "Request", "Result"]} rows={[
    ["10:42:08", "POST #42", "201 Created"], ["10:42:11", "Retry #42", "200 Reused"],
  ]}/>,
  label: "Two requests · One transfer",
  summary: "The first response timed out. The server recognised the retry and returned the original transfer receipt.",
  detailLabel: "Inspect the API response",
  detail: <pre>{JSON.stringify({ transferId: "TX-042", status: "saved", replayed: true }, null, 2)}</pre>,
  track: "full-stack-web",
}

// Daily order counts for the sample week, Monday to Sunday.
const dailyOrders = [146, 202, 177, 216, 194, 249, 216]
function OrderTrend() {
  const points = dailyOrders.map((orders, i) => [i * 70, 100 - (orders - 130) * .72])
  const line = points.map(([x,y]) => x + "," + y).join(" ")
  return <figure className="order-trend">
    <figcaption>
      <span>Weekly orders <strong>{dailyOrders.reduce((sum, n) => sum + n, 0).toLocaleString("en-IN")}</strong></span>
      <span>+12% vs last week</span>
    </figcaption>
    <svg role="img" aria-label={"Daily orders from Monday to Sunday, " + dailyOrders.join(", ")} viewBox="-5 0 430 108">
      <defs><linearGradient id="report-fill" x1="0" x2="0" y1="0" y2="1">
        <stop stopColor="#ac79ff" stopOpacity=".52"/><stop offset="1" stopColor="#ac79ff" stopOpacity="0"/>
      </linearGradient></defs>
      <path d="M0 18H420M0 58H420M0 98H420" stroke="#ffffff26" strokeDasharray="4 5"/>
      <polygon points={"0,106 " + line + " 420,106"} fill="url(#report-fill)"/>
      <polyline points={line} stroke="#c49cff" strokeWidth="3" strokeLinejoin="round" fill="none"/>
      {points.map(([x,y]) => <circle key={x} cx={x} cy={y} r="4" fill="#f1e8ff" stroke="#9d67f7" strokeWidth="2"/>)}
    </svg>
    <div aria-hidden="true">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(day => <span key={day}>{day}</span>)}</div>
  </figure>
}
const genAI: Project = {
  title: "Weekly sales brief",
  output: <OrderTrend/>,
  label: "AI summary · Reviewed",
  summary: "Orders rose 12%, but revenue grew just 2%. The average order value fell from ₹560 to ₹510.",
  detailLabel: "View source data",
  detail: <SampleTable name="Sales figures behind the brief" headers={["Period","Orders","Revenue"]} rows={[
    ["Last week","1,250","₹7,00,000"],["This week","1,400","₹7,14,000"],
  ]}/>,
  track: "generative-ai",
}
const python: Project = {
  title: "Payment import",
  output: <SampleTable name="Import results" headers={["Row", "Event ID", "Action"]} rows={[
    ["01", "EV-102", "Saved"], ["02", "EV-102", "Duplicate"], ["03", "EV-103", "Saved"],
  ]}/>,
  label: "Import log",
  summary: "Two payments saved. The script caught a repeated event and set it aside for review.",
  detailLabel: "View the matching rule",
  detail: "Match the provider and event ID together. A repeat payment from the same customer with a new event ID still counts.",
  track: "python-programming",
}
const dataScience: Project = {
  title: "Churn model audit",
  output: <SampleTable name="Model inputs" headers={["Feature", "At prediction", "Decision"]} rows={[
    ["Tenure", "Known", "Keep"], ["Usage", "Known", "Keep"], ["Close date", "Unknown", "Exclude"],
  ]}/>,
  label: "Model review",
  summary: "The account closing date gave away the outcome. Removing it makes the test reflect a real prediction.",
  detailLabel: "View validation plan",
  detail: "Train on January to April. Use the information available on 1 May to predict which accounts close in May, then compare with actual closures.",
  track: "data-science-ai",
}
const handover: Project = {
  title: "Project handover",
  output: <SampleTable name="Handover files" headers={["File", "Purpose"]} rows={[
    ["README.md", "Setup steps"], ["sample.csv", "Test input"], ["report.csv", "Expected result"],
  ]}/>,
  label: "Release notes",
  summary: "A teammate can set up the project, run the sample and compare the result with a known output.",
  detailLabel: "View the sample run",
  detail: "Import three orders, including one return. Check that the report counts two completed orders and lists the return separately.",
}
const portfolio: Project = {
  title: "Campus event guide",
  output: <SampleTable name="Weekly guide" headers={["Day","Event","Venue"]} rows={[
    ["Mon","Design meetup","Studio 2"], ["Wed","Robotics club","Lab 4"], ["Fri","Film screening","Main hall"],
  ]}/>,
  label: "Portfolio entry",
  summary: "Club announcements were scattered across group chats. I brought them into a weekly guide that students can scan by date.",
  detailLabel: "Read the project notes",
  detail: "I added a link to each organiser’s original announcement so students could check for last-minute changes.",
}

// A tool in the syllabus doesn't necessarily identify the course's primary lab.
export function previewFor(slug: string) {
  switch (slug) {
    case "analytics-sql":
    case "data-analytics":
    case "weekend-workshop":
    case "campus-ai-data-bootcamp":
      return { kind: "sql", href: "/labs/sql-practice" } as const
    case "product-management":
    case "product-management-foundations":
      return projectPreview(product)
    case "full-stack-engineering":
    case "full-stack-web":
      return projectPreview(fullStack)
    case "analytics-generative-ai":
    case "generative-ai":
      return projectPreview(genAI)
    case "python-programming":
      return projectPreview(python)
    case "data-science-ai":
      return projectPreview(dataScience)
    case "builder-sprint":
      return projectPreview(handover)
    case "full-career-track":
      return projectPreview(portfolio)
    default:
      return null
  }
}

const practiceNames = new Map([
  ["product-management", "delivery handover"],
  ["full-stack-web", "transfer retries"],
  ["generative-ai", "checking AI answers against sources"],
  ["python-programming", "payment imports"],
  ["data-science-ai", "churn validation"],
])

function projectPreview(sample: Project) {
  return {
    kind: "project",
    sample,
    practiceName: sample.track && practiceNames.get(sample.track),
    href: sample.track ? "/labs?track=" + sample.track + "&samples=1" : null,
  } as const
}

export function CoursePreview({ preview }: { preview: NonNullable<ReturnType<typeof previewFor>> }) {
  const { user } = useAuth()
  if (preview.kind === "sql") {
    return <div className="portal-frame portal-frame--studio">
      <SkyLabPreview/>
      <div className="portal-dock">
        <Link to={user ? "/os/labs/data-analytics/northwind?mode=sql" : preview.href}>
          <span className="lab-open-icon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m4 5 7 7-7 7m9-1h8"/></svg></span>
          <span><strong>{user ? "Open full SkyLab workspace →" : "Try SQL free →"}</strong>
            <small>{user ? "Continue in your analytics workspace" : "Run the retail sales query in SkyLab"}</small>
          </span>
        </Link>
      </div>
    </div>
  }
  const { sample, href } = preview
  return <div className="practice-case" data-clear-launcher>
    <div className="case-kicker">
      <img alt="" src="/skylent-purple-mark.svg" width="23" height="23"/>SkyLab · Sample project
    </div>
    <h2>{sample.title}</h2>
    <div className="case-output">{sample.output}</div>
    <div className="case-label">{sample.label}</div>
    <p>{sample.summary}</p>
    <details>
      <summary>{sample.detailLabel}</summary>
      <div>{sample.detail}</div>
    </details>
    {href && <Link to={href}>Separate exercise · {preview.practiceName} →</Link>}
  </div>
}
