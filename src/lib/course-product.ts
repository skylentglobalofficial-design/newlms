import { courses } from "../data"
import { FLAGSHIP_COURSE_SLUG, PRODUCT_MANAGEMENT_SLUG, isAuthoredCourse } from "./authored-courses"

const PYTHON_PROGRAMMING_SLUG = "python-programming"
const DATA_SCIENCE_AI_SLUG = "data-science-ai"
const GENERATIVE_AI_SLUG = "generative-ai"
const FULL_STACK_WEB_SLUG = "full-stack-web"

export type CourseDataset = {
  filename: string
  href?: string
  detail: string
}

export type CourseFaq = { q: string; a: string }

export type CourseLearningStep = { label: string; detail: string }

export type CourseLabLink = {
  label: string
  href: (lessonId: string) => string
  note: string
}

export type CourseProjectLink = {
  label: string
  href: string
  note: string
  /** Display aliases consumed by the course detail and learner dashboard surfaces. */
  title?: string
  summary?: string
  ctaLabel?: string
}

export type CourseProductProfile = {
  slug: string
  tools: string[]
  prerequisite: string
  datasets: CourseDataset[]
  learningSteps: readonly CourseLearningStep[]
  faq: readonly CourseFaq[]
  practiceIntro: string
  visual: "northwind" | "harbor-desk"
  lab: CourseLabLink | null
  project: CourseProjectLink | null
  labOmission: string | null
  afterEnrol: string
  ctaTitle: string
}

const SHARED_FAQ_PAYMENT: CourseFaq = {
  q: "How do course plans and browser lab access work?",
  a: "You can test the browser labs (/labs) free as a guest. Full course plans (Basic ₹1,499 · Flagship ₹3,499 · Pro ₹6,499) unlock all 15 lessons, graded assignments, capstone project review, and PayU / UPI / EMI checkout.",
}

const SHARED_FAQ_CERT: CourseFaq = {
  q: "How do I earn my verified SKL certificate and unlock Skylent Career Support?",
  a: "When you complete 60% of the course along with your module quizzes and capstone project, Skylent Career Support unlocks automatically. Completing all 15 lessons and the capstone issues your verifiable SKL certificate (/verify).",
}

const DATA_ANALYTICS_PROFILE: CourseProductProfile = {
  slug: FLAGSHIP_COURSE_SLUG,
  tools: ["PostgreSQL & SQL", "Microsoft Excel & Google Sheets", "BI Dashboards & KPIs", "Cohort & Margin Analysis"],
  prerequisite: "None. A spreadsheet or a text editor is enough.",
  datasets: [
    { filename: "northwind_sales.csv", href: "/content/data-analytics/northwind_sales.csv", detail: "180 order lines for a fictional retailer, January–June 2026." },
    { filename: "northwind_hr.csv", href: "/content/data-analytics/northwind_hr.csv", detail: "56 staff rows used where the briefs ask for a companion HR extract." },
  ],
  learningSteps: [
    { label: "Learning", detail: "Interactive written lessons, worked examples, and English + Hinglish study notes in SkyLab." },
    { label: "Practice", detail: "Short checks after a block of lessons." },
    { label: "Assignment", detail: "Applied spreadsheet, SQL, and dashboard work on Retail Sales." },
    { label: "Capstone", detail: "A commercial review you keep as a work sample." },
  ],
  faq: [
    {
      q: "Are there videos or live classes?",
      a: "Each module combines structured lessons, interactive SQL lab exercises, and graded assignments in SkyLab, with live weekend mentor sessions included in the Pro Plan.",
    },
    SHARED_FAQ_PAYMENT,
    SHARED_FAQ_CERT,
    {
      q: "What do I actually work on?",
      a: "A synthetic the retailer dataset: spreadsheet analysis, SQL, data cleaning, a one-question dashboard, and a commercial-review capstone.",
    },
  ],
  practiceIntro: "Practice runs directly in the browser SQL workbench on the 166-row the retailer dataset.",
  visual: "northwind",
  lab: {
    label: "Open Lab",
    href: (lessonId) => `/os/labs/data-analytics/northwind${lessonId ? `?lesson=${encodeURIComponent(lessonId)}` : ""}`,
    note: "Practice this here with northwind_sales.csv.",
  },
  project: {
    label: "Open project",
    href: "/os/projects/data-analytics/northwind-commercial-review",
    note: "Retail Sales Review — use lab work to write a commercial summary.",
  },
  labOmission: null,
  afterEnrol: "SkyLab opens Data Analytics at the first lesson.",
  ctaTitle: "Start Data Analytics",
}

const PRODUCT_MANAGEMENT_PROFILE: CourseProductProfile = {
  slug: PRODUCT_MANAGEMENT_SLUG,
  tools: ["PRD & Feature Scoping", "User Research & Interviews", "Metrics & Prioritisation", "Product Strategy"],
  prerequisite: "None. You do not need a research team, a design tool, or engineering access.",
  datasets: [
    {
      filename: "harbor-desk-case.md",
      href: "/content/product-management/harbor-desk-case.md",
      detail: "Fictional retail operations case: interview notes, exception log, and constraints. Not a sales dataset and not Retail Sales.",
    },
  ],
  learningSteps: [
    { label: "Learning", detail: "Interactive written lessons, worked examples, and English + Hinglish study notes in SkyLab." },
    { label: "Practice", detail: "Short checks after a block of lessons." },
    { label: "Assignment", detail: "Research notes, a priority memo, and a product-case recommendation on Operations Inbox." },
    { label: "Capstone", detail: "A product case you can keep as a work sample." },
  ],
  faq: [
    {
      q: "Are there videos or live classes?",
      a: "Each module combines structured lessons, Retail Operations Case exercises, and graded PRD briefs in SkyLab, with live weekend mentor sessions included in the Pro Plan.",
    },
    SHARED_FAQ_PAYMENT,
    SHARED_FAQ_CERT,
    {
      q: "Is there a coding lab?",
      a: "No. This course is problem framing, evidence, prioritisation, and specification. SkyLab SQL Practice belongs to Data Analytics. There is no Python or browser sandbox here.",
    },
    {
      q: "What do I actually work on?",
      a: "Operations Inbox — a fictional shared inbox for the retailer store operations. You write a research note, a priority memo, and a product-case recommendation. There is no SQL and no dashboard assignment.",
    },
  ],
  practiceIntro: "Practice uses the retail operations case studio — user interview synthesis, problem framing, and PRD specification.",
  visual: "harbor-desk",
  lab: null,
  project: {
    label: "Open product case",
    href: "/os/projects/product-management/harbor-desk-case",
    note: "Operations Inbox product case — a written recommendation, not a SQL lab.",
  },
  labOmission: "This course does not use SkyLab SQL Practice. Practice is the Retail Operations Case: interview notes, an exception log, and a written product case saved in the project workspace.",
  afterEnrol: "SkyLab opens Product Management at the first lesson.",
  ctaTitle: "Start Product Management",
}

const PYTHON_PROGRAMMING_PROFILE: CourseProductProfile = {
  slug: PYTHON_PROGRAMMING_SLUG,
  tools: ["Python 3.11+", "ETL Data Pipelines", "Pytest Automation", "JSON & CSV Processing"],
  prerequisite: "Basic familiarity with files and command-line navigation.",
  datasets: [
    {
      filename: "settlement_feed_2026_q2.jsonl",
      detail: "Synthetic multi-gateway settlement feed with duplicate webhook retries and malformed currency rows.",
    },
  ],
  learningSteps: [
    { label: "Learning", detail: "15 authored engineering lessons in SkyLab covering data structures, ETL validation, and CLI packaging." },
    { label: "Practice", detail: "Checkpoint quizzes and interactive engineering trade-off scenarios." },
    { label: "Assignment", detail: "Idempotent ingestion, dead-letter quarantine, and pytest test suites." },
    { label: "Capstone", detail: "Python Transaction Pipeline & Anomaly Audit saved in your project studio." },
  ],
  faq: [
    SHARED_FAQ_PAYMENT,
    SHARED_FAQ_CERT,
    {
      q: "What do I build in the Capstone Project Studio?",
      a: "You specify and verify an idempotent settlement ingestion pipeline (`python-pipeline-audit`) with composite deduplication keys, quarantine logging, and pytest coverage.",
    },
  ],
  practiceIntro: "Practice centres on production Python ETL reliability, schema validation, and automated testing.",
  visual: "northwind",
  lab: null,
  project: {
    label: "Open project studio",
    href: "/os/projects/python-programming/python-pipeline-audit",
    note: "Python Transaction Pipeline & Anomaly Audit — 6-task engineering project studio.",
  },
  labOmission: null,
  afterEnrol: "SkyLab opens Python Programming & Automation at the first lesson.",
  ctaTitle: "Start Python Programming",
}

const DATA_SCIENCE_AI_PROFILE: CourseProductProfile = {
  slug: DATA_SCIENCE_AI_SLUG,
  tools: ["Python / scikit-learn", "SQL & tabular cohorts", "Model evaluation notebooks"],
  prerequisite: "Foundational SQL or Python data manipulation.",
  datasets: [
    {
      filename: "subscription_cohorts_2026.csv",
      detail: "Point-in-time B2B SaaS subscription cohorts with temporal cutoff windows and retention outreach constraints.",
    },
  ],
  learningSteps: [
    { label: "Learning", detail: "15 authored lessons covering EDA, point-in-time feature engineering, and model calibration." },
    { label: "Practice", detail: "Leakage audits, Precision@K calculations, and case cold-calls." },
    { label: "Assignment", detail: "Out-of-time validation splits, threshold economics, and PSI drift playbooks." },
    { label: "Capstone", detail: "Customer Churn Cohort & Out-of-Time Validation Case in the project studio." },
  ],
  faq: [
    SHARED_FAQ_PAYMENT,
    SHARED_FAQ_CERT,
    {
      q: "What do I build in the Capstone Project Studio?",
      a: "You complete the Customer Churn Cohort & Out-of-Time Validation Case (`churn-cohort-validation`), eliminating target leakage and aligning Precision@Top-500 with retention ROI.",
    },
  ],
  practiceIntro: "Practice focuses on leakage-free temporal validation, calibrated probabilities, and decision economics.",
  visual: "northwind",
  lab: null,
  project: {
    label: "Open project studio",
    href: "/os/projects/data-science-ai/churn-cohort-validation",
    note: "Customer Churn Cohort & Out-of-Time Validation Case — 6-task ML validation studio.",
  },
  labOmission: null,
  afterEnrol: "SkyLab opens Data Science & AI at the first lesson.",
  ctaTitle: "Start Data Science & AI",
}

const GENERATIVE_AI_PROFILE: CourseProductProfile = {
  slug: GENERATIVE_AI_SLUG,
  tools: ["Structured JSON prompts", "Hybrid BM25 + Vector RAG", "LLM evaluation harnesses"],
  prerequisite: "Working knowledge of APIs and JSON schemas.",
  datasets: [
    {
      filename: "enterprise_policy_corpus_v2.json",
      detail: "Synthetic enterprise SOP and refund policy corpus for testing section-aware chunking and citation grounding.",
    },
  ],
  learningSteps: [
    { label: "Learning", detail: "15 authored lessons on prompt contracts, hybrid RAG, evaluation harnesses, and token FinOps." },
    { label: "Practice", detail: "Citation verification checks, prompt-injection audits, and architecture cold-calls." },
    { label: "Assignment", detail: "Golden 100-query evaluation rubrics, abstention rules, and latency/cost budgets." },
    { label: "Capstone", detail: "Enterprise Policy RAG Grounding & Citation Audit in the project studio." },
  ],
  faq: [
    SHARED_FAQ_PAYMENT,
    SHARED_FAQ_CERT,
    {
      q: "What do I build in the Capstone Project Studio?",
      a: "You complete the Enterprise Policy RAG Grounding & Citation Audit (`enterprise-rag-evaluation`) with hybrid retrieval, citation verification, and FinOps guardrails.",
    },
  ],
  practiceIntro: "Practice focuses on grounded retrieval, citation verification, prompt security, and token unit economics.",
  visual: "harbor-desk",
  lab: null,
  project: {
    label: "Open project studio",
    href: "/os/projects/generative-ai/enterprise-rag-evaluation",
    note: "Enterprise Policy RAG Grounding & Citation Audit — 6-task AI systems studio.",
  },
  labOmission: null,
  afterEnrol: "SkyLab opens Generative AI & LLM Systems at the first lesson.",
  ctaTitle: "Start Generative AI & LLM Systems",
}

const FULL_STACK_WEB_PROFILE: CourseProductProfile = {
  slug: FULL_STACK_WEB_SLUG,
  tools: ["React 19 + TypeScript", "Express + Zod", "PostgreSQL + Prisma"],
  prerequisite: "Foundational JavaScript/TypeScript and HTML/CSS.",
  datasets: [
    {
      filename: "wallet_ledger_spec_v1.sql",
      detail: "Transactional wallet ledger schema and concurrent payment webhook test vectors.",
    },
  ],
  learningSteps: [
    { label: "Learning", detail: "15 authored lessons covering relational schemas, typed REST APIs, RBAC/CSRF, and React state resilience." },
    { label: "Practice", detail: "Concurrency debugging, IDOR security checks, and architecture cold-calls." },
    { label: "Assignment", detail: "Idempotent webhook handlers, Zod boundary contracts, and accessible UI state flows." },
    { label: "Capstone", detail: "Full-Stack Idempotent Wallet & Webhook Spec in the project studio." },
  ],
  faq: [
    SHARED_FAQ_PAYMENT,
    SHARED_FAQ_CERT,
    {
      q: "What do I build in the Capstone Project Studio?",
      a: "You complete the Full-Stack Idempotent Wallet & Webhook Spec (`idempotent-ledger-architecture`) spanning atomic Prisma transactions, Zod validation, and resilient React UI states.",
    },
  ],
  practiceIntro: "Practice centres on end-to-end type safety, transactional database invariants, and production security.",
  visual: "harbor-desk",
  lab: null,
  project: {
    label: "Open project studio",
    href: "/os/projects/full-stack-web/idempotent-ledger-architecture",
    note: "Full-Stack Idempotent Wallet & Webhook Spec — 6-task system architecture studio.",
  },
  labOmission: null,
  afterEnrol: "SkyLab opens Full Stack Web Engineering at the first lesson.",
  ctaTitle: "Start Full Stack Web Engineering",
}

const PROFILES: Record<string, CourseProductProfile> = {
  [FLAGSHIP_COURSE_SLUG]: DATA_ANALYTICS_PROFILE,
  [PRODUCT_MANAGEMENT_SLUG]: PRODUCT_MANAGEMENT_PROFILE,
  [PYTHON_PROGRAMMING_SLUG]: PYTHON_PROGRAMMING_PROFILE,
  [DATA_SCIENCE_AI_SLUG]: DATA_SCIENCE_AI_PROFILE,
  [GENERATIVE_AI_SLUG]: GENERATIVE_AI_PROFILE,
  [FULL_STACK_WEB_SLUG]: FULL_STACK_WEB_PROFILE,
}

export function courseProductProfile(slug: string): CourseProductProfile | null {
  return PROFILES[slug] ?? null
}

export function authoredCourseList() {
  return courses.filter((course) => isAuthoredCourse(course.slug))
}

export { FLAGSHIP_COURSE_SLUG, PRODUCT_MANAGEMENT_SLUG }
