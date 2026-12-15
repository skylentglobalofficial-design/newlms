/** Temporary public marketing maintenance. Not an authorization or API gate.
 * Shared by the production server and client router; no Node-only dependencies.
 * Canonical live host defaults to maintenance for this temporary release.
 * Explicit 0 reopens it; explicit 1 enables it on a production preview host too.
 */
export function publicMaintenanceEnabled(hostname: string | undefined, setting: string | undefined): boolean {
  if (setting === "0") return false
  if (setting === "1") return true
  const host = (hostname ?? "").trim().toLowerCase().replace(/:\d+$/, "")
  return host === "skylent.live" || host === "www.skylent.live"
}

const marketing = new Set([
  "preview", "diagnostic", "sprint", "tracks", "certifications", "skylab", "colleges", "business", "path", "find-my-path", "education", "exams", "programme", "programmes",
  "program", "programs", "skills", "institutions", "employers", "universities",
  "courses", "course", "workshops", "workshop", "event", "events", "degree", "degrees",
  "stories", "about", "blog",
])

export function isPublicMarketingPath(pathname: string): boolean {
  // Match React Router's case-insensitive public routes, including trailing slashes.
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/"
  if (path === "/" || path === "/index.html") return true
  return marketing.has(path.split("/")[1] ?? "")
}

export const MAINTENANCE_META = '<meta name="skylent-public-maintenance" content="1">'

export const MAINTENANCE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#f5f4f1">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<title>Skylent | Under construction</title>
<style>
*{box-sizing:border-box}html{color-scheme:light;background:#f5f4f1;color:#292731;font:16px/1.6 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}body{margin:0;min-height:100vh;min-height:100svh;display:flex;flex-direction:column}header,main,footer{width:min(1120px,calc(100% - 48px));margin-inline:auto}header{padding:26px 0;display:flex;align-items:center;gap:8px;font-size:25px;font-weight:650;letter-spacing:-.04em}header img{width:32px;height:32px;object-fit:contain;user-select:none;-webkit-user-drag:none}main{flex:1;display:grid;align-content:center;padding:56px 0 72px}main>div{max-width:690px}small{font-size:13px;font-weight:600;color:#583a95;letter-spacing:.09em;text-transform:uppercase}h1{font-size:clamp(37px,6vw,72px);font-weight:600;line-height:1.09;letter-spacing:-.045em;margin:14px 0 20px}p{font-size:clamp(16px,1.5vw,19px);max-width:54ch;color:#55515f;margin:0 0 28px}.links{display:flex;gap:12px;flex-wrap:wrap;align-items:center}a{color:#583a95;font-weight:600;text-underline-offset:4px}.primary{display:inline-flex;align-items:center;min-height:46px;padding:10px 20px;background:#583a95;color:white;border-radius:7px;text-decoration:none}a:focus-visible{outline:3px solid #583a95;outline-offset:4px}footer{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;padding:20px 0 26px;border-top:1px solid #d9d5df;color:#55515f;font-size:13px}footer div{display:flex;gap:18px;flex-wrap:wrap}footer a{color:#55515f} @media(max-width:480px){header,main,footer{width:calc(100% - 36px)}main{padding-block:36px 48px}}
</style>
</head>
<body>
<header><img src="/skylent-ribbon-mark.png" alt="" draggable="false" width="32" height="32">Skylent</header>
<main><div><small>Under construction</small><h1>We're building a better Skylent.</h1><p>Our public website is being refreshed. Existing learners can continue to access their workspace.</p><div class="links"><a class="primary" href="/login">Sign in to Skylent</a><a href="/verify">Verify a credential</a></div></div></main>
<footer><span>Built in India. Designed for a world that learns.</span><div><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/contact">Contact</a></div></footer>
</body></html>`
