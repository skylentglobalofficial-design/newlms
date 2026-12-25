import type { Programme } from "../../../server/src/lib/programme-schema"

export const weeklyTools: Record<string, string[]> = {
  "full-career-track": ["SkyLab", "GitHub", "Mock interviews"],
  "weekend-workshop": ["SQL", "GitHub"],
  "builder-sprint": ["Planning", "GitHub", "Deployment"],
  "analytics-sql": ["SQL", "SQL", "Python", "Power BI", "Power BI", "GitHub"],
  "analytics-generative-ai": ["JSON", "SQL", "Python", "Python", "GenAI", "GitHub"],
  "full-stack-engineering": ["React", "REST", "Node.js", "PostgreSQL", "Git", "GitHub"],
  "product-management-foundations": [
    "User research",
    "Journey mapping",
    "Figma",
    "PRD",
    "SQL",
    "Product strategy",
  ],
}

export function programmeTools(item: Programme) {
  return [...new Set([...item.tools_stack, ...(item.slug === "product-management-foundations" ? ["Figma"] : [])])]
}
