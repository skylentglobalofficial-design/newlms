/**
 * One place that states what is real today. Screens read from here instead of hard-coding "Live".
 *
 * Rule: a capability is "live" only when the backend supports it AND it has been checked in production.
 * Anything not yet checked in production stays "development" and is flipped here, in one line, after the check.
 * Never mark something live because a design shows it.
 */
import type { TruthState } from "../components/skylent/primitives"

export type Capability =
  | "careerProfile"
  | "lessons"
  | "skillGaps"
  | "readiness"
  | "careerNextStep"
  | "projectsAndEvidence"
  | "portfolioSharing"
  | "certificates"
  | "openings"
  | "findMyPath"
  | "lessonAi"
  | "siteAi"
  | "careerAi"
  | "degrees"
  | "enquiries"

export const TRUTH: Record<Capability, { state: TruthState; note: string }> = {
  careerProfile: { state: "live", note: "Career profile endpoints exist, but Skylent Career Support stays locked unless a CareerOsAccess row is granted. Signup does not create one." },
  // The LMS: enrolment, lessons, checks, assignments and progress, and the lab and project inside the flagship course.
  lessons: { state: "live", note: "Enrolment, lessons and lesson progress in the LMS; the Data Analytics flagship runs end to end." },
  // No role catalogue or required-skill data exists in the backend, so nothing can be compared.
  skillGaps: { state: "development", note: "No required skills catalogue for target roles; job-specific matching is a separate capability." },
  readiness: { state: "development", note: "No readiness score is calculated anywhere." },
  // Computed in the browser from the LMS resume point and the career profile's completeness (both live endpoints).
  careerNextStep: { state: "live", note: "Read from the learner's resume point and profile completeness. Never a score." },
  projectsAndEvidence: { state: "live", note: "Learner projects and course workspaces exist; this does not imply public portfolio sharing." },
  portfolioSharing: { state: "development", note: "Shareable portfolio evidence records are not released as a finished product." },
  // Backend: POST /certificates/issue, GET /certificates/mine, GET /certificates/verify/:code are on main.
  // Flip to "live" once issue + verify have been checked on https://api.skylent.live.
  certificates: { state: "development", note: "Issue and verify endpoints exist; production issuance and verification still need confirmation." },
  openings: { state: "live", note: "Job board capability exists; published inventory must come from the actual jobs API, not a static availability claim." },
  findMyPath: { state: "live", note: "Runs in the browser on the learner's answers; it is rule-based, not AI." },
  lessonAi: { state: "live", note: "Available inside lessons when the server has an AI key configured; the panel reports when it is not." },
  // Backend: POST /reva/chat (legacy internal name). Flip to "live" after a production check.
  siteAi: { state: "development", note: "Site-wide assistant endpoint exists; production availability has not been confirmed." },
  careerAi: { state: "development", note: "No AI endpoint has career context yet." },
  degrees: { state: "sample", note: "No degree data in the backend. Degree routes are sample listings." },
  enquiries: { state: "development", note: "POST /enquiries exists; production availability has not been confirmed." },
}

export function truthOf(capability: Capability): TruthState {
  return TRUTH[capability].state
}
