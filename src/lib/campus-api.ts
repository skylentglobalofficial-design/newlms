import { apiV1 } from "./api-base"
import { ensureCsrfToken } from "./auth-api"
import { parseApiJson } from "./http"

export async function campusRequest<T>(path: string, body?: unknown) {
  const options: RequestInit = { credentials: "include" }
  if (body !== undefined) {
    options.method = "POST"
    options.headers = {
      "Content-Type": "application/json",
      "X-CSRF-Token": await ensureCsrfToken(),
    }
    options.body = JSON.stringify(body)
  }
  const response = await fetch(apiV1() + "/campus/" + path, options)
  return (await parseApiJson<{ data: T }>(response)).data
}
