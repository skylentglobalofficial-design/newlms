import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { CERTIFICATE_CODE_PATTERN } from "../../lib/skylent-api"

export function CertificateCheck({candidate = false}: {candidate?: boolean}) {
  const navigate = useNavigate()
  const [invalid, setInvalid] = useState(false)
  return (
    <section className="folio-panel">
      <span className="folio-kicker">Skills and projects</span>
      <h2>
        {candidate ? <>Verify Candidate <em>Portfolio &amp; Certificates</em></> : <>Verify a <em>certificate</em></>}
      </h2>
      <p>Check the certificate holder, course, issue date and any projects shared with the certificate.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const code = String(new FormData(e.currentTarget).get("code")).trim().toUpperCase()
          if (!CERTIFICATE_CODE_PATTERN.test(code)) {
            setInvalid(true)
            return
          }
          navigate("/verify/" + encodeURIComponent(code))
        }}
      >
        <label>
          Certificate ID
          <input
            name="code"
            required
            maxLength={32}
            placeholder="SKL-2026-…"
            autoComplete="off"
            onChange={() => setInvalid(false)}
          />
        </label>
        {invalid && <p role="alert">Enter the full ID printed on the certificate, including the dashes.</p>}
        <button className="folio-button">Verify certificate →</button>
      </form>
    </section>
  )
}
