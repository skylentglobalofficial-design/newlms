import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { C, T } from "../../tokens"
import { careerAccent } from "./career-accent"
import { GlassSurface } from "../foundation"
import { useInterviews } from "../../hooks/useInterviews"
import InterviewRoundRail from "./InterviewRoundRail"
import InterviewQuestionSurface from "./InterviewQuestionSurface"
import InterviewPracticeSurface from "./InterviewPracticeSurface"
import { formatInterviewDateTime, formatRoundStatus, formatRoundType } from "./interview-utils"
import { EmptyBlock, FeedbackBanner, LoadingBlock, PageHead, secondaryButtonStyle } from "./section-ui"

const accent = careerAccent

export default function InterviewWorkspace() {
  const board = useInterviews()
  const [selectedRoundId, setSelectedRoundId] = useState<string | null>(null)
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null)
  const [roleInput, setRoleInput] = useState("")

  useEffect(() => {
    if (board.rounds.length && !selectedRoundId) {
      setSelectedRoundId(board.rounds[0].id)
    }
  }, [board.rounds, selectedRoundId])

  const selectedRound = board.rounds.find(r => r.id === selectedRoundId) ?? null

  return (
    <div className="interview-workspace cos-work" style={{ maxWidth: 1100, margin: "0 auto", minWidth: 0, overflowX: "hidden" }}>
      <PageHead
        eyebrow="Career Portfolio · Interviews"
        title="Interview prep"
        lead="See your interview rounds, practice questions, and track your preparation."
      />

      {board.error && (
        <div style={{ marginBottom: 16 }}>
          <FeedbackBanner tone="error" message={board.error} />
          <button type="button" onClick={() => void board.reload()} style={{ ...secondaryButtonStyle, marginTop: 10 }}>
            Retry
          </button>
        </div>
      )}

      {board.loading ? (
        <LoadingBlock label="Loading interview workspace…" />
      ) : (
        <div className="interview-workspace-layout" style={{
          display: "grid",
          gridTemplateColumns: "minmax(220px, 280px) minmax(0, 1fr)",
          gap: "clamp(16px, 2vw, 24px)",
          alignItems: "start",
        }}>
          <aside style={{ minWidth: 0 }}>
            <InterviewRoundRail
              rounds={board.rounds}
              selectedId={selectedRoundId}
              onSelect={setSelectedRoundId}
            />
          </aside>

          <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
            {selectedRound ? (
              <GlassSurface className="cos-sheet" level={2} padding="18px 20px">
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
                  <div style={{ minWidth: 0 }}>
                    <h2 style={{ margin: "0 0 6px", fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 600, color: C.ink, wordBreak: "break-word" }}>
                      {selectedRound.title}
                    </h2>
                    <p style={{ margin: 0, color: C.slate, fontSize: 13.5 }}>
                      {formatRoundType(selectedRound.type)} · {formatRoundStatus(selectedRound.status)}
                      {selectedRound.scheduledAt ? ` · ${formatInterviewDateTime(selectedRound.scheduledAt)}` : ""}
                    </p>
                    {selectedRound.applicationId && (
                      <Link
                        to={`/career-os/applications/${selectedRound.applicationId}`}
                        style={{ display: "inline-block", marginTop: 8, color: accent.text, fontSize: 12.5, textDecoration: "none" }}
                      >
                        View linked application →
                      </Link>
                    )}
                  </div>
                  <Link
                    to={`/career-os/interviews/${selectedRound.id}`}
                    style={{ color: accent.text, fontSize: 13, textDecoration: "none", fontWeight: 600, flexShrink: 0 }}
                  >
                    Open round →
                  </Link>
                </div>
                {selectedRound.notes && (
                  <p style={{ margin: "14px 0 0", color: C.slate, fontSize: 14, lineHeight: 1.6, wordBreak: "break-word" }}>
                    {selectedRound.notes}
                  </p>
                )}
              </GlassSurface>
            ) : board.rounds.length === 0 ? null : (
              <EmptyBlock message="Select an interview round to prepare." />
            )}

            <GlassSurface className="cos-sheet" level={2} padding="18px 20px">
              <form onSubmit={event => { event.preventDefault(); setSelectedQuestionId(null); board.setCategoryFilter("ALL"); board.setDifficultyFilter("ALL"); board.setRoleTag(roleInput.trim()) }} className="cos-access-actions" style={{ margin: "0 0 16px" }}>
                <label style={{ flex: "1 1 180px" }}>Role tag (optional)<input aria-label="Role tag" value={roleInput} maxLength={80} onChange={event => setRoleInput(event.target.value)} placeholder="e.g. Financial Analyst" disabled={board.loading || board.loadingMore} style={{ display: "block", width: "100%", minHeight: 44, boxSizing: "border-box", border: "1px solid var(--sk-public-strong-line)", borderRadius: 8, padding: "8px 12px" }} /></label>
                <button className="cos-access-secondary" type="submit" disabled={board.loading || board.loadingMore}>Filter questions</button>
                {board.roleTag ? <button type="button" className="cos-access-secondary" disabled={board.loadingMore} onClick={() => { setRoleInput(""); setSelectedQuestionId(null); board.setCategoryFilter("ALL"); board.setDifficultyFilter("ALL"); board.setRoleTag("") }}>Clear role</button> : null}
              </form>
              <InterviewQuestionSurface
                questions={board.filteredQuestions}
                categories={board.categories}
                difficultyFilter={board.difficultyFilter}
                categoryFilter={board.categoryFilter}
                onDifficultyChange={board.setDifficultyFilter}
                onCategoryChange={board.setCategoryFilter}
                selectedQuestionId={selectedQuestionId}
                onSelectQuestion={setSelectedQuestionId}
              />
              <p className="cos-lead" style={{ margin: "12px 0 0" }}>{board.questions.length} of {board.questionMeta.total} questions loaded{board.roleTag ? ` for ${board.roleTag}` : ""}.</p>
              {board.questionMeta.offset + board.questionMeta.limit < board.questionMeta.total ? <button className="cos-access-secondary" type="button" disabled={board.loadingMore} onClick={() => void board.loadMoreQuestions()}>{board.loadingMore ? "Loading…" : "Load more questions"}</button> : null}
            </GlassSurface>

            <GlassSurface className="cos-sheet" level={2} padding="18px 20px">
              <InterviewPracticeSurface
                practice={board.practice}
                questions={board.questions}
                selectedQuestionId={selectedQuestionId}
                selectedRoundId={selectedRoundId}
                onPracticeAdded={record => board.setPractice(prev => [record, ...prev])}
              />
            </GlassSurface>
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 900px) {
          .interview-workspace-layout { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  )
}
