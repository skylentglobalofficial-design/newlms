/**
 * Contact (/contact). The form records a real enquiry through POST /enquiries (sendEnquiry);
 * it no longer opens an email draft. Nothing on this page is a sample: the success state shows
 * the reference id the server returned, and a failed request says so.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { useSearchParams } from "react-router-dom"
import { PageShell } from "../components/shared"
import { ArrowRight } from "../components/skylent/primitives"
import { TermsConsent } from "../components/legal/TermsConsent"
import { workshops } from "../data"
import { enquiryErrorMessage, sendEnquiry, type EnquiryKind } from "../lib/skylent-api"
import { CONTACT, FOUNDER_WHATSAPP } from "../../server/src/lib/portal-info"
import "./ContactPage.css"

const SUPPORT_PHONE = CONTACT.phone
const SUPPORT_EMAIL = CONTACT.support

type ContactKind = Extract<EnquiryKind, "enquiry" | "counselling" | "institution">
type Fields = { name: string; email: string; phone: string; organisation: string; kind: ContactKind; message: string }
type FieldErrors = Partial<Record<"name" | "email" | "phone" | "organisation" | "message", string>>
type Submit =
  | { status: "idle" }
  | { status: "sending" }
  | { status: "sent"; id: string; kind: ContactKind }
  | { status: "failed"; message: string }

const EMPTY: Fields = { name: "", email: "", phone: "", organisation: "", kind: "enquiry", message: "" }
const KINDS: Array<{ value: ContactKind; label: string; note: string }> = [
  { value: "enquiry", label: "General enquiry", note: "A question about programmes, degrees or the platform." },
  { value: "counselling", label: "Counselling call", note: "Ask the team to call you about choosing a path." },
  { value: "institution", label: "Institutional partnership", note: "Colleges, universities and training partners." },
]

/** Mirrors the server schema in server/src/routes/skylent/enquiries.ts so most errors are caught before sending. */
function validate(fields: Fields): FieldErrors {
  const errors: FieldErrors = {}
  const name = fields.name.trim()
  const email = fields.email.trim()
  if (!name) errors.name = "Enter your name."
  else if (name.length > 120) errors.name = "Use 120 characters or fewer."
  if (!email) errors.email = "Enter your email address."
  else if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address."
  if (fields.phone.trim().length > 20) errors.phone = "Use 20 characters or fewer."
  if (fields.kind === "institution") {
    const organisation = fields.organisation.trim()
    if (!organisation) errors.organisation = "Enter your organisation's name."
    else if (organisation.length > 120) errors.organisation = "Use 120 characters or fewer."
  }
  if (fields.message.length > 2000) errors.message = "Use 2,000 characters or fewer."
  return errors
}

export default function ContactPage() {
  const formId = useId()
  const [params] = useSearchParams()
  const contactFor = params.get("for")
  const employer = contactFor === "employer"
  const topic=contactFor==="institution"?workshops.find(item=>item.slug===params.get("topic")):undefined
  const initialFields: Fields = contactFor === "institution" || employer ? { ...EMPTY, kind: "institution", message:topic?"Please confirm dates and fees for "+topic.title+". Cohort size and preferred dates: ":"" } : contactFor==="enrolment"?{...EMPTY,message:("Please notify me about enrolment: "+(params.get("programme")??"")).slice(0,2000)}:EMPTY
  const [fields, setFields] = useState<Fields>(initialFields)
  const organisationEnquiry = fields.kind === "institution"
  const employerEnquiry = employer && organisationEnquiry
  const organisationPrefix = employerEnquiry ? "Employer early access\nOrganisation: " : "Organisation: "
  const messageLimit = organisationEnquiry ? 2000 - organisationPrefix.length - fields.organisation.trim().length - 2 : 2000
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submit, setSubmit] = useState<Submit>({ status: "idle" })
  const sending = submit.status === "sending"
  const sendingRef = useRef(false)
  const termsRef = useRef<HTMLInputElement>(null)
  const sentRef = useRef<HTMLHeadingElement>(null)
  const failedRef = useRef<HTMLParagraphElement>(null)
  const [accepted, setAccepted] = useState(false)
  const [triedWithoutTerms, setTriedWithoutTerms] = useState(false)

  useEffect(() => {
    if (submit.status === "sent") sentRef.current?.focus()
    if (submit.status === "failed") failedRef.current?.focus()
  }, [submit])

  function set<K extends keyof Fields>(key: K, value: Fields[K]) {
    setFields((current) => ({ ...current, [key]: value }))
    if (key !== "kind" && errors[key as keyof FieldErrors]) setErrors((current) => ({ ...current, [key]: undefined }))
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sendingRef.current || sending) return
    const found = validate(fields)
    if (fields.message.trim().length > messageLimit) {
      found.message = `Use ${messageLimit.toLocaleString()} characters or fewer.`
    }
    setErrors(found)
    const firstInvalid = (["name", "email", "phone", "organisation", "message"] as const).find((key) => found[key])
    if (firstInvalid) {
      setSubmit({ status: "idle" })
      document.getElementById(`${formId}-${firstInvalid}`)?.focus()
      return
    }
    if (!accepted) {
      setTriedWithoutTerms(true)
      termsRef.current?.focus()
      return
    }
    sendingRef.current = true
    setSubmit({ status: "sending" })
    try {
      const organisation = fields.organisation.trim()
      const note = fields.message.trim()
      const message = organisationEnquiry
        ? [organisationPrefix + organisation, note].filter(Boolean).join("\n\n")
        : note
      const result = await sendEnquiry({
        kind: fields.kind,
        acceptedTerms: accepted,
        name: fields.name,
        email: fields.email,
        phone: fields.phone || undefined,
        message: message || undefined,
      })
      setSubmit({ status: "sent", id: result.id, kind: fields.kind })
      setFields(initialFields)
    } catch (error) {
      setSubmit({ status: "failed", message: enquiryErrorMessage(error) })
    } finally {
      sendingRef.current = false
    }
  }

  const describe = (key: keyof FieldErrors) => (errors[key] ? `${formId}-${key}-error` : undefined)

  return (
    <PageShell aurora={false}>
      <div className="site-light ctc">
        <div className="sky-container ctc-wrap">
          <div className="ctc-main">
            <div className="ctc-kicker">
              <span className="sky-label">Contact Skylent</span>
            </div>
            <h1>{employerEnquiry ? "Request employer early access" : organisationEnquiry ? "Discuss a campus pilot" : "Send the team an enquiry"}</h1>
            <p className="ctc-lead">
              {employerEnquiry
                ? "Share the roles you hire for and the student work you would like to assess."
                : organisationEnquiry
                  ? "Share your department, expected cohort size and preferred start month."
                  : "Ask a question or request a counselling call. Keep the reference to follow up."}
            </p>

            {submit.status === "sent" ? (
              <section className="sky-panel-proof ctc-sent" aria-labelledby={`${formId}-sent`} role="status">
                <h2 id={`${formId}-sent`} ref={sentRef} tabIndex={-1}>
                  {submit.kind === "counselling" ? "Counselling call requested" : submit.kind === "institution" ? "Partnership enquiry sent" : "Enquiry sent"}
                </h2>
                <dl className="sky-spec">
                  <div className="sky-spec__row">
                    <dt className="sky-spec__label">Reference</dt>
                    <dd className="sky-spec__value sky-mono">{submit.id}</dd>
                  </div>
                </dl>
                <p>Keep this reference. Quote it if you email {SUPPORT_EMAIL} about this enquiry.</p>
                <button type="button" className="sk-btn sk-btn-secondary" onClick={() => setSubmit({ status: "idle" })}>
                  Send another enquiry
                </button>
              </section>
            ) : (
              <form method="post" className="ctc-form" onSubmit={onSubmit} noValidate aria-busy={sending}>
                <fieldset className="ctc-kinds">
                  <legend className="sky-label">What do you need?</legend>
                  <div className="ctc-kinds__row">
                    {KINDS.map((kind) => (
                      <label key={kind.value} className={fields.kind === kind.value ? "ctc-kind ctc-kind--on" : "ctc-kind"}>
                        <input
                          type="radio"
                          name="kind"
                          value={kind.value}
                          checked={fields.kind === kind.value}
                          onChange={() => set("kind", kind.value)}
                          disabled={sending}
                        />
                        <span>
                          <strong>{employer && kind.value === "institution" ? "Employer early access" : kind.label}</strong>
                          <span>{employer && kind.value === "institution" ? "Employers and hiring teams." : kind.note}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="ctc-grid">
                  <div className="ctc-field">
                    <label className="sky-label" htmlFor={`${formId}-name`}>Name</label>
                    <input
                      id={`${formId}-name`}
                      className="sk-input"
                      name="name"
                      autoComplete="name"
                      maxLength={120}
                      value={fields.name}
                      onChange={(event) => set("name", event.target.value)}
                      aria-invalid={errors.name ? true : undefined}
                      aria-describedby={describe("name")}
                      disabled={sending}
                      required
                    />
                    {errors.name ? <p className="sk-error" id={`${formId}-name-error`}>{errors.name}</p> : null}
                  </div>
                  <div className="ctc-field">
                    <label className="sky-label" htmlFor={`${formId}-email`}>Email</label>
                    <input
                      id={`${formId}-email`}
                      className="sk-input"
                      name="email"
                      type="email"
                      autoComplete="email"
                      maxLength={200}
                      value={fields.email}
                      onChange={(event) => set("email", event.target.value)}
                      aria-invalid={errors.email ? true : undefined}
                      aria-describedby={describe("email")}
                      disabled={sending}
                      required
                    />
                    {errors.email ? <p className="sk-error" id={`${formId}-email-error`}>{errors.email}</p> : null}
                  </div>
                </div>

                <div className="ctc-field">
                  <label className="sky-label" htmlFor={`${formId}-phone`}>
                    Phone (optional)
                  </label>
                  <input
                    id={`${formId}-phone`}
                    className="sk-input ctc-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={20}
                    value={fields.phone}
                    onChange={(event) => set("phone", event.target.value)}
                    aria-invalid={errors.phone ? true : undefined}
                    aria-describedby={describe("phone")}
                    disabled={sending}
                  />
                  {errors.phone ? <p className="sk-error" id={`${formId}-phone-error`}>{errors.phone}</p> : null}
                </div>

                {fields.kind === "institution" ? (
                  <div className="ctc-field">
                    <label className="sky-label" htmlFor={`${formId}-organisation`}>{employerEnquiry ? "Organisation" : "Institution"}</label>
                    <input
                      id={`${formId}-organisation`}
                      className="sk-input"
                      name="organisation"
                      autoComplete="organization"
                      maxLength={120}
                      value={fields.organisation}
                      onChange={(event) => set("organisation", event.target.value)}
                      aria-invalid={errors.organisation ? true : undefined}
                      aria-describedby={describe("organisation")}
                      disabled={sending}
                      required
                    />
                    {errors.organisation ? <p className="sk-error" id={`${formId}-organisation-error`}>{errors.organisation}</p> : null}
                  </div>
                ) : null}

                <div className="ctc-field">
                  <label className="sky-label" htmlFor={`${formId}-message`}>Message (optional)</label>
                  <textarea
                    id={`${formId}-message`}
                    className="sk-input"
                    name="message"
                    rows={5}
                    placeholder={employerEnquiry ? "Roles you hire for and evidence you want to review" : organisationEnquiry ? "Department, expected cohort size and preferred start month" : undefined}
                    maxLength={Math.max(0, messageLimit)}
                    value={fields.message}
                    onChange={(event) => set("message", event.target.value)}
                    aria-invalid={errors.message ? true : undefined}
                    aria-describedby={describe("message")}
                    disabled={sending}
                  />
                  {errors.message ? <p className="sk-error" id={`${formId}-message-error`}>{errors.message}</p> : null}
                </div>

                {sending ? <div className="ctc-progress" aria-hidden="true" /> : null}
                {submit.status === "failed" ? (
                  <p className="ctc-failed" role="alert" ref={failedRef} tabIndex={-1}>
                    {submit.message} You can also email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
                  </p>
                ) : null}

                <TermsConsent inputRef={termsRef} checked={accepted} onChange={setAccepted} action="sending an enquiry" showError={triedWithoutTerms} />
                <div className="ctc-actions">
                  <button type="submit" className="sk-btn sk-btn-primary" disabled={sending}>
                    {sending ? "Sending" : fields.kind === "counselling" ? "Request a call" : "Send enquiry"}
                    {sending ? null : <ArrowRight />}
                  </button>
                  <span className="ctc-note">Name and email are required.</span>
                </div>
              </form>
            )}
          </div>

          <aside className="ctc-side" aria-label="Other ways to reach Skylent">
            <div className="sky-label">Reach the team directly</div>
            <dl className="sky-spec ctc-details">
              <div className="sky-spec__row">
                <dt className="sky-spec__label">Support Email</dt>
                <dd className="sky-spec__value"><a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a><br/><a href={"mailto:"+CONTACT.ceo}>{CONTACT.ceo}</a></dd>
              </div>
              <div className="sky-spec__row">
                <dt className="sky-spec__label">Phone &amp; WhatsApp</dt>
                <dd className="sky-spec__value"><a href={`tel:+91${SUPPORT_PHONE}`}>+91 {SUPPORT_PHONE}</a><br/><a href={FOUNDER_WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp enquiry</a></dd>
              </div>
              <div className="sky-spec__row">
                <dt className="sky-spec__label">Headquarters</dt>
                <dd className="sky-spec__value">{CONTACT.company}<br />{CONTACT.address}</dd>
              </div>
              <div className="sky-spec__row">
                <dt className="sky-spec__label">Office Hours &amp; SLA</dt>
                <dd className="sky-spec__value">Mon – Sat · 9:30 AM – 6:30 PM IST<br />Replies within 4 business hours</dd>
              </div>
            </dl>
          </aside>
        </div>
      </div>
    </PageShell>
  )
}
