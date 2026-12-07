import { apiV1 } from "./api-base"
import { ensureCsrfToken } from "./auth-api"
import { parseApiJson } from "./http"
import { notifyPublicCatalogueChange } from "./catalogue-updates"

export const ADMIN_PROGRAM_TYPES = ["SCHOOLING", "UNDERGRADUATE", "POSTGRADUATE", "EXAM_PREP", "WEBINAR", "CERTIFICATE", "PROFESSIONAL"] as const
export type AdminProgramType = typeof ADMIN_PROGRAM_TYPES[number]
export type AdminProgramAvailability = "OPEN" | "WAITLIST" | "COMING_SOON"
export type ProgramMetadataInput = {
  name: string; desc: string; outcome: string; duration: string; format: string; cert: string; level: string;
  programType: AdminProgramType; whoIsItFor: string[]; whatYouWillLearn: string[]; learningExperience: string[];
  examPattern: string | null; examSections: string[]; enrollmentStatus: AdminProgramAvailability | null;
  upcomingBatch: string; careerSupport: boolean | null; linkedCourseIds: string[]; catalogueVisible: boolean;
}
export type AdminProgramSummary = {
  id: string; slug: string; name: string; programType: AdminProgramType;
  enrollmentStatus: AdminProgramAvailability | null; updatedAt: string; linkedCourseCount: number; catalogueVisible: boolean;
}
export type AdminProgramCourse = { id: string; slug: string; title: string; publicationStatus: "PUBLISHED" | "DRAFT" }
export type AdminProgramOutline = {
  id: string; order: number; title: string; description: string | null; duration: string | null; topics: string[];
  nodes: Array<{ id: string; title: string; nodeType: string; duration: string | null }>;
}
export type AdminProgram = ProgramMetadataInput & {
  id: string; slug: string; updatedAt: string; createdAt: string; moduleCount: number; projectCount: number;
  linkedCourses: Array<AdminProgramCourse & { sortOrder: number }>; legacyCurriculum: AdminProgramOutline[];
}

export class ProgramContentRequestError extends Error {
  constructor(message: string, public issues: Array<{ path: string; message: string }> = []) { super(message) }
}
async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers["Content-Type"] = "application/json"
  if (method !== "GET") headers["X-CSRF-Token"] = await ensureCsrfToken()
  const response = await fetch(apiV1() + "/admin/programs" + path, {
    method, credentials: "include", cache: "no-store", headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const details = response.ok ? null : await response.clone().json().catch(() => null) as { issues?: Array<{ path: string; message: string }> } | null
  try {
    const payload = await parseApiJson<{ data: T }>(response)
    return payload.data
  } catch (cause) {
    throw new ProgramContentRequestError(cause instanceof Error ? cause.message : "Programme request failed.", details?.issues ?? [])
  }
}

export function listAdminPrograms() { return request<AdminProgramSummary[]>("") }
export function listAdminProgramCourses() { return request<AdminProgramCourse[]>("/courses") }
export function getAdminProgram(id: string) { return request<AdminProgram>("/" + encodeURIComponent(id)) }
export async function createAdminProgram(content: ProgramMetadataInput & { slug: string }) {
  const program = await request<AdminProgram>("", "POST", content)
  notifyPublicCatalogueChange("programs")
  return program
}
export async function updateAdminProgram(id: string, content: ProgramMetadataInput, expectedUpdatedAt: string) {
  const program = await request<AdminProgram>("/" + encodeURIComponent(id), "PUT", { ...content, expectedUpdatedAt })
  notifyPublicCatalogueChange("programs")
  return program
}
export function newProgramMetadata(): ProgramMetadataInput {
  return {
    name: "", desc: "", outcome: "", duration: "", format: "", cert: "", level: "",
    programType: "PROFESSIONAL", whoIsItFor: [], whatYouWillLearn: [], learningExperience: [],
    examPattern: null, examSections: [], enrollmentStatus: "COMING_SOON", upcomingBatch: "", careerSupport: null, linkedCourseIds: [], catalogueVisible: true,
  }
}
export function programMetadata(program: AdminProgram): ProgramMetadataInput {
  const { name, desc, outcome, duration, format, cert, level, programType, whoIsItFor, whatYouWillLearn,
    learningExperience, examPattern, examSections, enrollmentStatus, upcomingBatch, careerSupport, linkedCourseIds } = program
  return { name, desc, outcome, duration, format, cert, level, programType, whoIsItFor, whatYouWillLearn,
    learningExperience, examPattern, examSections, enrollmentStatus, upcomingBatch, careerSupport, linkedCourseIds, catalogueVisible: program.catalogueVisible !== false }
}
