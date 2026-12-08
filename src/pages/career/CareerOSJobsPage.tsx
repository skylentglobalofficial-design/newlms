import { useCallback, useEffect, useState } from "react"
import { C, T } from "../../tokens"
import { careerAccent } from "../../components/career/career-accent"
import { useJobBoard } from "../../hooks/useJobBoard"
import { saveJob, unsaveJob, listApplications, fetchJob, type JobListing } from "../../lib/career-api"
import JobSearchSurface from "../../components/career/JobSearchSurface"
import JobResultRow from "../../components/career/JobResultRow"
import JobDetailPanel from "../../components/career/JobDetailPanel"
import { FeedbackBanner, LoadingBlock, PageHead, secondaryButtonStyle } from "../../components/career/section-ui"

const accent = careerAccent

export default function CareerOSJobsPage() {
  const board = useJobBoard()
  const [savePendingId, setSavePendingId] = useState<string | null>(null)
  const [appliedJobIds, setAppliedJobIds] = useState<Set<string>>(new Set())
  const [sharedJobIds, setSharedJobIds] = useState<Set<string>>(new Set())
  const [detailJob, setDetailJob] = useState(board.selectedJob)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    void listApplications()
      .then(apps => {
        setAppliedJobIds(new Set(apps.filter(a =>a.jobId).map(a =>a.jobId!)))
        setSharedJobIds(new Set(apps.filter(a =>a.jobId && a.sharedWithEmployer).map(a =>a.jobId!)))
      })
      .catch(() => setActionError("Could not load your application status. Refresh before applying."))
  }, [])

  useEffect(() => {
    if (!board.selectedJobId) {
      setDetailJob(null)
      return
    }
    if (board.selectedJob?.id === board.selectedJobId) {
      setDetailJob(board.selectedJob)
      return
    }
    let current = true
    void fetchJob(board.selectedJobId)
      .then(job => { if (current) setDetailJob(job) })
      .catch(() => { if (current) setDetailJob(board.selectedJob) })
    return () => { current = false }
  }, [board.selectedJobId, board.selectedJob])

  const toggleSave = useCallback(async (jobId: string, currentlySaved: boolean) => {
    setActionError(null)
    setSavePendingId(jobId)
    try {
      if (currentlySaved) {
        await unsaveJob(jobId)
      } else {
        await saveJob(jobId)
      }
      board.updateSavedState(jobId, !currentlySaved)
      if (board.view === "saved" && currentlySaved) {
        board.setSelectedJobId(null)
        setDetailJob(null)
      } else if (detailJob?.id === jobId) {
        setDetailJob((prev: JobListing | null) =>prev ? { ...prev, saved: !currentlySaved } : prev)
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not update saved job. Try again.")
    } finally {
      setSavePendingId(null)
    }
  }, [board, detailJob?.id])

  function handleToggleSaveForJob(jobId: string, saved: boolean) {
    void toggleSave(jobId, saved).catch(() =>undefined)
  }

  const canLoadMore = board.view === "browse"
    && board.meta.offset + board.meta.limit < board.meta.total

  return (
    <div className="career-jobs-page cos-work" style={{ maxWidth: 1200, margin: "0 auto", minWidth: 0, overflowX: "hidden" }}>
      <PageHead
        eyebrow="Career Portfolio · Opportunities"
        title="Find opportunities"
        lead="Browse published roles, save listings and submit applications through the employer workflow."
      />

      {actionError ? <FeedbackBanner tone="error" message={actionError} /> : null}
        <>
          <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
            {(["browse", "saved"] as const).map(tab => {
              const active = board.view === tab
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() =>board.setView(tab)}
                  aria-pressed={active}
                  style={{
                    minHeight: 40,
                    padding: "0 16px",
                    borderRadius: T.rControl,
                    border: `1px solid ${active ? C.ink : T.lineDark}`,
                    background: C.cream,
                    color: active ? C.ink : C.slate,
                    fontSize: 13,
                    fontWeight: active ? 600 : 500,
                    cursor: "pointer",
                    fontFamily: "var(--font-body)",
                  }}
                >
                  {tab === "browse" ? "Employer Portal Listings" : "Saved jobs"}
                </button>
              )
            })}
          </div>

          {board.view === "browse" && (
            <JobSearchSurface
              filters={board.filters}
              onChange={board.setFilters}
              onSearch={() =>void board.reload()}
              disabled={board.loading}
            />
          )}

          {board.error && (
            <div style={{ marginBottom: 16 }}>
              <FeedbackBanner tone="error" message={board.error} />
              <button
                type="button"
                onClick={() =>void board.reload()}
                style={{ ...secondaryButtonStyle, marginTop: 10 }}
              >
                Retry
              </button>
            </div>
          )}

          <div className="career-jobs-layout" style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) minmax(280px, 380px)",
            gap: "clamp(16px, 2vw, 24px)",
            alignItems: "start",
          }}>
            <div className="career-jobs-results" style={{ minWidth: 0 }}>
              {board.loading ? (
                <LoadingBlock label="Loading roles…" />
              ) : (
                <>
                  {!board.error && board.displayedJobs.length === 0 ? (
                    <section className="cos-access-panel"><h2>{board.view === "saved" ? "No saved jobs" : "No matching roles"}</h2><p>{board.view === "saved" ? "Browse published roles and save the ones you want to revisit." : "Try different search filters or return when an employer publishes a role."}</p></section>
                  ) : null}
                  {board.displayedJobs.map(job => (
                    <JobResultRow
                      key={job.id}
                      job={job}
                      selected={job.id === board.selectedJobId}
                      onSelect={() =>board.setSelectedJobId(job.id)}
                      onToggleSave={() =>handleToggleSaveForJob(job.id, Boolean(job.saved))}
                      savePending={savePendingId === job.id}
                    />
                  ))}
                  {canLoadMore && (
                    <button
                      type="button"
                      onClick={() =>void board.loadMore()}
                      disabled={board.loadingMore}
                      style={{
                        width: "100%",
                        marginTop: 4,
                        padding: "12px",
                        borderRadius: T.rControl,
                        border: `1px solid ${T.lineDark}`,
                        background: C.cream,
                        color: accent.text,
                        fontSize: 13,
                        cursor: "pointer",
                        fontFamily: "var(--font-body)",
                      }}
                    >
                      {board.loadingMore ? "Loading…" : "Load more"}
                    </button>
                  )}
                </>
              )}
            </div>

            <aside className="career-jobs-detail" style={{ minWidth: 0, position: "sticky", top: 20 }}>
              {detailJob && board.displayedJobs.some(job => job.id === detailJob.id) ? (
                <JobDetailPanel
                  job={detailJob}
                  onToggleSave={() =>handleToggleSaveForJob(detailJob.id, Boolean(detailJob.saved))}
                  savePending={savePendingId === detailJob.id}
                  alreadyApplied={appliedJobIds.has(detailJob.id)}
                  alreadyShared={sharedJobIds.has(detailJob.id)}
                  onApplied={() =>setAppliedJobIds(prev =>new Set(prev).add(detailJob.id))}
                  onShared={() =>setSharedJobIds(prev =>new Set(prev).add(detailJob.id))}
                />
              ) : null}
            </aside>
          </div>
        </>
    </div>
  )
}
