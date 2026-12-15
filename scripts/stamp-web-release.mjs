// Hostinger can deploy an archive with no Git metadata. Fingerprint the actual
// output in that case. Keep this independent of the native app update stamp.
import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"

function checkoutSha() {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()
  try {
    if (git("rev-parse", "--show-toplevel") !== resolve(".")) return
    git("diff", "--quiet", "HEAD", "--")
    return git("rev-parse", "--verify", "HEAD")
  } catch {
    return
  }
}

function fingerprint() {
  const hash = createHash("sha256")
  if (existsSync("dist/index.html")) hash.update(readFileSync("dist/index.html"))
  for (const file of readdirSync("server/dist", { recursive: true }).filter(f => f.endsWith(".js")).sort()) {
    hash.update(file).update(readFileSync(resolve("server/dist", file)))
  }
  const builtAt = new Date().toISOString().slice(0, 19).replace(/[-:]/g, "") + "Z"
  return `web-${builtAt}-${hash.digest("hex").slice(0, 16)}`
}

const sha = checkoutSha()
const release = sha && /^[a-f0-9]{40}$/i.test(sha) ? sha : fingerprint()
writeFileSync("server/dist/web-release.txt", release + "\n")
console.log("Web release", release)
