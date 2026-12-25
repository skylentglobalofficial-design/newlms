import { z } from "zod"

// Mirrored contract: scripts/test-site-content.ts checks browser/server defaults and validation.
const text = (max: number, min = 0) => z.string().trim().min(min).max(max)
  .refine((value) => !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value), "Use plain text without HTML")

export function isSafeSiteContentUrl(value: string): boolean {
  if (!value || value.length > 1500 || /[\s\\<>\u0000-\u001f\u007f]/.test(value)) return false
  // Reject encoded controls and browser-normalized slash/backslash URL tricks.
  if (/%(?:0[0-9a-f]|1[0-9a-f]|7f|5c)/i.test(value)) return false
  if (value.startsWith("#")) return /^#[a-zA-Z][a-zA-Z0-9_:.-]*$/.test(value)
  if (value.startsWith("/")) return !value.startsWith("//") && !/^\/%2f/i.test(value)
  try {
    const url = new URL(value)
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password
  } catch {
    return false
  }
}

const safeUrl = z.string().trim().max(1500).refine(isSafeSiteContentUrl, "Use an HTTPS URL, a site path starting with /, or a #section")
const imageUrl = safeUrl.refine((value) => !value.startsWith("#"), "Use an image path or HTTPS image URL")
const id = z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes")
const actionSchema = z.object({ label: text(80, 1), href: safeUrl }).strict()
const imageSchema = z.object({ src: imageUrl, alt: text(240, 1) }).strict()
const sectionSchema = z.object({
  eyebrow: text(80), title: text(160, 1), description: text(600), visible: z.boolean(), order: z.number().int().min(0).max(100),
}).strict()
const timestamp = z.string().datetime({ offset: true })

export const siteAnnouncementSchema = z.object({
  id, message: text(280, 1), cta: actionSchema.optional(),
  startsAt: timestamp.optional(), endsAt: timestamp.optional(), dismissible: z.boolean().optional(),
}).strict().superRefine((value, ctx) => {
  if (value.startsAt && value.endsAt && Date.parse(value.endsAt) <= Date.parse(value.startsAt)) {
    ctx.addIssue({ code: "custom", path: ["endsAt"], message: "End time must be after the start time" })
  }
})

export const SITE_SECTION_KEYS = ["courses", "degrees", "skylab", "skyai", "mentors"] as const

const labPreviewSchema = z.object({
  title: text(160, 1), description: text(600, 1), tags: z.array(text(80, 1)).max(8), action: actionSchema,
  chartTitle: text(160, 1), chartCaption: text(300),
  chartRows: z.array(z.object({ name: text(80, 1), value: z.number().finite().min(0).max(1_000_000_000_000) }).strict()).min(1).max(12),
  slides: z.array(z.object({ label: text(80, 1), title: text(180, 1), body: text(800, 1) }).strict()).min(1).max(12),
  feedback: z.array(z.object({ title: text(140, 1), body: text(600, 1) }).strict()).max(8),
}).strict()
const aiPreviewSchema = z.object({
  intro: text(300, 1), placeholder: text(120, 1), conceptTitle: text(160, 1), concept: text(1800, 1),
  summary: text(1800, 1), question: text(300, 1),
  choices: z.array(z.object({ label: text(160, 1), correct: z.boolean() }).strict()).min(1).max(6),
  planSteps: z.array(text(300, 1)).min(1).max(12),
}).strict().superRefine((value, ctx) => {
  if (value.choices.filter((choice) => choice.correct).length !== 1) {
    ctx.addIssue({ code: "custom", path: ["choices"], message: "Choose exactly one correct answer" })
  }
  if (new Set(value.choices.map((choice) => choice.label)).size !== value.choices.length) {
    ctx.addIssue({ code: "custom", path: ["choices"], message: "Each answer label must be unique" })
  }
})
export const sitePreviewSchema = z.object({ labPreview: labPreviewSchema, aiPreview: aiPreviewSchema }).strict()

export const OVERVIEW_ICONS = ["book", "lab", "ai", "chart", "people", "degree", "layers"] as const
export const LAB_KINDS = ["web", "sql", "python", "ml", "c", "cpp", "other"] as const
export const AI_FEATURE_KEYS = ["chat", "workspace", "insights", "prompts", "notes"] as const
export const AI_PROMPT_ACTIONS = ["explain", "practice", "summary", "plan", "notes"] as const
// Sample source is data, not rich HTML. Preserve whitespace and angle brackets so
// code can be displayed in a React text node; no renderer may execute this value.
const literalText = (max: number, min = 0) => z.string().max(max)
  .refine((value) => value.trim().length >= min, "Enter some text")
  .refine((value) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value), "Remove unsupported control characters")
const labOutputSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("text"), text: literalText(4000, 1) }).strict(),
  z.object({ kind: z.literal("table"), columns: z.array(text(80, 1)).min(1).max(6), rows: z.array(z.array(literalText(200)).min(1).max(6)).min(1).max(12) }).strict(),
  z.object({ kind: z.literal("steps"), items: z.array(z.object({ title: text(120, 1), description: text(400) }).strict()).min(1).max(8) }).strict(),
  z.object({ kind: z.literal("browser-card"), eyebrow: text(80), title: text(160, 1), body: text(600, 1), actionLabel: text(80) }).strict(),
]).superRefine((value, ctx) => {
  if (value.kind !== "table") return
  if (new Set(value.columns).size !== value.columns.length) ctx.addIssue({ code: "custom", path: ["columns"], message: "Give each column a different heading" })
  value.rows.forEach((row, index) => {
    if (row.length !== value.columns.length) ctx.addIssue({ code: "custom", path: ["rows", index], message: "Each row must have one cell for every column" })
  })
})
export const siteLabExampleSchema = z.object({
  title: text(160, 1), task: text(600, 1),
  files: z.array(z.object({ name: text(80, 1), code: literalText(8000, 1) }).strict()).max(6),
  output: labOutputSchema, caption: text(400, 1),
}).strict().superRefine((value, ctx) => {
  if (new Set(value.files.map((file) => file.name)).size !== value.files.length) {
    ctx.addIssue({ code: "custom", path: ["files"], message: "Each example file needs a different name" })
  }
})
export type SiteLabExample = z.infer<typeof siteLabExampleSchema>
export type SiteLabOutput = SiteLabExample["output"]
export const DEFAULT_LAB_EXAMPLES: Record<typeof LAB_KINDS[number], SiteLabExample> = {
  web: {
    title: "Build a small welcome card", task: "Combine structure, styling and a button interaction in one page.",
    files: [
      { name: "index.html", code: '<main class="card">\n  <span>My first project</span>\n  <h1>Make something useful.</h1>\n  <button id="hello">Say hello</button>\n</main>' },
      { name: "styles.css", code: ".card {\n  padding: 32px;\n  border-radius: 18px;\n  background: #f2eaff;\n}\nbutton { background: #6c36dd; color: white; }" },
      { name: "script.js", code: 'const button = document.querySelector("#hello");\n\nbutton.addEventListener("click", () => {\n  button.textContent = "Hello, builder!";\n});' },
    ],
    output: { kind: "browser-card", eyebrow: "My first project", title: "Make something useful.", body: "An example welcome card after its button is clicked.", actionLabel: "Hello, builder!" },
    caption: "Prepared visual of a button state. This preview does not run the HTML, CSS or JavaScript.",
  },
  sql: {
    title: "Compare completed sales by category", task: "Filter completed orders, add each category's sales and compare the totals.",
    files: [{ name: "category_sales.sql", code: "SELECT category,\n       SUM(amount) AS revenue\nFROM orders\nWHERE status = 'completed'\nGROUP BY category\nORDER BY revenue DESC;" }],
    output: { kind: "table", columns: ["Category", "Revenue"], rows: [["Electronics", "42,000"], ["Home", "18,500"], ["Books", "7,200"]] },
    caption: "Illustrative output from a small teaching dataset. The query is shown for reading, not executed here.",
  },
  python: {
    title: "Check data before using it", task: "Separate missing values from valid records, then calculate a total you can explain.",
    files: [{ name: "quality_check.py", code: 'rows = [{"amount": 120}, {"amount": None},\n        {"amount": 80}]\n\nvalid = [r for r in rows if r["amount"] is not None]\ntotal = sum(r["amount"] for r in valid)\nprint(f"Valid rows: {len(valid)} | Total: {total}")' }],
    output: { kind: "table", columns: ["Check", "Result"], rows: [["Records received", "3"], ["Valid records", "2"], ["Missing amount", "1"], ["Total from valid records", "200"]] },
    caption: "Prepared explanation of the quality check. The source prints the valid count and total.",
  },
  ml: {
    title: "Plan a fair model evaluation", task: "Separate learning from evaluation and look for mistakes that could make results seem better than they are.",
    files: [{ name: "validation_notes.py", code: "# A useful model starts with careful evaluation.\n\nsteps = [\n    'Separate training and validation data',\n    'Check for target leakage',\n    'Compare against a simple baseline',\n    'Explain the errors, not just the score',\n]" }],
    output: { kind: "steps", items: [
      { title: "Fit on training data", description: "Keep the validation set out of model fitting." },
      { title: "Check for leakage", description: "Remove information that would not be known when a prediction is made." },
      { title: "Compare and explain", description: "Use a simple baseline and review which predictions are wrong." },
    ] },
    caption: "A prepared evaluation plan, not a trained model or a measured score.",
  },
  c: {
    title: "Add values with a loop", task: "Follow how each value changes a running total.",
    files: [{ name: "main.c", code: '#include <stdio.h>\n\nint main(void) {\n    int values[] = {2, 4, 6};\n    int total = 0;\n    for (int i = 0; i < 3; i++) total += values[i];\n    printf("Total: %d\\n", total);\n    return 0;\n}' }],
    output: { kind: "text", text: "Total: 12" }, caption: "Prepared output for the planned C workspace. This preview does not compile code.",
  },
  cpp: {
    title: "Work through a collection", task: "Use a vector and a range-based loop to calculate a total.",
    files: [{ name: "main.cpp", code: '#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> values{2, 4, 6};\n    int total = 0;\n    for (int value : values) total += value;\n    std::cout << "Total: " << total;\n}' }],
    output: { kind: "text", text: "Total: 12" }, caption: "Prepared output for the planned C++ workspace. This preview does not compile code.",
  },
  other: {
    title: "Turn an observation into a project brief", task: "Describe who needs help, what is difficult and how you could check whether an idea helps.", files: [],
    output: { kind: "steps", items: [
      { title: "Understand the problem", description: "Name a person, their goal and a specific difficulty." },
      { title: "Try a small approach", description: "State an assumption and choose a simple way to test it." },
      { title: "Explain what changed", description: "Show the result and what you would improve next." },
    ] }, caption: "A prepared project-planning example. Workspace availability is shown separately.",
  },
}
export function createDefaultLabExample(kind: typeof LAB_KINDS[number]): SiteLabExample { return freshDefault(DEFAULT_LAB_EXAMPLES[kind]) }
const DEFAULT_AI_LABELS = {
  chat: { label: "Chat", hint: "Understand a concept" },
  workspace: { label: "Workspace", hint: "Organise your next steps" },
  insights: { label: "Skill insights", hint: "Find what to practise" },
  prompts: { label: "Prompt library", hint: "Ask a useful question" },
  notes: { label: "My notes", hint: "Keep your takeaways" },
} as const
const aiPromptCardSchema = z.object({ id, title: text(100, 1), description: text(300, 1), action: z.enum(AI_PROMPT_ACTIONS) }).strict()
export const DEFAULT_AI_PROMPT_CARDS: z.infer<typeof aiPromptCardSchema>[] = [
  { id: "explain", title: "Explain it simply", description: "Break a concept into clear, everyday language.", action: "explain" },
  { id: "practise", title: "Check my understanding", description: "Practise with a question and review the reasoning.", action: "practice" },
  { id: "summarise", title: "Make a short summary", description: "Pull out the key idea for revision.", action: "summary" },
  { id: "plan", title: "Plan my next session", description: "Turn a topic into a few achievable study steps.", action: "plan" },
]
const platformOverviewSchema = z.object({
  title: text(160, 1), description: text(600),
  steps: z.array(z.object({ id, title: text(100, 1), description: text(500, 1), href: safeUrl, icon: z.enum(OVERVIEW_ICONS) }).strict()).min(1).max(8),
}).strict()
const labCatalogueSchema = z.object({
  label: text(120, 1), description: text(600),
  entries: z.array(z.object({
    id, name: text(100, 1), description: text(600, 1), technologies: z.array(text(40, 1)).max(8),
    status: z.enum(["available", "planned"]), href: safeUrl.optional(), kind: z.enum(LAB_KINDS), example: siteLabExampleSchema.optional(),
  }).strict().superRefine((value, ctx) => {
    if (value.status === "available" && !value.href) ctx.addIssue({ code: "custom", path: ["href"], message: "An available lab needs its working destination" })
  }).transform((value) => ({ ...value, example: value.example ?? createDefaultLabExample(value.kind) }))).max(24),
}).strict().superRefine((value, ctx) => {
  if (new TextEncoder().encode(JSON.stringify(value)).byteLength > 250_000) ctx.addIssue({ code: "custom", path: ["entries"], message: "Keep homepage lab examples under 250 KB in total; put longer materials in the course or lab." })
})
const aiFeatureSchema = (key: typeof AI_FEATURE_KEYS[number]) => z.object({
  title: text(100, 1), description: text(600, 1), example: text(600, 1), label: text(40, 1).optional(), hint: text(100, 1).optional(),
}).strict().transform((value) => ({ ...value, label: value.label ?? DEFAULT_AI_LABELS[key].label, hint: value.hint ?? DEFAULT_AI_LABELS[key].hint }))
const aiFeaturesSchema = z.object({ chat: aiFeatureSchema("chat"), workspace: aiFeatureSchema("workspace"), insights: aiFeatureSchema("insights"), prompts: aiFeatureSchema("prompts"), notes: aiFeatureSchema("notes") }).strict()
const cataloguePresentationSchema = z.object({
  courseEfforts: z.array(z.strictObject({
    slug: z.string().trim().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Enter the course slug"),
    weekly_effort: text(80, 1),
  })).max(100).refine(rows => new Set(rows.map(row=>row.slug)).size === rows.length, "Add each course only once").optional(),
  featuredKeys: z.array(z.string().trim().min(1).max(180).regex(/^(course|program):[a-z0-9]+(?:-[a-z0-9]+)*$/, "Choose a published course or programme")).max(50),
}).strict()
const testimonialsSchema = z.object({
  eyebrow: text(80), title: text(160, 1), description: text(600),
  entries: z.array(z.object({
    id, name: text(100, 1), role: text(140), course: text(160), outcome: text(180).optional(), quote: text(1600),
    image: imageSchema.nullable(), sourceUrl: safeUrl.optional(), published: z.boolean(), consentConfirmed: z.boolean(),
  }).strict().superRefine((value, ctx) => {
    // Previously published, quote-only stories remain readable. New records have an outcome field.
    if (value.published && value.outcome !== undefined && (!value.course || !value.outcome))
      ctx.addIssue({ code: "custom", path: ["outcome"], message: "Add a programme and a verified project or outcome" })
    if (value.published && !value.quote && !value.outcome)
      ctx.addIssue({ code: "custom", path: ["outcome"], message: "A story needs a project or an approved quote" })
    if (value.published && !value.consentConfirmed) ctx.addIssue({ code: "custom", path: ["consentConfirmed"], message: "Confirm permission before publishing this learner story" })
  })).max(24),
}).strict()

const DEFAULT_PLATFORM_OVERVIEW: z.infer<typeof platformOverviewSchema> = {
  title: "A clear path from learning to building.",
  description: "Choose a course, practise in SkyLab and use SkyAI to make sense of what you learn.",
  steps: [
    { id: "learn", title: "Learn with a clear path", description: "Explore a course's outcomes, curriculum and projects before choosing your next step.", href: "/courses", icon: "book" },
    { id: "practise", title: "Put it into practice", description: "Explore SkyLab workspaces for code, data and project exercises, with more labs on the way.", href: "/#skylab", icon: "lab" },
    { id: "understand", title: "Get help as you learn", description: "See how SkyAI explains concepts, organises practice and helps you reflect on your work.", href: "/#skyai", icon: "ai" },
    { id: "build", title: "Build and explain your work", description: "Turn exercises into projects and present the decisions behind your result.", href: "/os", icon: "layers" },
  ],
}
const DEFAULT_LAB_CATALOGUE: z.infer<typeof labCatalogueSchema> = {
  label: "Choose your workspace",
  description: "Explore the available practice labs and see which workspaces are planned next.",
  entries: [
    { id: "web-development", name: "Web development", description: "Bring page structure, styling and browser interactions together in one planned workspace.", technologies: ["HTML", "CSS", "JavaScript"], status: "planned", kind: "web", example: createDefaultLabExample("web") },
    { id: "sql", name: "SQL", description: "Query a sample dataset, compare results and explain what the data shows.", technologies: ["Queries", "Joins", "Aggregations"], status: "available", href: "/labs/sql-practice", kind: "sql", example: createDefaultLabExample("sql") },
    { id: "python", name: "Python", description: "Explore guided pipeline checks, inspect records and practise reasoning about Python workflows.", technologies: ["Python", "Data checks", "Automation"], status: "available", href: "/labs?track=python-programming", kind: "python", example: createDefaultLabExample("python") },
    { id: "machine-learning", name: "Machine learning", description: "Explore a guided cohort exercise about feature leakage, validation splits and model evaluation.", technologies: ["Cohorts", "Validation", "Evaluation"], status: "available", href: "/labs?track=data-science-ai", kind: "ml", example: createDefaultLabExample("ml") },
    { id: "c", name: "C", description: "A planned workspace for practising fundamentals, memory and problem solving in C.", technologies: ["C", "Fundamentals"], status: "planned", kind: "c", example: createDefaultLabExample("c") },
    { id: "cpp", name: "C++", description: "A planned workspace for practising objects, data structures and algorithms in C++.", technologies: ["C++", "Data structures"], status: "planned", kind: "cpp", example: createDefaultLabExample("cpp") },
  ],
}
const DEFAULT_AI_FEATURES: z.infer<typeof aiFeaturesSchema> = {
  chat: { ...DEFAULT_AI_LABELS.chat, title: "Understand a concept", description: "Ask about a concept, get a clearer explanation and check your understanding with a follow-up question.", example: "How is a user problem different from a proposed solution?" },
  workspace: { ...DEFAULT_AI_LABELS.workspace, title: "Make a small plan", description: "Turn a learning goal into a small plan, then connect your reading, practice and project work.", example: "Help me turn an observation into a clear problem statement and a small test." },
  insights: { ...DEFAULT_AI_LABELS.insights, title: "Choose what to practise next", description: "Use your practice and reflections to identify a useful next step.", example: "Can I describe the user's difficulty without jumping straight to a feature?" },
  prompts: { ...DEFAULT_AI_LABELS.prompts, title: "Start with a useful question", description: "Start with a useful question for explaining, summarising, practising or planning your learning.", example: "Choose a starting point, then use the prepared example to see how it helps." },
  notes: { ...DEFAULT_AI_LABELS.notes, title: "Keep your own takeaway", description: "Capture an explanation in your own words and keep questions ready for your next study session.", example: "Write one problem you noticed, why it matters and a question to investigate." },
}
const DEFAULT_TESTIMONIALS: z.infer<typeof testimonialsSchema> = {
  eyebrow: "Learner stories", title: "Learning, in their own words.", description: "Experiences shared by learners, with their permission.", entries: [],
}
function freshDefault<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T }

export const siteContentSchema = z.object({
  ...sitePreviewSchema.shape,
  // Missing additions hydrate legacy v1 publications; intentionally empty lists stay empty.
  platformOverview: platformOverviewSchema.default(() => freshDefault(DEFAULT_PLATFORM_OVERVIEW)),
  labCatalogue: labCatalogueSchema.default(() => freshDefault(DEFAULT_LAB_CATALOGUE)),
  aiFeatures: aiFeaturesSchema.default(() => freshDefault(DEFAULT_AI_FEATURES)),
  aiPromptCards: z.array(aiPromptCardSchema).max(8).default(() => freshDefault(DEFAULT_AI_PROMPT_CARDS)),
  cataloguePresentation: cataloguePresentationSchema.default(() => ({ featuredKeys: [] })),
  testimonials: testimonialsSchema.default(() => freshDefault(DEFAULT_TESTIMONIALS)),
  version: z.literal(1),
  brand: z.object({ name: text(60, 1), tagline: text(200) }).strict(),
  navigation: z.array(z.object({ id, label: text(60, 1), href: safeUrl }).strict()).min(1).max(8),
  hero: z.object({
    line1: text(80, 1), line2: text(80), accent: text(60), description: text(500, 1),
    image: imageSchema, imageTreatment: z.enum(["cutout", "photo"]).default("cutout"), imagePosition: z.number().min(0).max(100).default(50),
    primaryAction: actionSchema, secondaryAction: actionSchema.nullable(),
    featureCards: z.array(z.object({ label: text(80, 1), href: safeUrl, icon: z.enum(["lab", "ai"]) }).strict()).max(2),
  }).strict(),
  announcement: siteAnnouncementSchema.nullable(),
  sections: z.object({
    courses: sectionSchema, degrees: sectionSchema, skylab: sectionSchema, skyai: sectionSchema, mentors: sectionSchema,
  }).strict(),
  mentors: z.object({
    founderPhoto: imageSchema.optional(),
    note: text(600),
    cards: z.array(z.object({
      id, name: text(100, 1), role: text(140), bio: text(600),
      image: imageSchema.nullable(), link: actionSchema.nullable(),
    }).strict()).max(12),
  }).strict(),
  closing: z.object({
    eyebrow: text(80), title: text(160, 1), description: text(600),
    primaryAction: actionSchema, secondaryAction: actionSchema.nullable(),
  }).strict(),
  footer: z.object({
    description: text(400), copyright: text(200), supportEmail: z.string().trim().email().max(160), address: text(300),
    columns: z.array(z.object({ title: text(80, 1), links: z.array(actionSchema).min(1).max(10) }).strict()).max(6),
  }).strict(),
  sampleClassUrl: imageUrl.refine(url => /\.(mp4|webm)(?:[?#]|$)/i.test(url), "Use a direct MP4 or WebM URL").optional(),
  companyLogos: z.object({
    label: text(120), emptyLabel: text(120),
    entries: z.array(z.object({
      id, name: text(100, 1), src: z.union([imageUrl, z.literal("")]), href: safeUrl.optional(),
      category: z.enum(["community", "hiring", "campus"]).optional(),
      verified: z.boolean().optional(), published: z.boolean().optional(),
    }).strict().superRefine((entry, ctx) => {
      if (entry.published && (!entry.verified || !entry.category))
        ctx.addIssue({ code: "custom", path: ["verified"], message: "Confirm the relationship and permission to publish" })
    })).max(36),
  }).strict(),
}).strict().superRefine((value, ctx) => {
  for (const [key, rows] of [
    ["navigation", value.navigation], ["mentors", value.mentors.cards], ["companyLogos", value.companyLogos.entries],
    ["platformOverview.steps", value.platformOverview.steps], ["labCatalogue.entries", value.labCatalogue.entries], ["testimonials.entries", value.testimonials.entries], ["aiPromptCards", value.aiPromptCards],
  ] as const) {
    if (new Set(rows.map((row) => row.id)).size !== rows.length) {
      ctx.addIssue({ code: "custom", path: [key], message: "Each item must have a unique ID" })
    }
  }
  if (new Set(value.cataloguePresentation.featuredKeys).size !== value.cataloguePresentation.featuredKeys.length) {
    ctx.addIssue({ code: "custom", path: ["cataloguePresentation", "featuredKeys"], message: "Feature each catalogue record only once" })
  }
})

export type SiteContent = z.infer<typeof siteContentSchema>
export type SiteContentAction = SiteContent["hero"]["primaryAction"]
export type SiteContentImage = SiteContent["hero"]["image"]
export type SiteLabEntry = SiteContent["labCatalogue"]["entries"][number]
export type SiteTestimonial = SiteContent["testimonials"]["entries"][number]
export type AiFeatureKey = typeof AI_FEATURE_KEYS[number]
export type SiteSectionKey = typeof SITE_SECTION_KEYS[number]
export type SiteSection = SiteContent["sections"][SiteSectionKey]
export type SiteContentSnapshot = { content: SiteContent; updatedAt: string | null; source: "published" | "default" }

/** Editorial guidance only. Old publications still hydrate when a section was hidden. */
export function siteContentLinkWarnings(content: SiteContent): string[] {
  const links: Array<{ label: string; href: string }> = [
    ...content.navigation.map((link) => ({ label: `Navigation: ${link.label}`, href: link.href })),
    { label: "Primary hero action", href: content.hero.primaryAction.href },
    ...(content.hero.secondaryAction ? [{ label: "Secondary hero action", href: content.hero.secondaryAction.href }] : []),
    ...content.hero.featureCards.map((link) => ({ label: `Hero card: ${link.label}`, href: link.href })),
    ...content.platformOverview.steps.map((step) => ({ label: `Overview: ${step.title}`, href: step.href })),
    ...content.labCatalogue.entries.flatMap((entry) => entry.href ? [{ label: `Workspace: ${entry.name}`, href: entry.href }] : []),
    ...content.mentors.cards.flatMap((card) => card.link ? [{ label: `Support card: ${card.name}`, href: card.link.href }] : []),
    ...content.footer.columns.flatMap((column) => column.links.map((link) => ({ label: `Footer: ${link.label}`, href: link.href }))),
    ...content.companyLogos.entries.flatMap((logo) => logo.href ? [{ label: `Company logo: ${logo.name}`, href: logo.href }] : []),
    { label: "Closing action", href: content.closing.primaryAction.href },
    ...(content.closing.secondaryAction ? [{ label: "Secondary closing action", href: content.closing.secondaryAction.href }] : []),
    ...(content.announcement?.cta ? [{ label: "Announcement", href: content.announcement.cta.href }] : []),
  ]
  const sections: Partial<Record<string, SiteSectionKey>> = { courses: "courses", programmes: "courses", degrees: "degrees", skylab: "skylab", skyai: "skyai", mentors: "mentors" }
  const known = new Set(["hero", "platform-overview", "testimonials", "learner-stories", ...Object.keys(sections)])
  return links.flatMap((link) => {
    let anchor = ""
    if (link.href.startsWith("#")) anchor = link.href.slice(1)
    else if (link.href.startsWith("/") && !link.href.startsWith("//")) {
      try { const url = new URL(link.href, "https://site.example"); if (url.pathname === "/") anchor = url.hash.slice(1) } catch { /* URL validation reports malformed input separately. */ }
    }
    if (!anchor) return []
    if (!known.has(anchor)) return [`${link.label}: #${anchor} is not a recognised homepage section. Check the destination.`]
    const key = sections[anchor]
    if (key && !content.sections[key].visible) return [`${link.label}: the ${key} section is hidden. Review this link before publishing.`]
    if ((anchor === "testimonials" || anchor === "learner-stories") && !content.testimonials.entries.some((entry) => entry.published && entry.consentConfirmed)) return [`${link.label}: no learner story is published, so the testimonial section is hidden.`]
    return []
  })
}

export const DEFAULT_SITE_CONTENT: SiteContent = {
  version: 1,
  platformOverview: DEFAULT_PLATFORM_OVERVIEW,
  labCatalogue: DEFAULT_LAB_CATALOGUE,
  aiFeatures: DEFAULT_AI_FEATURES,
  aiPromptCards: DEFAULT_AI_PROMPT_CARDS,
  cataloguePresentation: { featuredKeys: [] },
  testimonials: DEFAULT_TESTIMONIALS,
  brand: { name: "Skylent", tagline: "Build real skills. Prove your work." },
  navigation: [
    { id: "courses", label: "Courses", href: "/courses" },
    { id: "skylab", label: "SkyLab", href: "/#skylab" },
    { id: "skyai", label: "SkyAI", href: "/#skyai" },
    { id: "mentors", label: "Learning support", href: "/#mentors" },
  ],
  hero: {
    line1: "Learn. Build.", line2: "Innovate with", accent: "Skylent.",
    description: "Industry-relevant courses, AI-powered learning, and hands-on innovation — all in one platform.",
    image: { src: "/images/skylent-learner-stock.jpg", alt: "A smiling woman studying with a laptop and open notebook" },
    imageTreatment: "photo", imagePosition: 84,
    primaryAction: { label: "Explore courses", href: "/courses" },
    secondaryAction: { label: "Platform overview", href: "#platform-overview" },
    featureCards: [
      { label: "Project-led Learning", href: "/#skylab", icon: "lab" },
      { label: "AI-powered Learning", href: "/#skyai", icon: "ai" },
    ],
  },
  // Publish a real campaign in Website Content when its dates, message and destination are confirmed.
  announcement: null,
  sections: {
    courses: { eyebrow: "Find your path", title: "Find your next learning path.", description: "Explore courses and professional programmes. Open a listing to compare outcomes, curriculum and enrolment.", visible: true, order: 10 },
    degrees: { eyebrow: "Degrees", title: "Build your academic future.", description: "Explore undergraduate and postgraduate degree pathways.", visible: true, order: 20 },
    skylab: { eyebrow: "Build · experiment · showcase", title: "One space. Many ways to build.", description: "Practise code, explore data and turn your learning into projects. Choose a workspace to see what you can build.", visible: true, order: 30 },
    skyai: { eyebrow: "Your learning companion", title: "Meet SkyAI.", description: "Personalised learning support, built around what you are learning.", visible: true, order: 40 },
    mentors: { eyebrow: "Keep moving forward", title: "A little guidance. A clearer next step.", description: "Explore how guidance and feedback fit into your learning path.", visible: true, order: 50 },
  },
  mentors: {
    note: "Mentor availability and support depend on your programme. Check the course details for what is included.",
    cards: [
      { id: "subject-specialists", name: "Subject specialists", role: "", bio: "Ask about concepts behind your coursework.", image: null, link: null },
      { id: "project-reviewers", name: "Project reviewers", role: "", bio: "Use feedback to improve your decisions and evidence.", image: null, link: null },
      { id: "learning-guidance", name: "Learning guidance", role: "", bio: "Find a path and decide what to work on next.", image: null, link: null },
    ],
  },
  closing: {
    eyebrow: "", title: "Your next step starts here.", description: "Find a course that fits your goals and see what you can build.",
    primaryAction: { label: "Explore courses", href: "/courses" }, secondaryAction: null,
  },
  footer: {
    description: "Build real skills. Prove your work.", copyright: "© 2026 Skylent Global Pvt. Ltd. All rights reserved.",
    supportEmail: "support@skylent.live", address: "Patia, Bhubaneswar, Odisha 751024",
    columns: [
      { title: "Courses", links: [{ label: "All courses", href: "/courses" }, { label: "Skill Courses", href: "/courses?type=certification" }, { label: "Pro Programmes", href: "/courses?type=professional" }] },
      { title: "Verify & Access", links: [{ label: "Verify a certificate", href: "/verify" }, { label: "Sign in to SkyLab", href: "/login" }, { label: "Create free account", href: "/signup" }] },
      { title: "Skylent", links: [{ label: "About Us", href: "/about" }, { label: "For Colleges", href: "/institutions" }, { label: "For Employers", href: "/employers" }, { label: "Contact", href: "/contact" }] },
    ],
  },
  companyLogos: { label: "Company logos", emptyLabel: "Coming soon", entries: [] },
  labPreview: {
    title: "Retail Sales Review", description: "Turn a fictional retail sales extract into a clear recommendation.",
    tags: ["Data Analytics", "SQL", "Business evidence"], action: { label: "Try the SQL lab", href: "/labs/sql-practice?task=returns" },
    chartTitle: "Net revenue by category", chartCaption: "Fictional teaching dataset",
    chartRows: [{ name: "Electronics", value: 347072 }, { name: "Apparel", value: 179739 }, { name: "Home", value: 155457 }, { name: "Grocery", value: 129752 }],
    slides: [
      { label: "Problem", title: "Which category earns the most after returns?", body: "Start with the fictional Retail Sales extract and identify which records are valid." },
      { label: "Approach", title: "Compare net revenue", body: "Apply discounts, exclude returns and group by category." },
      { label: "Evidence", title: "Show the result", body: "Explain how the calculation supports your recommendation." },
      { label: "Next step", title: "Check your assumptions", body: "Compare demand and inventory constraints before making a decision." },
    ],
    feedback: [
      { title: "Example reviewer feedback", body: "Explain why net revenue supports your recommendation." },
      { title: "Suggested next step", body: "Compare demand and inventory constraints." },
    ],
  },
  aiPreview: {
    intro: "Your personalised AI study assistant.", placeholder: "Ask SkyAI about your studies…",
    conceptTitle: "Start with the problem, then explore solutions",
    concept: "A problem describes a person's difficulty and why it matters. A solution is one possible way to help. For example, 'new learners cannot tell which task to do next' is a problem; 'add a reminder button' is a proposed solution. First understand the difficulty, then compare ideas and test one small change.",
    summary: "Name the person, their goal and the difficulty before choosing a feature. Test a small idea against that problem.",
    question: "Which statement describes a user problem?", choices: [{ label: "Add a reminder button to the dashboard.", correct: false }, { label: "New learners cannot tell which task to do next.", correct: true }],
    planSteps: ["Describe who needs help and the task they are trying to complete.", "Write the difficulty without naming a feature.", "Suggest two ways to help, then choose a small test."],
  },
}

export function defaultSiteContentSnapshot(): SiteContentSnapshot {
  return { content: siteContentSchema.parse(DEFAULT_SITE_CONTENT), updatedAt: null, source: "default" }
}

export function publicSiteContentSnapshot(snapshot: SiteContentSnapshot): SiteContentSnapshot {
  return {
    ...snapshot,
    content: {
      ...snapshot.content,
      companyLogos: {
        ...snapshot.content.companyLogos,
        entries: snapshot.content.companyLogos.entries.filter(entry => entry.verified && entry.published && entry.category),
      },
      testimonials: {
        ...snapshot.content.testimonials,
        entries: snapshot.content.testimonials.entries.filter((entry) => entry.published && entry.consentConfirmed),
      },
    },
  }
}

// This module has no Prisma import, so validation and persistence contracts can be tested without a database.
export const PUBLIC_SITE_CONTENT_KEY = "public_site_content_v1"
export type SiteContentDatabase = {
  $queryRawUnsafe<T = unknown>(query: string, ...values: unknown[]): Promise<T>
  $executeRawUnsafe(query: string, ...values: unknown[]): Promise<number>
}
type ContentRow = { value: string; updatedAt: Date | string }

export class SiteContentConflictError extends Error {
  constructor() { super("Website content changed in another session. Reload before publishing again.") }
}

function missingRuntimeTable(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const value = error as { code?: string; meta?: { code?: string } }
  return value.code === "42P01" || (value.code === "P2010" && value.meta?.code === "42P01")
}

function snapshotFromRow(row: ContentRow): SiteContentSnapshot {
  const updatedAt = new Date(row.updatedAt).toISOString()
  return { content: siteContentSchema.parse(JSON.parse(row.value)), updatedAt, source: "published" }
}

export async function readSiteContent(database: SiteContentDatabase): Promise<SiteContentSnapshot> {
  let rows: ContentRow[]
  try {
    rows = await database.$queryRawUnsafe<ContentRow[]>(
      'SELECT "value", "updatedAt" FROM "_skylent_runtime_config" WHERE "key" = $1 LIMIT 1',
      PUBLIC_SITE_CONTENT_KEY,
    )
  } catch (error) {
    // An installation without this optional table has no published overrides; other failures are not defaults.
    if (missingRuntimeTable(error)) return defaultSiteContentSnapshot()
    throw error
  }
  return rows[0] ? snapshotFromRow(rows[0]) : defaultSiteContentSnapshot()
}

export async function writeSiteContent(
  database: SiteContentDatabase,
  input: unknown,
  expectedUpdatedAt: string | null,
): Promise<SiteContentSnapshot> {
  const content = siteContentSchema.parse(input)
  if (expectedUpdatedAt !== null && !timestamp.safeParse(expectedUpdatedAt).success) throw new Error("Invalid content revision")
  await database.$executeRawUnsafe(
    'CREATE TABLE IF NOT EXISTS "_skylent_runtime_config" ("key" TEXT PRIMARY KEY, "value" TEXT NOT NULL, "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW())',
  )
  const value = JSON.stringify(content)
  // Compare and write in one database statement; a stale editor cannot overwrite a newer publication.
  const rows = expectedUpdatedAt === null
    ? await database.$queryRawUnsafe<ContentRow[]>(
      'INSERT INTO "_skylent_runtime_config" ("key", "value", "updatedAt") VALUES ($1, $2, date_trunc(\'milliseconds\', clock_timestamp())) ON CONFLICT ("key") DO NOTHING RETURNING "value", "updatedAt"',
      PUBLIC_SITE_CONTENT_KEY, value,
    )
    : await database.$queryRawUnsafe<ContentRow[]>(
      'UPDATE "_skylent_runtime_config" SET "value" = $2, "updatedAt" = GREATEST(date_trunc(\'milliseconds\', clock_timestamp()), "updatedAt" + INTERVAL \'1 millisecond\') WHERE "key" = $1 AND "updatedAt" = $3::timestamptz RETURNING "value", "updatedAt"',
      PUBLIC_SITE_CONTENT_KEY, value, expectedUpdatedAt,
    )
  if (!rows[0]) throw new SiteContentConflictError()
  return snapshotFromRow(rows[0])
}
