/**
 * Public certificate check (/verify and /verify/:code).
 * Shows what GET /certificates/verify/:code returns (ID, learner name, course, issue date, and Verified Project Portfolio).
 * A code in the URL is checked on load, so a link to a certificate can be shared with recruiters.
 */
import { useEffect, useId, useState, type FormEvent } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import { PageShell } from "../components/shared"
import { TruthChip } from "../components/skylent/primitives"
import { CERTIFICATE_CODE_PATTERN, verifyCertificate, type VerifiedWork } from "../lib/skylent-api"
import { truthOf } from "../lib/truth"
import "./VerifyPage.css"

type ValidRecord = {
  code: string
  learnerName: string
  courseTitle: string
  issuedAt: string
  completedAt?: string
  institution?: string
  cohortCode?: string
  issuer?: string
  credentialStandard?: string
  verificationStandard?: string
  evidenceSummary?: string
  credentialLevel?: "course" | "programme"
  proofOfWork?: VerifiedWork
}

type Check =
  | { kind: "idle" }
  | { kind: "checking"; code: string }
  | { kind: "valid"; record: ValidRecord }
  | { kind: "notfound"; code: string }
  | { kind: "malformed"; code: string }
  | { kind: "failed"; code: string }

const EXAMPLE = "SKL-2026-DA-1A2B3C"

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" })

function normalise(value: string): string {
  return value.trim().toUpperCase()
}

function formatIssued(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : dateFormat.format(date)
}


function VisualDiplomaPreview({
  credentialLevel,
  learnerName,
  courseTitle,
  code,
  issuedAt,
  evidenceSummary,
}: {
  credentialLevel?: ValidRecord["credentialLevel"]
  learnerName: string
  courseTitle: string
  code: string
  issuedAt: string
  completedAt?: string
  institution?: string
  cohortCode?: string
  evidenceSummary?: string
}) {
  return (
    <div className="vfy-diploma" aria-label="Visual Certificate Preview" style={{ marginBottom: 20 }}>
      <div className="vfy-diploma__frame">
        <div className="vfy-diploma__top">
          <div>
            <span className="vfy-diploma__brand">Skylent Global Private Limited</span>
            <span className="vfy-diploma__sub">{credentialLevel === "programme" ? "Programme completion certificate" : "Course completion certificate"}</span>
          </div>
          <span className="vfy-diploma__seal">✓ VERIFIED CREDENTIAL</span>
        </div>
        <div className="vfy-diploma__body">
          <p className="vfy-diploma__certifies">This certifies that</p>
          <h3 className="vfy-diploma__name">{learnerName}</h3>
          <p className="vfy-diploma__completed">
            has completed
          </p>
          <p className="vfy-diploma__course">{courseTitle}</p>
          {evidenceSummary ? (
            <p className="vfy-diploma__evidence">
              <strong>Assessment evidence</strong> {evidenceSummary}
            </p>
          ) : null}
        </div>
        <div className="vfy-diploma__foot">
          <div>
            <span className="vfy-diploma__meta-k">Credential ID</span>
            <strong className="vfy-diploma__meta-v sky-mono">{code}</strong>
          </div>
          <div>
            <span className="vfy-diploma__meta-k">Status</span>
            <strong className="vfy-diploma__meta-v">Completion verified</strong>
          </div>
          <div>
            <span className="vfy-diploma__meta-k">Issued</span>
            <strong className="vfy-diploma__meta-v">{issuedAt}</strong>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function VerifyPage() {
  const { code: paramCode } = useParams<{ code?: string }>()
  const [searchParams] = useSearchParams()
  const routeCode = paramCode || searchParams.get("code") || undefined
  const navigate = useNavigate()
  const inputId = useId()
  const [value, setValue] = useState(routeCode ? normalise(routeCode) : "")
  const [check, setCheck] = useState<Check>({ kind: "idle" })
  const [attempt, setAttempt] = useState(0)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  // Run the check whenever the code in the URL changes, or the same code is submitted again.
  useEffect(() => {
    if (!routeCode) {
      setCheck({ kind: "idle" })
      return
    }
    const code = normalise(routeCode)
    setValue(code)
    if (!CERTIFICATE_CODE_PATTERN.test(code)) {
      setCheck({ kind: "malformed", code })
      return
    }
    const controller = new AbortController()
    setCheck({ kind: "checking", code })
    verifyCertificate(code, controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return
        setCheck(result.valid ? { kind: "valid", record: result } : { kind: "notfound", code })
      },
      (error: unknown) => {
        if (controller.signal.aborted) return
        const malformed = error instanceof Error && /does not look like/i.test(error.message)
        setCheck(malformed ? { kind: "malformed", code } : { kind: "failed", code })
      },
    )
    return () => controller.abort()
  }, [routeCode, attempt])

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    const code = normalise(value)
    if (!CERTIFICATE_CODE_PATTERN.test(code)) {
      setCheck({ kind: "malformed", code })
      return
    }
    if (routeCode && normalise(routeCode) === code) setAttempt((n) => n + 1)
    else navigate(`/verify/${encodeURIComponent(code)}`)
  }

  const checking = check.kind === "checking"
  const invalid = check.kind === "malformed"

  return (
    <PageShell aurora={false}>
      <div className="site-light vfy">
        <div className="sky-container vfy-wrap">
          <div className="vfy-intro">
            <div className="vfy-kicker">
              <span className="sky-label">Certificates</span>
              <TruthChip state={truthOf("certificates")} />
            </div>
            <h1>Check a <em>Skylent certificate</em></h1>
            <p className="vfy-lead">
              Enter the certificate ID printed on the certificate. The check returns the learner name, the course and the issue date held
              by Skylent.
            </p>

            <form className="vfy-form" onSubmit={onSubmit} noValidate>
              <label className="sky-label" htmlFor={inputId}>
                Certificate ID
              </label>
              <div className="vfy-form__row">
                <input
                  id={inputId}
                  className="sk-input vfy-input"
                  name="code"
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  placeholder={EXAMPLE}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={40}
                  aria-invalid={invalid || undefined}
                  aria-describedby={`${inputId}-help`}
                />
                <button type="submit" className="sk-btn sk-btn-primary" disabled={checking || value.trim() === ""}>
                  {checking ? "Checking" : "Check certificate"}
                </button>
              </div>
              <p className="sk-help" id={`${inputId}-help`}>
                Format: <span className="sky-mono">{EXAMPLE}</span>
              </p>
            </form>

            <p className="vfy-what">
              An issued certificate confirms course or programme completion. Assessed work appears when the verified record contains shareable evidence.
            </p>
          </div>

          <div className="vfy-result" aria-live="polite" aria-busy={checking}>
            {checking ? <div className="vfy-progress" aria-hidden="true" /> : null}

            {check.kind === "idle" ? (
              <div className="sky-empty vfy-state">
                <span className="portal-label">Verification record</span>
                <strong>Awaiting a certificate ID</strong>
                <p>Check the learner’s name, programme and issue date against the original certificate.</p>
              </div>
            ) : null}

            {check.kind === "checking" ? (
              <div className="vfy-state vfy-state--plain">
                <div className="sky-label">Checking {check.code}</div>
                <div className="vfy-skeleton" aria-hidden="true">
                  <span className="sky-skeleton" style={{ width: "70%" }} />
                  <span className="sky-skeleton" style={{ width: "52%" }} />
                  <span className="sky-skeleton" style={{ width: "60%" }} />
                </div>
              </div>
            ) : null}

            {check.kind === "valid" ? (
              <section className="sky-panel-proof vfy-record" aria-labelledby="vfy-record-title">
                <div className="vfy-record__head">
                  <h2 id="vfy-record-title">Valid certificate</h2>
                  <span className="sky-label">Record held by Skylent</span>
                </div>
                <VisualDiplomaPreview
                  credentialLevel={check.record.credentialLevel}
                  learnerName={check.record.learnerName}
                  courseTitle={check.record.courseTitle}
                  code={check.record.code}
                  issuedAt={formatIssued(check.record.issuedAt)}
                  evidenceSummary={check.record.evidenceSummary}
                />
                <button className="folio-link" onClick={()=>window.print()}>Print or save certificate as PDF</button>
                <dl className="sky-spec">
                  {check.record.cohortCode && <div className="sky-spec__row"><dt className="sky-spec__label">Institution &amp; cohort</dt><dd className="sky-spec__value">{check.record.institution} · {check.record.cohortCode}</dd></div>}
                  {check.record.completedAt && <div className="sky-spec__row"><dt className="sky-spec__label">Completed</dt><dd className="sky-spec__value">{formatIssued(check.record.completedAt)}</dd></div>}
                  <div className="sky-spec__row">
                    <dt className="sky-spec__label">Certificate ID</dt>
                    <dd className="sky-spec__value sky-mono">{check.record.code}</dd>
                  </div>
                  <div className="sky-spec__row">
                    <dt className="sky-spec__label">Learner name</dt>
                    <dd className="sky-spec__value">{check.record.learnerName}</dd>
                  </div>
                  <div className="sky-spec__row">
                    <dt className="sky-spec__label">{check.record.credentialLevel === "programme" ? "Programme" : "Course"}</dt>
                    <dd className="sky-spec__value">{check.record.courseTitle}</dd>
                  </div>
                  <div className="sky-spec__row">
                    <dt className="sky-spec__label">Issue date</dt>
                    <dd className="sky-spec__value">{formatIssued(check.record.issuedAt)}</dd>
                  </div>
                  <div className="sky-spec__row">
                    <dt className="sky-spec__label">Credential issuer</dt>
                    <dd className="sky-spec__value">{check.record.issuer ?? "Skylent Global Pvt. Ltd."}</dd>
                  </div>
                  <div className="sky-spec__row">
                    <dt className="sky-spec__label">Verification standard</dt>
                    <dd className="sky-spec__value">{check.record.verificationStandard ?? check.record.credentialStandard ?? "Skylent Verified Skill & Completion Record v1"}</dd>
                  </div>
                  <div className="sky-spec__row">
                    <dt className="sky-spec__label">Assessment evidence</dt>
                    <dd className="sky-spec__value">{check.record.evidenceSummary ?? "No assessment evidence is attached to this certificate."}</dd>
                  </div>
                </dl>

                {check.record.proofOfWork ? (
                  <div
                    className="vfy-proof-dossier"
                    style={{
                      marginTop: 20,
                      paddingTop: 18,
                      borderTop: "1px solid rgba(15, 23, 42, 0.1)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 10 }}>
                      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}>Verified Project Portfolio</h3>
                      <span className="sky-label" style={{ fontSize: 11 }}>{check.record.proofOfWork.verifiedModulesSummary}</span>
                    </div>
                    {check.record.proofOfWork.verifiedSkills.length > 0 ? (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
                        {check.record.proofOfWork.verifiedSkills.map((skill) => (
                          <span
                            key={skill}
                            style={{
                              fontSize: 12,
                              fontWeight: 600,
                              padding: "4px 10px",
                              borderRadius: 999,
                              background: "rgba(37, 99, 235, 0.08)",
                              color: "#1d4ed8",
                              border: "1px solid rgba(37, 99, 235, 0.2)",
                            }}
                          >
                            ✓ {skill}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {check.record.proofOfWork.artifacts.length > 0 ? (
                      <div style={{ display: "grid", gap: 10 }}>
                        {check.record.proofOfWork.artifacts.map((artifact) => (
                          <article
                            key={`${artifact.projectType}:${artifact.updatedAt}`}
                            style={{
                              padding: 12,
                              borderRadius: 10,
                              background: "rgba(15, 23, 42, 0.03)",
                              border: "1px solid rgba(15, 23, 42, 0.08)",
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                              <strong style={{ fontSize: 13.5, color: "#0f172a" }}>{artifact.title}</strong>
                              <span className="sky-mono" style={{ fontSize: 11, color: "#475569" }}>
                                {artifact.status.replace(/_/g, " ")}
                              </span>
                            </div>
                            {artifact.finding ? (
                              <p style={{ margin: "4px 0", fontSize: 13, color: "#334155" }}>
                                <strong>Key Finding:</strong> {artifact.finding}
                              </p>
                            ) : null}
                            {artifact.recommendation ? (
                              <p style={{ margin: "4px 0 0", fontSize: 13, color: "#334155" }}>
                                <strong>Recommendation:</strong> {artifact.recommendation}
                              </p>
                            ) : null}
                          </article>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div
                  style={{
                    marginTop: 18,
                    paddingTop: 14,
                    borderTop: "1px solid rgba(15, 23, 42, 0.1)",
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: "#475569" }}>
                    Share this cryptographic Verified Project Portfolio with recruiters or on LinkedIn:
                  </span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <a
                      className="sk-btn sk-btn-primary"
                      style={{ fontSize: 12.5, padding: "6px 14px", textDecoration: "none" }}
                      href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`https://skylent.live/verify/${check.record.code}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Share verified work on LinkedIn ↗
                    </a>
                    <button
                      type="button"
                      className="sk-btn sk-btn-secondary"
                      style={{ fontSize: 12.5, padding: "6px 14px" }}
                      onClick={() => {
                        const url = `https://skylent.live/verify/${check.record.code}`
                        void navigator.clipboard?.writeText(url)
                        setCopiedCode(check.record.code)
                      }}
                    >
                      {copiedCode === check.record.code ? "✓ Verification Link Copied" : "Copy Recruiter Verification Link"}
                    </button>
                  </div>
                </div>
              </section>
            ) : null}

            {check.kind === "notfound" ? (
              <div className="sky-empty vfy-state" role="status">
                <strong>No valid certificate has this ID.</strong>
                It may have been mistyped or revoked.
                <div className="sky-mono vfy-state__code">{check.code}</div>
              </div>
            ) : null}

            {check.kind === "malformed" ? (
              <div className="sky-empty vfy-state" role="alert">
                <strong>That does not look like a Skylent certificate ID.</strong>
                An ID has four parts separated by hyphens, for example <span className="sky-mono">{EXAMPLE}</span>.
              </div>
            ) : null}

            {check.kind === "failed" ? (
              <div className="sky-empty vfy-state" role="alert">
                <strong className="sky-error">The check could not be completed. Try again.</strong>
                Nothing was confirmed or rejected for <span className="sky-mono">{check.code}</span>.
                <div>
                  <button type="button" className="sk-btn sk-btn-secondary vfy-retry" onClick={() => setAttempt((n) => n + 1)}>
                    Try again
                  </button>
                </div>
              </div>
            ) : null}
          </div>


        </div>
      </div>
    </PageShell>
  )
}
