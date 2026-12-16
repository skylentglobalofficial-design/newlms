export type LearnerDoubtRecord = {
  id: string
  courseSlug: string
  lessonKey: string
  lessonTitle: string
  question: string
  status: "open" | "resolved"
  slaMinutes: number
  createdAt: string
  resolvedAt: string | null
  resolutionNote: string | null
}

export type CertificateNotificationInput = {
  code: string
  learnerName: string
  courseTitle: string
  courseSlug?: string | null
  verifyPath?: string
  issuedAt: string
  revoked?: boolean
}

export type SkylentNotificationItem = {
  id: string
  kind: "faculty_reply" | "doubt_open" | "certificate"
  title: string
  detail: string
  timestamp: string
  href: string
}

export function buildNotificationItems(input: {
  doubts: LearnerDoubtRecord[]
  certificates: CertificateNotificationInput[]
}): SkylentNotificationItem[] {
  const items: SkylentNotificationItem[] = []

  for (const doubt of input.doubts) {
    if (doubt.status === "resolved") {
      items.push({
        id: `doubt-resolved:${doubt.id}:${doubt.resolvedAt ?? doubt.createdAt}`,
        kind: "faculty_reply",
        title: `Faculty TA replied · ${doubt.lessonTitle}`,
        detail: doubt.resolutionNote || "Your lesson doubt has been reviewed and resolved.",
        timestamp: doubt.resolvedAt ?? doubt.createdAt,
        href: `/learn/${doubt.courseSlug}`,
      })
    } else {
      items.push({
        id: `doubt-open:${doubt.id}`,
        kind: "doubt_open",
        title: `Doubt in queue (${doubt.slaMinutes}-min SLA) · ${doubt.lessonTitle}`,
        detail: doubt.question,
        timestamp: doubt.createdAt,
        href: `/learn/${doubt.courseSlug}`,
      })
    }
  }

  for (const cert of input.certificates) {
    if (cert.revoked) continue
    items.push({
      id: `cert:${cert.code}`,
      kind: "certificate",
      title: `Certificate unlocked · ${cert.courseTitle}`,
      detail: `Credential ID ${cert.code} is ready for verification.`,
      timestamp: cert.issuedAt,
      href: cert.verifyPath || `/verify/${cert.code}`,
    })
  }

  return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp))
}
