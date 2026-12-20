import { useState } from "react"
import { Link } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { SkyLabPreview } from "./SkyLabPreview"
import "./CoursePreview.css"

type PracticeCase = {
  title: string
  brief: string
  question: string
  choices: [label: string, feedback: string][]
  track?: string
}

const product: PracticeCase = {
  title: "Harbor Desk",
  brief: "Store managers lose track of delayed deliveries when the next shift takes over.",
  question: "What would you test first?",
  choices: [
    ["Send more delivery alerts", "An alert tells people about a delay. How would the next shift know who is handling it?"],
    ["Give each open case an owner", "That makes the handover visible. Track how many cases still have no owner at shift change."],
  ],
  track: "product-management",
}
const fullStack: PracticeCase = {
  title: "The duplicate transfer",
  brief: "The server saves a transfer, but the response times out. The client sends the same request again.",
  question: "How would you prevent a second transfer?",
  choices: [
    ["Reuse a unique request key", "Store that key with the transfer in one transaction. A retry can then return the original result."],
    ["Disable the submit button", "That prevents a second click. A network retry can still reach the server twice."],
  ],
  track: "full-stack-web",
}
const genAI: PracticeCase = {
  title: "Check the AI report",
  brief: "The report says revenue grew 12%. The source only shows that the number of orders rose 12%.",
  question: "Which claim can you publish?",
  choices: [
    ["Revenue grew 12%", "Order values can change. You need the sales totals for both periods to check revenue growth."],
    ["Order volume grew 12%", "The source supports that claim. Cite the order counts so the reader can check the calculation."],
  ],
  track: "generative-ai",
}
const python: PracticeCase = {
  title: "Check a payment import",
  brief: "A Python script receives two copies of the same payment event. A customer can make several payments in a day.",
  question: "Which field should the script use to find a retry?",
  choices: [
    ["Customer name", "One customer can pay twice. Matching on a name could discard a genuine payment."],
    ["Provider and event ID", "The same provider sends the same event ID on a retry. Record the pair and flag repeats for review."],
  ],
  track: "python-programming",
}
const dataScience: PracticeCase = {
  title: "Test a churn model",
  brief: "A model predicts which customers will leave next month. One of its inputs is the date they closed their account.",
  question: "Would you keep that input?",
  choices: [
    ["Remove it before training", "The closing date is only known later. Evaluate the model using information available on the prediction date."],
    ["Keep it for better accuracy", "That accuracy would be misleading. The model is seeing the outcome it is meant to predict."],
  ],
  track: "data-science-ai",
}
const handover: PracticeCase = {
  title: "Project handover",
  brief: "The demo works on your laptop. A teammate needs to run it on a new machine tomorrow.",
  question: "What would you send with the code?",
  choices: [
    ["Setup steps and a test input", "Include the expected output too. Your teammate can then check the build independently."],
    ["A recording of the demo", "A recording shows the result. Add the dependencies and setup steps so someone else can reproduce it."],
  ],
}
const portfolio: PracticeCase = {
  title: "The portfolio interview",
  brief: "An interviewer opens your team project and asks what you personally contributed.",
  question: "Where would you start?",
  choices: [
    ["List the tools the team used", "Tools give context. Point to a specific change you made and explain why you made it."],
    ["Walk through one decision I made", "Show the two options you considered, your reasoning and the evidence you used to check the result."],
  ],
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
      return exercise(product)
    case "full-stack-engineering":
    case "full-stack-web":
      return exercise(fullStack)
    case "analytics-generative-ai":
    case "generative-ai":
      return exercise(genAI)
    case "python-programming":
      return exercise(python)
    case "data-science-ai":
      return exercise(dataScience)
    case "builder-sprint":
      return exercise(handover)
    case "full-career-track":
      return exercise(portfolio)
    default:
      return null
  }
}

function exercise(sample: PracticeCase) {
  return {
    kind: "exercise",
    sample,
    href: sample.track ? "/labs?track=" + sample.track + "&samples=1" : null,
  } as const
}

export function CoursePreview({ preview }: { preview: NonNullable<ReturnType<typeof previewFor>> }) {
  const { user } = useAuth()
  const [answer, setAnswer] = useState<number>()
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
    <div className="case-kicker">Practice case</div>
    <h2>{sample.title}</h2>
    <p>{sample.brief}</p>
    <fieldset>
      <legend>{sample.question}</legend>
      {sample.choices.map(([label], index) =>
        <button type="button" key={label} aria-pressed={answer === index} onClick={() => setAnswer(index)}>
          <span aria-hidden="true">{index === 0 ? "A" : "B"}</span>{label}
        </button>
      )}
    </fieldset>
    <div role="status">{answer === undefined ? "Choose an answer to see feedback." : sample.choices[answer][1]}</div>
    {href && <Link to={href}>Explore the SkyLab practice case →</Link>}
  </div>
}
