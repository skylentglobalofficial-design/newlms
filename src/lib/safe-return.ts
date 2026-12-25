/**
 * Same rules as server/src/lib/safe-redirect.ts. A return path must stay on this site.
 * Query strings and hashes are allowed. Protocols, protocol-relative URLs, and
 * backslashes are not.
 */
export function sanitizeReturnTo(returnTo: unknown): string | null {
  if (typeof returnTo !== "string") return null
  const trimmed = returnTo.trim()
  if (!trimmed.startsWith("/")) return null
  if (trimmed.startsWith("//") || /[\u0000-\u001f]/.test(trimmed)) return null
  if (trimmed.includes("://")) return null
  if (trimmed.includes("\\")) return null
  return trimmed
}

// A URL parameter is visitor-controlled. Keep private role redirects in router
// state and permit only the public funnel and checkout as query destinations.
export function visitorReturnTo(value:unknown):string|null {
  const safe=sanitizeReturnTo(value)
  if(!safe)return null
  const path=new URL(safe,"https://skylent.live").pathname
  if(path!==safe.split(/[?#]/,1)[0])return null
  return /^\/(?:courses|education|tracks|certifications|programmes|sprint|diagnostic|colleges|skylab|labs|about|team|verify|contact|terms|privacy)(?:\/|$)/.test(path)
    ||safe.startsWith("/checkout?")||path==="/" ? safe : null
}

export function loginFor({pathname,search,hash}:Pick<Location,"pathname"|"search"|"hash">) {
  const target=visitorReturnTo(pathname+search+hash)
  if(!target||target==="/")return "/login"
  return "/login?"+new URLSearchParams({returnTo:target})
}
