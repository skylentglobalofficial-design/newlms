import ananyaNotes from "@/assets/journey/pexels-16562722-ananya-notes.webp"
import rahulLaptop from "@/assets/journey/pexels-4307711-rahul-laptop.webp"
import rahulDesk from "@/assets/journey/pexels-4307817-rahul-desk.webp"
import ishitaForecast from "@/assets/journey/pexels-4308095-ishita-forecast.webp"
import kabirPitch from "@/assets/journey/pexels-7413908-kabir-pitch.webp"
import kabirReview from "@/assets/journey/pexels-7413922-kabir-review.webp"

export type JourneyKind = "metro" | "clinic" | "cafe" | "campaign"

export type JourneyPhoto = { src: string; alt: string; credit: string; position?: string }

export type Journey = {
  id: "ux" | "tech" | "fin" | "mkt"
  name: string
  field: string
  chip: string
  role: string
  subject: string
  kind: JourneyKind
  title: string
  project: string
  captions: readonly [string, string, string, string, string]
  goal: string
  lesson: string
  answers: readonly [string, string]
  right: 0 | 1
  why: string
  draft: string
  note: string
  change: string
  before: string
  after: string
  outcome: string
  resume: string
  tags: readonly string[]
  ask: string
  reply: string
  next: string
  photos: readonly [JourneyPhoto, JourneyPhoto]
  workspace: {
    heading: string
    tool: string
    mentor: string
    brief: string
    description: string
    buildHead: string
    switches: readonly string[]
  }
}

export const STAGES = ["Brief", "Build", "Review", "Portfolio", "Interview"] as const
export type StageIndex = 0 | 1 | 2 | 3 | 4

export const STAGE_SLUGS = ["brief", "build", "review", "portfolio", "interview"] as const

export function parseStage(value: string | null | undefined): StageIndex | null {
  if (!value) return null
  const v = value.toLowerCase()
  const bySlug = STAGE_SLUGS.indexOf(v as typeof STAGE_SLUGS[number])
  if (bySlug >= 0) return bySlug as StageIndex
  const n = Number(v)
  if (Number.isInteger(n) && n >= 1 && n <= 5) return (n - 1) as StageIndex
  if (Number.isInteger(n) && n >= 0 && n <= 4) return n as StageIndex
  return null
}

export function findJourney(value: string | null | undefined) {
  const v = value?.toLowerCase().trim()
  if (!v) return -1
  return JOURNEYS.findIndex(j => j.id === v || j.field.toLowerCase() === v || j.chip.toLowerCase() === v || j.project.toLowerCase() === v)
}

const ananya: JourneyPhoto = { src: ananyaNotes, alt: "Student reviewing her notes outdoors with a notebook", credit: "Shantanu Kumar / Pexels", position: "50% 28%" }

export const JOURNEYS: readonly Journey[] = [
  {
    id: "ux", name: "Ananya", field: "Design", chip: "Design", role: "UX designer", subject: "UX Design", kind: "metro",
    title: "A faster metro checkout", project: "Metro checkout",
    captions: ["Can Ananya simplify buying a metro ticket?", "She builds a five-step checkout.", "Her mentor spots two repeated choices.", "Ananya presents her three-step checkout.", "She defends her design in a mock interview."],
    goal: "Design a quicker way to buy a metro ticket without hiding the fare.",
    lesson: "Which choice can safely have a default?", answers: ["Passenger count, with an edit option", "The rider’s destination"], right: 0,
    why: "Default to one passenger. Keep the controls visible for groups and let the rider pick the route.",
    draft: "The first draft makes everyone confirm five choices, including ticket type and passenger count.",
    note: "Keep the defaults editable and put the fare on the last button.",
    change: "Use defaults", before: "5 steps", after: "3 steps",
    outcome: "The revised flow asks for two stations and shows the fare before confirmation. A group can still edit the ticket.",
    resume: "Designed a metro checkout with three core steps instead of five, keeping group travel and fare changes visible.",
    tags: ["Interaction design", "Prototyping", "UX writing"],
    ask: "Why remove two steps?", reply: "I made one passenger and a single ride the starting point. Riders can edit both, and the fare updates before they confirm.",
    next: "Test the editable defaults with a group travelling together.",
    photos: [ananya, ananya],
    workspace: {
      heading: "Rethink metro ticketing.", tool: "Design canvas", mentor: "Meera",
      brief: "Give regular riders a shorter checkout. Keep both choices editable for everyone else.",
      description: "Decide which questions riders can skip. Watch the ticket change as you edit.",
      buildHead: "Can you get to three steps?", switches: ["Default to a single journey", "Start with one passenger"],
    },
  },
  {
    id: "tech", name: "Rahul", field: "Technology", chip: "Tech", role: "Software engineer", subject: "Software Engineering", kind: "clinic",
    title: "One slot, one booking", project: "Clinic booking",
    captions: ["Can Rahul prevent double bookings?", "Two patients book 10:30 at the same time.", "His mentor asks what happens on two devices.", "Rahul shows the new booking rule at work.", "He explains the fix in a mock interview."],
    goal: "Keep a clinic appointment exclusive even if two patients request it together.",
    lesson: "Where should the final booking rule live?", answers: ["Only on the booking button", "In the database"], right: 1,
    why: "Each browser can show the same open slot. A single shared constraint protects every request.",
    draft: "Two requests both read 10:30 as open. Without a shared rule, both are accepted.",
    note: "Make the doctor and start time unique together. Offer another slot when a request conflicts.",
    change: "Add guard", before: "2 booked", after: "1 booked",
    outcome: "The simulation accepts the first booking and offers the second patient 11:00. A different doctor can still use 10:30.",
    resume: "Modelled concurrent clinic bookings, tested a unique slot rule and designed a fallback for conflicting appointments.",
    tags: ["Data modelling", "APIs", "Testing"],
    ask: "Why not disable the button?", reply: "Disabling one button cannot coordinate two browsers. A unique database constraint on doctor and slot makes a second insert fail safely.",
    next: "Add a test for cancelling and rebooking the same slot.",
    photos: [
      { src: rahulLaptop, alt: "Engineer working on a laptop at home", credit: "Ketut Subiyanto / Pexels", position: "50% 30%" },
      { src: rahulDesk, alt: "Engineer at a desk by the window, working on a laptop", credit: "Ketut Subiyanto / Pexels", position: "55% 40%" },
    ],
    workspace: {
      heading: "Stop a double booking.", tool: "Booking simulator", mentor: "Vikram",
      brief: "Two people request the same appointment. Give each of them a clear answer.",
      description: "Two patients want 10:30. Test the rules and see who gets a slot.",
      buildHead: "Who gets the last slot?", switches: ["Allow one booking per slot", "Offer the next free slot"],
    },
  },
  {
    id: "fin", name: "Ishita", field: "Finance", chip: "Finance", role: "Financial analyst", subject: "Financial Analysis", kind: "cafe",
    title: "Should a café expand?", project: "Café forecast",
    captions: ["Should Ishita recommend a fourth café?", "Her first forecast puts payback at 8.4 months.", "Her mentor spots the missing rent.", "She recommends a trial before expanding.", "She defends her forecast in an interview."],
    goal: "Decide whether a café should invest ₹18 lakh in a fourth outlet.",
    lesson: "How much of ₹14.4 lakh yearly rent belongs in one month?", answers: ["₹1.2 lakh", "₹14.4 lakh"], right: 0,
    why: "Divide the annual figure by twelve before comparing it with monthly sales and costs.",
    draft: "The early model left out rent because the lease was quoted annually. It overstates the cash available to recover the investment.",
    note: "Convert the lease to a monthly expense. Recheck payback before recommending expansion.",
    change: "Include rent", before: "8.4 mo", after: "18.9 mo",
    outcome: "Including rent leaves ₹95,000 a month. At this rate the investment takes about 19 months to recover. Test a slower sales month before committing.",
    resume: "Built a café payback model, corrected the rent treatment and stress-tested the expansion against a decline in sales.",
    tags: ["Unit economics", "Modelling", "Scenario analysis"],
    ask: "What if sales fall 10%?", reply: "With all monthly costs held fixed in this simplified model, profit falls to ₹33,000. Payback rises to 54.5 months. I would test demand before signing a lease.",
    next: "Separate variable costs from fixed costs for a more realistic forecast.",
    photos: [
      { src: ishitaForecast, alt: "Analyst taking notes beside a laptop while a colleague works", credit: "Ketut Subiyanto / Pexels", position: "30% 35%" },
      { src: ishitaForecast, alt: "Analyst taking notes beside a laptop while a colleague works", credit: "Ketut Subiyanto / Pexels", position: "22% 30%" },
    ],
    workspace: {
      heading: "Should the café expand?", tool: "Financial model", mentor: "Lata",
      brief: "The owner has ₹18 lakh to invest. Can a fourth café recover that money within two years?",
      description: "Add the lease and adjust sales. Can the café recover its investment in two years?",
      buildHead: "Did you count the rent?", switches: ["Include ₹14.4 lakh annual rent"],
    },
  },
  {
    id: "mkt", name: "Kabir", field: "Marketing", chip: "Marketing", role: "Growth marketer", subject: "Growth Marketing", kind: "campaign",
    title: "A campus snack launch", project: "Campus campaign",
    captions: ["When should Kabir launch a campus snack?", "His first ad tries to reach everyone.", "His mentor asks who would buy it and when.", "Kabir builds his launch around the 4 pm break.", "He explains how he would measure trials."],
    goal: "Give a new snack brand a specific reason to be chosen on campus.",
    lesson: "Which audience gives a designer a clearer brief?", answers: ["Everyone who likes snacks", "Students between afternoon lectures"], right: 1,
    why: "A specific occasion tells us when to reach people and what they need in that moment.",
    draft: "The first headline targets everyone. The plan spends most of the budget on social ads with no way to link them to trials.",
    note: "Name a moment. Give students a trackable offer at the canteen when lectures finish.",
    change: "Refine brief", before: "All youth", after: "4 pm gap",
    outcome: "The revised plan targets the break between lectures. A canteen code connects the ad to an actual snack trial.",
    resume: "Designed an afternoon campus campaign with a sampling budget, trackable canteen codes and a measurable trial goal.",
    tags: ["Positioning", "Campaigns", "Measurement"],
    ask: "How would you track trials?", reply: "Count unique canteen codes redeemed each week and compare them with the number issued. I would separate samples from repeat purchases.",
    next: "Compare two headlines with equal budgets and the same redemption window.",
    photos: [
      { src: kabirPitch, alt: "Marketer presenting a launch plan at a whiteboard", credit: "RDNE Stock project / Pexels", position: "60% 30%" },
      { src: kabirReview, alt: "Marketer reviewing a plan with a colleague at a whiteboard", credit: "RDNE Stock project / Pexels", position: "60% 30%" },
    ],
    workspace: {
      heading: "Launch a campus snack.", tool: "Campaign studio", mentor: "Arjun",
      brief: "Spend ₹10,000 on a campus launch. Choose when to reach students and how to measure trials.",
      description: "Choose an audience and split ₹10,000 between samples and ads.",
      buildHead: "Who is this for?", switches: ["Target the 4 pm lecture break", "Add a trackable canteen code"],
    },
  },
]

export type ProjectState = {
  a: boolean
  b: boolean
  level: number
  budget: number
  answer: number
  trial: boolean
  edit: boolean
  returning: boolean
  group: boolean
  previous: { a: boolean; b: boolean } | null
  reply: string
}

export const freshProject = (): ProjectState => ({ a: false, b: false, level: 100, budget: 25, answer: -1, trial: false, edit: false, returning: false, group: false, previous: null, reply: "" })
export const draftProject: ProjectState = freshProject()
export const revisedProject: ProjectState = { ...freshProject(), a: true, b: true, budget: 45, trial: true }

export const money = (value: number) => "₹" + value.toLocaleString("en-IN")
export const sales = (s: ProjectState) => 6200 * s.level
export const OTHER_COSTS = 405000
export const MONTHLY_RENT = 120000
export const INVESTMENT = 1800000
export const profit = (s: ProjectState) => sales(s) - OTHER_COSTS - (s.a ? MONTHLY_RENT : 0)
export const payback = (s: ProjectState) => (profit(s) > 0 ? (INVESTMENT / profit(s)).toFixed(1) : null)
export const recovered24 = (s: ProjectState) => Math.min(100, Math.max(0, Math.round((profit(s) * 24 * 100) / INVESTMENT)))
export const metroFare = (s: ProjectState) => (s.returning ? 80 : 40) * (s.group ? 2 : 1)

export const isComplete = (j: Journey, s: ProjectState) => s.a && (j.kind === "cafe" || s.b)

export function metric(j: Journey, s: ProjectState) {
  switch (j.kind) {
    case "metro": return 5 - Number(s.a) - Number(s.b) + " steps"
    case "clinic": return !s.a ? "2 at 10:30" : s.b ? "No overlap" : "1 at 10:30"
    case "cafe": { const p = payback(s); return p ? p + " months" : "No payback" }
    case "campaign": return s.b ? "Code active" : "No tracking"
  }
}

export function summary(j: Journey, s: ProjectState) {
  switch (j.kind) {
    case "metro":
      return `The journey now takes ${metric(j, s)}. ${s.a ? "Single rides are preselected." : "Riders select a ticket type."} ${s.b ? "One passenger is preselected." : "Riders select a group size."} The fare is visible before confirmation.${s.a || s.b ? " Defaults can be edited." : ""}`
    case "clinic":
      return !s.a ? "Both patients still have 10:30. The app needs a shared booking rule." : s.b ? "Priya gets 10:30. Rohan is offered 11:00. The clinic has one confirmed appointment and no overlap." : "Priya gets 10:30. Rohan is blocked with no alternative slot."
    case "cafe": {
      const p = payback(s)
      const verdict = !s.a ? "Include the lease before deciding." : p && +p <= 24 ? "Within the two-year target. Test lower sales before signing." : "Outside the two-year target. Revisit the cost or location."
      return `At ${s.level}% of planned sales, the café earns ${money(profit(s))} a month${s.a ? " after rent" : " before rent"}. ${p ? "Payback takes " + p + " months." : "The investment is not recovered."} ${verdict}`
    }
    case "campaign":
      return `${s.a ? "Students leaving the 4 pm lecture" : "A general campus audience"} see the launch. ${money(s.budget * 100)} goes to sampling and ${money(10000 - s.budget * 100)} to promotion. ${s.b ? "Count unique canteen codes redeemed." : "Trials cannot be attributed yet."}`
  }
}

export function detail(j: Journey, s: ProjectState) {
  switch (j.kind) {
    case "metro": return `${metric(j, s)} · ${s.a && s.b ? "Both defaults are editable." : "Aim for three steps."}`
    case "clinic": return `${s.trial ? "Test run · " : ""}${!s.a ? "Two bookings collide." : s.b ? "11:00 offered to Rohan." : "Rohan needs a time."}`
    case "cafe": return `${metric(j, s)} · ${s.a ? "Rent included" : "Rent missing"}`
    case "campaign": return `${money(s.budget * 100)} for samples · ${s.b ? "Code active" : "No tracking"}`
  }
}

export function resumeLine(j: Journey, s: ProjectState) {
  if (!isComplete(j, s)) return "Draft in progress. " + summary(j, s)
  if (j.kind === "cafe") { const p = payback(s); return `Modelled a café expansion at ${s.level}% of planned sales, including monthly rent of ₹1.2 lakh. ${p ? "Estimated a " + p + "-month payback." : "Identified a non-profitable scenario."}` }
  if (j.kind === "campaign") return `Designed a 4 pm snack campaign with ${money(s.budget * 100)} for sampling and unique canteen codes to measure trial.`
  return j.resume
}

export function caseStudyText(j: Journey, s: ProjectState, sample: boolean) {
  return [
    "SkyLab · Practice case study", j.title,
    `${sample ? "Worked example" : "My version"} · ${j.subject} · ${isComplete(j, s) ? "Revised project" : "Working draft"}`,
    j.workspace.brief, "First draft", j.draft, "Example mentor feedback", j.note, "Result", summary(j, s),
    "Skills", j.tags.join(", "), "Résumé draft", resumeLine(j, s), "Interview prompt", j.ask, s.reply || "(No response yet)",
    "Next step", j.next, "Illustrative exercise. No credential or verified result.",
  ].join("\n\n")
}