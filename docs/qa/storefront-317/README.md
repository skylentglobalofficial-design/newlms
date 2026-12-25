# Skylent storefront review

This gallery shows the proposed changes on the PR branch. Compare the same point in each journey at 390 × 844 and 1440 × 900. Open any capture for the original dimensions.

| Journey | Mobile | Desktop |
| --- | --- | --- |
| Home → Explore Programmes | [390 px](01-home-jump-390.jpg) | [1440 px](01-home-jump-1440.jpg) |
| Programmes · payable course first | [390 px](02-programmes-390.jpg) | [1440 px](02-programmes-1440.jpg) |
| Closed workshop request | [390 px](03-enrolment-request-390.jpg) | [1440 px](03-enrolment-request-1440.jpg) |
| Product Management → sign-in | [390 px](04-pm-login-390.jpg) | [1440 px](04-pm-login-1440.jpg) |
| Self-paced access request | [390 px](05-self-paced-390.jpg) | [1440 px](05-self-paced-1440.jpg) |
| Digital Marketing recovery | [390 px](06-search-390.jpg) | [1440 px](06-search-1440.jpg) |
| Education → interest form | [390 px](07-education-390.jpg) | [1440 px](07-education-1440.jpg) |
| Skill Check result | [390 px](08-skill-check-390.jpg) | [1440 px](08-skill-check-1440.jpg) |
| College proposal form | [390 px](09-colleges-390.jpg) | [1440 px](09-colleges-1440.jpg) |
| On-campus project and fee | [390 px](10-campus-course-390.jpg) | [1440 px](10-campus-course-1440.jpg) |
| Individual workshop and institutional topics | [390 px](11-workshop-390.jpg) | [1440 px](11-workshop-1440.jpg) |
| Event schedule | [390 px](12-events-390.jpg) | [1440 px](12-events-1440.jpg) |
| Skills by goal | [390 px](13-skills-390.jpg) | [1440 px](13-skills-1440.jpg) |

## Eight high-priority findings

| Audit | What changed | Review check |
| --- | --- | --- |
| 01 | The trust strip, FAQ, terms and course summaries distinguish the live guarantee from the conditional self-paced policy. | The live clock starts at Session 1. The self-paced window starts at purchase, runs for seven calendar days and requires under 20% completion with no certificate claimed. |
| 02 | Web tabs share one Courses, Workshops and Labs destination. | Workshops leads to `/sprint` from the storefront, Education, Verify and Labs. |
| 03 | Price and action come before cover art. | After the jump on mobile, the workshop button ends at y=583. The bottom bar starts at y=784. |
| 04 | Cards with confirmed offers sort first. | Product Management appears first at ₹6,999. Unconfirmed offers remain request-only. |
| 05 | Self-paced detail and enquiry views explain access. | The paid path requires verified payment. An unavailable course offers an access notification. |
| 06 | Campus details show optional student registration and route to an institutional form. | The college cost stays ₹0. ₹499 covers optional student project and certificate registration. |
| 07 | Python and Power BI check the published list before using their older course outlines. | No failed programme slug request. No new checkout mapping. |
| 08 | Events show the schedule, and dated individual offers are separated from requested topics. | Power BI Intensive carries through to the institutional contact form. The separate ₹499 workshop is identified as Retail SQL. |

## Other findings

| Audit | Review check |
| --- | --- |
| 09–10 | Search both catalogues for Digital Marketing. The matching upcoming topic and named WhatsApp action precede the callback form. Mobile filters collapse and offer details precede large images. |
| 11–12 | A closed offer has one request form with a required phone field only for a callback. The paid handoff retains the course, fee and return path through account selection. |
| 13–14 | The Education disclosure precedes its form and mobile FAQs follow it. The module actions wrap with a 12–16 px gap. |
| 15–16 | Audience links explain shared eligibility and give goal-specific advice. A closed Skill Check recommendation states that only a request is available and links to a free exercise. |
| 17 | Product Management uses the Harbor Desk case. Data Analytics leads with its published capstone. Quizzes and knowledge checks stay out of the project showcase. |
| 18–19 | The first session and attendance snapshot are distinguished from the final report. The mobile college form action ends at y=763. No report deadline was invented. |
| 20–21 | Skills, events and workshops use consistent navigation and controls. A catalogue back link restores the query and scrolls to the selected card, including after a workshop redirect. |
| 22 | Requests have one contextual WhatsApp link. The mobile campus contact page uses its header action. |
| 23 | A single published, complete mentor profile can render with initials. Missing weekly effort falls back to the module count. The editor shows content coverage. Verified profiles, workload figures and consented work samples still need owner input. |
| 24–25 | Empty certifications lead with status and notifications. SQL and local examples stay public. Gated lab links identify sign-in and preserve the exercise path. |

## Test boundaries

Browser captures use a local production build, the public catalogue and site content snapshots, and local offer fixtures. Neither founding batch was opened. The checkout journey stops at the sign-in screen. No production forms, orders, payments or data were touched. The consent suite used a disposable local database copy. These captures do not show a production deployment.
