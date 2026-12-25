import { ensureCsrfToken } from "./auth-api"
import { API_ROOT, parseApiJson } from "./http"

export type PublicWorkReceipt = {
  receiptId: string
  learnerName: string
  track: string
  challengeCompleted: string
  verifiedOutputSummary: string
  bugsCaught: string
  completedAt: string
  verifyPath: string
}

export async function submitWorkplaceSimulation(input: {
  learnerName: string
  partASql: string
  partBSql: string
  decisionNote: string
  timeTakenSec: number
  attempts: number
}): Promise<PublicWorkReceipt> {
  const token = await ensureCsrfToken()
  const response = await fetch(`${API_ROOT}/labs/workplace/submit`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
    body: JSON.stringify(input),
  })
  const parsed = await parseApiJson<{ data?: PublicWorkReceipt; error?: string }>(response)
  if (!response.ok || !parsed.data) {
    throw new Error(parsed.error || "The simulation could not be submitted.")
  }
  return parsed.data
}

export async function verifyWorkReceipt(
  receiptId: string,
  signal?: AbortSignal,
): Promise<{ valid: false } | ({ valid: true } & PublicWorkReceipt)> {
  const response = await fetch(`${API_ROOT}/labs/workplace/receipts/${encodeURIComponent(receiptId.trim().toUpperCase())}`, {
    signal,
  })
  if (response.status === 404) return { valid: false }
  if (response.status === 400) throw new Error("That does not look like a work receipt ID.")
  const parsed = await parseApiJson<{ data: { valid: true } & PublicWorkReceipt }>(response)
  return parsed.data
}
