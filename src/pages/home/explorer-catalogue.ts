import {
  degreeLevelName,
  degreePath,
  deliveryModeLabel,
  type Degree,
} from "@/lib/degrees"

export const families = [
  {
    id: "courses",
    label: "Courses",
    choose: "Choose a course",
    href: "/courses?type=certification",
    icon: "book",
  },
  {
    id: "degrees",
    label: "Degrees",
    choose: "Choose a degree pathway",
    href: "/education",
    icon: "degree",
  },
  {
    id: "professional",
    label: "Professional programmes",
    choose: "Choose a programme",
    href: "/programmes?type=professional",
    icon: "briefcase",
  },
] as const

export type Family = typeof families[number]["id"]
export type CaseKind = "sales" | "product"
export type ExplorerItem = {
  id: string
  family: Family
  title: string
  menuTitle?: string
  href: string
  summary: string
  status: string
  open?: boolean
  facts: string[]
  topics: string[]
  caseKind?: CaseKind
}

// These editorial excerpts describe specific catalogue records. They never create listings.
export const programmeOutlines: Record<string, {
  summary: string
  topics: string[]
}> = {
  "sql-certificate": {
    summary:
      "Combine sales tables, group transactions and turn the results into a business report.",
    topics: [
      "Filter and group transactions",
      "Join related tables",
      "Summarise sales by category",
    ],
  },
  "data-science-ai": {
    summary:
      "Explore how analysts model data and evaluate the predictions they make.",
    topics: ["SQL and Python", "Statistical analysis", "Model evaluation"],
  },
  "generative-ai-program": {
    summary:
      "Connect language models to source documents and check the answers they produce.",
    topics: [
      "Language models and prompting",
      "Retrieval-augmented generation",
      "Evaluating generated answers",
    ],
  },
  "full-stack": {
    summary:
      "Explore how an interface, API and database work together in a web application.",
    topics: ["React and TypeScript", "Node.js APIs", "PostgreSQL databases"],
  },
}

export function degreeItem(degree: Degree, confirmed: boolean): ExplorerItem {
  const level = degreeLevelName(degree.level)
  const topics = degree.curriculum?.flatMap((stage) => stage.subjects) ?? []
  return {
    id: degree.slug,
    family: "degrees",
    title: degree.title,
    href: degreePath(degree),
    menuTitle: degree.sample
      ? `${
          degree.level === "UNDERGRADUATE" ? "UG" : "PG"
        } · ${degree.discipline}`
      : degree.title,
    status: degree.sample
      ? "Planned pathway"
      : confirmed
        ? "Published degree listing"
        : "Status unconfirmed",
    summary: degree.sample
      ? `Explore the proposed ${degree.discipline.toLowerCase()} pathway. The partner university and admissions details are awaiting confirmation.`
      : [degree.institution?.name, degree.eligibility]
          .filter(Boolean)
          .join(" · "),
    facts: [level, deliveryModeLabel(degree.deliveryMode)],
    topics: [...new Set(topics.length ? topics : degree.skills)].slice(0, 3),
  }
}

export function readExplorerRoute(value: string) {
  const legacy: Record<string, string> = {
    "data-analyst": "programmes/data-analytics-pro",
    "product-manager": "programmes/product-management",
  }
  const path = Object.prototype.hasOwnProperty.call(legacy, value)
    ? legacy[value]
    : value
  const parts = path.split("/")
  const family = families.find((group) => group.id === parts[0])
  if (!family) return null
  // Earlier review links had an extra category between the family and listing.
  const id = parts.length > 1 ? parts[parts.length - 1] : ""
  return { family: family.id, id }
}

export function legacyListingId(family: Family, id: string) {
  if (family === "courses" && id === "data-analytics")
    return "data-analytics-pro"
  if (family === "degrees" && /^(ug|pg)-/.test(id)) return "sample-" + id
  return id
}
