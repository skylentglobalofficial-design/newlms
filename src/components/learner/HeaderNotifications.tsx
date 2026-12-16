import { useCallback, useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "../../context/AuthContext"
import { fetchMyCertificates, type SkylentCertificate } from "../../lib/skylent-api"
import { apiV1 } from "../../lib/api-base"
import { parseApiJson } from "../../lib/http"
import {
  buildNotificationItems,
  type LearnerDoubtRecord,
  type SkylentNotificationItem,
} from "../../lib/learner-notifications"

export {
  buildNotificationItems,
  type LearnerDoubtRecord,
  type SkylentNotificationItem,
}

async function fetchLearnerDoubts(signal?: AbortSignal): Promise<LearnerDoubtRecord[]> {
    const response = await fetch(`${apiV1()}/lms/doubts/mine`, {
      credentials: "include",
      signal,
    })
    const body = await parseApiJson<{ data: LearnerDoubtRecord[] }>(response)
    const rows = body.data ?? []
    return rows
}
function readSeenIds(userId: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(`skylent:notifications:read:${userId}`)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? new Set(parsed.filter((x): x is string => typeof x === "string")) : new Set()
  } catch {
    return new Set()
  }
}

function writeSeenIds(userId: string, ids: Set<string>): void {
  try {
    window.localStorage.setItem(`skylent:notifications:read:${userId}`, JSON.stringify([...ids]))
  } catch {
    // ignore storage quota errors
  }
}

export function HeaderNotifications({ variant = "public" }: { variant?: "public" | "dashboard" }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const rootRef = useRef<HTMLDivElement>(null)

  const [doubts, setDoubts] = useState<LearnerDoubtRecord[]>([])
  const [certificates, setCertificates] = useState<SkylentCertificate[]>([])

  const [openMenu, setOpenMenu] = useState<"notifications" | null>(null)
  const [seenIds, setSeenIds] = useState<Set<string>>(() => (user ? readSeenIds(user.id) : new Set()))

  useEffect(() => {
    if (!user) return
    setSeenIds(readSeenIds(user.id))
  }, [user])

  const refreshData = useCallback(async (signal?: AbortSignal) => {
    if (!user) return
    const [doubtsRes, certsRes] = await Promise.allSettled([
      fetchLearnerDoubts(signal),
      fetchMyCertificates(signal),
    ])
    if (signal?.aborted) return

    if (doubtsRes.status === "fulfilled") {
      setDoubts(doubtsRes.value)
    }

    if (certsRes.status === "fulfilled") {
      setCertificates(certsRes.value)
    }
  }, [user])

  useEffect(() => {
    if (!user || user.role !== "student") return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void refreshData(controller.signal)
    }, 0)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [user, refreshData])

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpenMenu(null)
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenMenu(null)
    }
    document.addEventListener("mousedown", handleOutside)
    window.addEventListener("keydown", handleKey)
    return () => {
      document.removeEventListener("mousedown", handleOutside)
      window.removeEventListener("keydown", handleKey)
    }
  }, [])

  if (!user || user.role !== "student") return null

  const notifications = buildNotificationItems({
    doubts,
    certificates,
  })

  const unreadCount = notifications.filter((item) => !seenIds.has(item.id)).length
  function markAllRead() {
    if (!user) return
    const next = new Set(seenIds)
    for (const item of notifications) next.add(item.id)
    setSeenIds(next)
    writeSeenIds(user.id, next)
  }

  function handleNotificationClick(item: SkylentNotificationItem) {
    if (user) {
      const next = new Set(seenIds)
      next.add(item.id)
      setSeenIds(next)
      writeSeenIds(user.id, next)
    }
    setOpenMenu(null)
    navigate(item.href)
  }

  return (
    <div
      ref={rootRef}
      className={`skn-UtilityCluster skn-UtilityCluster--${variant}`}
      style={{ display: "inline-flex", alignItems: "center", gap: 8, position: "relative" }}
    >
      {/* Notification Bell */}
      <div style={{ position: "relative" }}>
        <button
          type="button"
          className="skn__notif-btn"
          aria-expanded={openMenu === "notifications"}
          aria-haspopup="dialog"
          aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
          onClick={() => {
            const next = openMenu === "notifications" ? null : "notifications"
            setOpenMenu(next)
            if (next === "notifications") void refreshData()
          }}
          style={{
            position: "relative",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 36,
            height: 36,
            borderRadius: 999,
            border: "1px solid rgba(148, 163, 184, 0.35)",
            background: "transparent",
            color: "inherit",
            cursor: "pointer",
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          {unreadCount > 0 ? (
            <span
              aria-hidden="true"
              style={{
                position: "absolute",
                top: -3,
                right: -3,
                minWidth: 18,
                height: 18,
                padding: "0 5px",
                borderRadius: 999,
                background: "#dc2626",
                color: "#ffffff",
                fontSize: 11,
                fontWeight: 700,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          ) : null}
        </button>

        {openMenu === "notifications" ? (
          <div
            role="dialog"
            aria-label="Notifications"
            style={{
              position: "absolute",
              right: 0,
              top: "calc(100% + 8px)",
              width: 350,
              maxWidth: "92vw",
              background: "#ffffff",
              color: "var(--sk-public-ink,#0f172a)",
              border: "1px solid var(--sk-public-line,#e2e8f0)",
              borderRadius: 12,
              boxShadow: "0 16px 36px rgba(15, 23, 42, 0.14)",
              padding: 16,
              zIndex: 1200,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <strong style={{ fontSize: 14 }}>Notifications</strong>
              {unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={markAllRead}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--sk-public-brand,#4C1D95)",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  Mark all read
                </button>
              ) : null}
            </div>

            {notifications.length > 0 ? (
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8, maxHeight: 260, overflowY: "auto" }}>
                {notifications.slice(0, 10).map((item) => {
                  const isUnread = !seenIds.has(item.id)
                  const badgeIcon =
                      item.kind === "faculty_reply"
                        ? "TA"
                        : item.kind === "certificate"
                          ? "CERT"
                          : "⏱️"
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleNotificationClick(item)}
                        style={{
                          width: "100%",
                          textAlign: "left",
                          padding: "9px 10px",
                          borderRadius: 8,
                          border: isUnread ? "1px solid color-mix(in srgb,var(--sk-public-brand,#4C1D95) 35%,transparent)" : "1px solid var(--sk-public-line,#e2e8f0)",
                          background: isUnread ? "color-mix(in srgb,var(--sk-public-brand,#4C1D95) 5%,transparent)" : "var(--sk-public-wash,#f8fafc)",
                          cursor: "pointer",
                          display: "grid",
                          gap: 3,
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: "var(--sk-public-ink,#0f172a)" }}>
                            {badgeIcon} {item.title}
                          </span>
                          {isUnread ? (
                            <span style={{ width: 7, height: 7, borderRadius: 999, background: "var(--sk-public-brand,#4C1D95)", flexShrink: 0 }} />
                          ) : null}
                        </div>
                        <span style={{ fontSize: 12, color: "var(--sk-public-ink,#334155)", lineHeight: 1.4 }}>{item.detail}</span>
                        <span style={{ fontSize: 11, color: "var(--sk-public-muted,#64748b)" }}>
                          {new Date(item.timestamp).toLocaleDateString()}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p style={{ fontSize: 12, color: "var(--sk-public-muted,#64748b)", margin: 0, lineHeight: 1.5 }}>
                No notifications yet. Replies from your mentor and new certificates will appear here.
              </p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}
