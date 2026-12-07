import { apiV1 } from "./api-base"
import { ensureCsrfToken } from "./auth-api"
import { parseApiJson } from "./http"
import type { DegreeLevel, DeliveryMode } from "./degrees"
import { notifyPublicCatalogueChange } from "./catalogue-updates"

export type DegreePublicationStatus = "DRAFT" | "PUBLISHED" | "COMING_SOON" | "ARCHIVED"
export type DegreeInstitutionRecord = {
  slug: string
  name: string
  awardingBody?: string | null
  city?: string | null
  country?: string | null
  verified?: boolean
}
export type AdminDegreeRecord = {
  slug: string
  title: string
  level: DegreeLevel
  deliveryMode: DeliveryMode
  discipline: string
  status: DegreePublicationStatus
  sample: boolean
  description?: string | null
  duration?: string | null
  eligibility?: string | null
  tuitionFee?: string | null
  intake?: string | null
  skills: string[]
  careerRoles: string[]
  curriculum?: unknown
  institution?: DegreeInstitutionRecord | null
  updatedAt?: string
}
export type DegreeWriteInput = Omit<AdminDegreeRecord, "institution" | "updatedAt"> & { institutionSlug?: string }

async function readPage<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  const rows: T[] = []
  for (let offset = 0; ; offset += 100) {
    const response = await fetch(apiV1() + "/degrees" + path + "?limit=100&offset=" + offset, { credentials: "include", signal })
    const payload = await parseApiJson<{ data: T[]; pagination?: { hasMore?: boolean } }>(response)
    if (!Array.isArray(payload?.data)) throw new Error("The degree catalogue returned an invalid response.")
    rows.push(...payload.data)
    if (!payload.pagination?.hasMore || !payload.data.length) return rows
  }
}
export function fetchAdminDegrees(signal?: AbortSignal) { return readPage<AdminDegreeRecord>("/admin/all", signal) }
export function fetchDegreeInstitutions(signal?: AbortSignal) { return readPage<DegreeInstitutionRecord>("/institutions", signal) }

async function writeDegreeResource<T>(path: string, method: "POST" | "PATCH", body: unknown): Promise<T> {
  const token = await ensureCsrfToken()
  const response = await fetch(apiV1() + "/degrees" + path, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
    body: JSON.stringify(body),
  })
  const payload = await parseApiJson<{ data: T }>(response)
  if (!payload?.data) throw new Error("The server did not confirm the saved record.")
  return payload.data
}
export async function saveDegreeRecord(input: DegreeWriteInput, existingSlug?: string, expectedUpdatedAt?: string): Promise<AdminDegreeRecord> {
  const { slug: _slug, ...body } = input
  const saved = existingSlug
    ? await writeDegreeResource<AdminDegreeRecord>("/admin/" + encodeURIComponent(existingSlug), "PATCH", { ...body, expectedUpdatedAt })
    : await writeDegreeResource<AdminDegreeRecord>("/admin", "POST", input)
  notifyPublicCatalogueChange("degrees")
  return saved
}
export function createDegreeInstitution(input: {
  slug: string; name: string; awardingBody?: string; city?: string; country?: string
}): Promise<DegreeInstitutionRecord> {
  return writeDegreeResource("/admin/institutions", "POST", input)
}
