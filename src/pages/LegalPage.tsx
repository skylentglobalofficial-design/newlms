/**
 * /terms and /privacy. Plain-language documents that describe what the Skylent product actually
 * does today (accounts, enrolment, live PayU payment & refund terms, progress, TalentBridge records, enquiries, session cookies).
 */
import { Link } from "react-router-dom"
import { PageShell } from "@/components/shared"
import { CONTACT } from "../../server/src/lib/portal-info"
import "./LegalPage.css"

const POLICY_UPDATED = "18 December 2026"
const SUPPORT_EMAIL = CONTACT.support

type Section = { id: string; title: string; body: React.ReactNode[] }

const GRIEVANCE: Section = {
  id: "grievance",
  title: "Grievance Officer",
  body: [
    <><strong>Durga Prasad Tripathy</strong><br />Co-Founder &amp; Director (Grievance Officer)</>,
    <>Write to the Grievance Officer at <a href={`mailto:${CONTACT.support}`}>{CONTACT.support}</a> with your concern and any relevant reference number.</>,
    <>We respond within 48 hours of receipt and resolve complaints within 30 days or any shorter period required by law. To escalate a complaint, email <a href={`mailto:${CONTACT.ceo}`}>{CONTACT.ceo}</a>.</>,
    <><strong>{CONTACT.company}</strong><br />Registered office at {CONTACT.address}, India</>,
  ],
}

const TERMS: Section[] = [
  {
    id: "using",
    title: "Using Skylent",
    body: [
      "These terms apply when you browse skylent.live, try the public guest browser labs, create an account, enrol in a course, programme, or workshop, or use TalentBridge and Skylent AI.",
      "By creating an account, completing checkout, enrolling, or sending an enquiry, you agree to these terms and to the Privacy Policy. If you do not agree, please do not create an account, enrol, or send an enquiry.",
      "When you agree, Skylent records the date and the version of these documents that you accepted.",
    ],
  },
  {
    id: "account",
    title: "Your account",
    body: [
      "Give accurate details when you sign up and keep your password private. You are responsible for activity on your account.",
      "To protect certificate integrity, your full name printed on certificates can be updated once every 180 days (6 months) from your Profile Settings.",
      "We may suspend an account that is used to harm other learners, share single-user login sessions across unauthorised devices, misuse the platform, or break these terms.",
    ],
  },
  {
    id: "enrolment",
    title: "Enrolment, pricing, payments and refunds",
    body: [
      "Visitors can try the public Retail Sales SQL lab without payment. Availability, included learning and the final price are shown for each offer before payment. Scheduled workshops display their price on the event page.",
      "Payments are processed securely in Indian Rupees (INR) via PayU India (supporting UPI, Debit/Credit Cards, NetBanking, and EMI). Official discount codes require Admin authorization before they can be redeemed on the Order Details (/checkout) page.",
      "The 24-hour full refund guarantee covers every paid seat in the ₹499 2-Day Live Weekend Workshop, the ₹4,999 6-Week Live Builder Sprint, the ₹11,999 12-Week Full Career Track and the ₹499 on-campus AI & Data Bootcamp. For live specialisations, check the published course offer for any included 24-hour guarantee. Email support@skylent.live with your payment reference within 24 hours of Session 1 for a 100% refund, no questions asked.",
      "If Skylent cancels the batch without an agreed alternative, the paid fee is refundable. The 24-hour guarantee does not limit your rights under any other applicable refund policy.",
      <><strong>Self-paced Product Management (₹6,999) and other courses.</strong> You can request a full refund within 7 calendar days of purchase if you have completed less than 20% of the lessons and have not claimed a certificate. Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with your PayU transaction ID. We return eligible refunds to the original payment method within 5–7 business days.</>,
      "Degree pathway disclosures: UG and PG degree listings on /education are proposed university articulation pathways. Skylent does not independently award degrees or NEP/ABC credits; degree admission, curriculum approval, and degree conferral rest solely with a UGC/AICTE-authorised Partner Higher Education Institution (HEI) once confirmed.",
    ],
  },
  {
    id: "your-work",
    title: "Your work and evidence",
    body: [
      "Work you submit (answers, lab queries, project files, and written reflections) stays yours. You allow Skylent to store and display it to you, and to show it on your public verification page (/verify/:code) only where you choose to share it.",
      "An issued Skylent certificate confirms course completion. Assessment results and project evidence appear when recorded and shared on the credential. The verification page identifies the issuer and the evidence held for that certificate.",
    ],
  },
  {
    id: "integrity",
    title: "Academic integrity",
    body: [
      "Submit your own work. Skylent AI acts as a Socratic mentor and will not give direct answers to an open quiz or write an open capstone assignment for you.",
      "Copying answers, sharing assessment content, or submitting someone else's work may lead to revoked certificates, removed progress, or a suspended account.",
    ],
  },
  {
    id: "ai",
    title: "Skylent AI",
    body: [
      "Skylent AI helps you debug code, practice Socratic cold calls, and review concepts in English and Hinglish. Its answers can be wrong; always verify important technical or academic decisions against the lesson material and faculty rubric.",
    ],
  },
  {
    id: "careers",
    title: "TalentBridge and opportunities",
    body: [
      "TalentBridge unlocks once a learner completes at least 60% of an eligible course curriculum, passes module quizzes, and submits their graded capstone project. TalentBridge helps you organize your verified portfolio, skill-gap match, and mock defense prep; Skylent does not promise job placement or guaranteed salary outcomes.",
    ],
  },
  GRIEVANCE,
  {
    id: "changes",
    title: "Changes and contact",
    body: [
      "We may update these terms. The date at the top shows the latest version; important changes will be announced on the site or by email.",
      <>
        Questions about these terms or refund requests: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </>,
    ],
  },
]

const PRIVACY: Section[] = [
  {
    id: "collect",
    title: "What we collect",
    body: [
      "Founding guest checkout: name, mobile number, email, payment reference and acceptance record. A learner account is created or linked only after the payment response is verified. Existing credentials are not changed. Access requires normal sign-in or secure email password setup.",
      "Skill diagnostic: the submitted name, email, phone, college or role, completed practice responses, diagnostic version and server-calculated result are stored in our restricted enquiry system for feedback and follow-up. This is not a validated employment score. Results are not published or shared with employers automatically.",
      "Account details: your name, email address and password (stored only as a secure bcrypt hash), or your Google account name and email if you sign in with Google.",
      "Learning records: enrolments, payment transaction references (processed via PayU India; Skylent never stores raw card numbers or UPI PINs), lesson progress, quiz attempts, assignment and lab submissions, and project work.",
      "TalentBridge records you enter: target role, skills, education, experience, links, projects, applications and support requests.",
      "Enquiries: the name, email, optional phone number and message you send through a contact or degree enquiry form.",
      "Skylent AI: the questions you ask and the lesson they relate to, so that a mentor response can be produced. If you are signed in, the site assistant also sends your display name and the names of the courses you are enrolled in.",
      "Acceptance records: the date and the version of the Terms & Conditions and Privacy Policy you accepted when you created an account, enrolled or sent an enquiry.",
    ],
  },
  {
    id: "use",
    title: "How we use it",
    body: [
      "To run your account, fulfill course and workshop enrolments, show your progress, issue verifiable certificates you have earned, reply to your enquiries and keep the platform secure.",
      "We do not sell your personal information.",
    ],
  },
  {
    id: "cookies",
    title: "Cookies",
    body: [
      "Skylent uses two essential cookies: one keeps you signed in and one protects forms against forged requests (CSRF). A third, short-lived cookie is set only while you sign in with Google. We do not use third-party advertising cookies.",
      "Some choices, such as local draft saves in practice labs and career goal preferences, are kept in your browser's local storage so you never lose unsaved work.",
    ],
  },
  {
    id: "sharing",
    title: "Who can see it",
    body: [
      "Your learning and TalentBridge records are visible to you and to authorised Skylent faculty and staff who grade submissions and support the service.",
      "A certificate verification code (/verify/:code) can be checked by anyone you share it with; the check shows your name, the completed course, rubric evidence summary, and the issue date.",
      "We share information with infrastructure providers that host and operate the platform (hosting, PostgreSQL database, PayU payment gateway, transactional SMTP email, Google sign-in, and the AI service behind Skylent AI), only as needed to run it.",
    ],
  },
  {
    id: "rights",
    title: "Your choices",
    body: [
      <>
        You can update your profile details or permanently delete your account directly from your Student Dashboard Profile Settings, or by emailing{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </>,
    ],
  },
  GRIEVANCE,
  {
    id: "changes",
    title: "Changes",
    body: ["We may update this policy. The date at the top shows the latest version."],
  },
]

export default function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const isTerms = kind === "terms"
  const sections = isTerms ? TERMS : PRIVACY
  const title = isTerms ? "Terms & Conditions" : "Privacy Policy"
  return (
    <PageShell>
      <div className="site-light lg-page">
        <div className="sky-container lg-wrap">
          <header className="lg-head">
            <p className="sky-label">Legal</p>
            <h1 className="lg-title">{title}</h1>
            <p className="lg-updated">Last updated {POLICY_UPDATED}</p>
            <nav className="lg-switch" aria-label="Legal documents">
              <Link to="/terms" aria-current={isTerms ? "page" : undefined}>Terms &amp; Conditions</Link>
              <Link to="/privacy" aria-current={!isTerms ? "page" : undefined}>Privacy Policy</Link>
            </nav>
          </header>
          <div className="lg-body">
            <nav className="lg-toc" aria-label="On this page">
              <ol>
                {sections.map((section) => (
                  <li key={section.id}>
                    <a href={`#${section.id}`}>{section.title}</a>
                  </li>
                ))}
              </ol>
            </nav>
            <div className="lg-doc">
              {sections.map((section) => (
                <section key={section.id} id={section.id} className="lg-section" aria-labelledby={`${section.id}-t`}>
                  <h2 id={`${section.id}-t`}>{section.title}</h2>
                  {section.body.map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                  ))}
                </section>
              ))}
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  )
}
