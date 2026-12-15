import { readFileSync } from "node:fs"

function readRelease(): string {
  const override = process.env.SKYLENT_RELEASE_SHA?.trim()
  if (override && /^[a-f0-9]{7,40}$/i.test(override)) return override
  try {
    const stamp = readFileSync(new URL("../web-release.txt", import.meta.url), "utf8").trim()
    if (/^(?:[a-f0-9]{40}|web-(?:\d{8}T\d{6}Z-)?[a-f0-9]{16})$/i.test(stamp)) return stamp
  } catch {
    // The uncompiled development server has no build stamp.
  }
  return "unknown"
}

export const webRelease = readRelease()
