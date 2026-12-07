import type { UserRole } from "../context/AuthContext"
import { roleRoute } from "./auth-routing"

type TeachingSample = {
  conceptTitle: string
  concept: string
  question: string
  choices: ReadonlyArray<{ label: string; correct: boolean }>
  planSteps: readonly string[]
}

/** Revalidation creates new objects even when the teaching material is unchanged. */
export function aiSampleRevisions(sample: TeachingSample) {
  return {
    practice: JSON.stringify([sample.conceptTitle, sample.concept, sample.question, sample.choices.map(choice => [choice.label, choice.correct])]),
    plan: JSON.stringify([sample.conceptTitle, sample.planSteps]),
  }
}

/** Public actions describe the destination; an enrolled lesson still takes precedence. */
export function skyAILearningAction(role: UserRole | null, resumeHref?: string) {
  if (!role) return { href: "/login", label: "Sign in to learn", returnTo: resumeHref }
  if (resumeHref) return { href: resumeHref, label: "Continue your lesson", returnTo: undefined }
  return { href: roleRoute(role), label: role === "student" ? "Open my learning" : "Open my dashboard", returnTo: undefined }
}

export function appendSampleTakeaway(note: string, summary: string, limit = 1200) {
  if (note.includes(summary)) return { note, status: "already-present" as const }
  const next = note.trim() ? `${note.trimEnd()}\n\n${summary}` : summary
  // Never truncate a visitor's own writing or silently add only part of a takeaway.
  if (next.length > limit) return { note, status: "too-long" as const }
  return { note: next, status: "added" as const }
}
