# Approved Skylent editorial identity — public experience handoff

Approved palette (December 2026):

| Role | Colour |
| --- | --- |
| Heritage Olive, primary | #454E32 |
| Imperial Purple, innovation | #4C326B |
| Book highlighter | #E1E8A7 |
| Charcoal | #20251D |
| Paper | #FAFAF7 |

Olive dominates branded actions; purple is reserved for selected SkyAI/AI details. The 95:5 guideline concerns chromatic brand accents, not a fixed percentage of screen pixels. White and paper are the canvas. The marker is applied to the existing editable hero accent without changing its text. No permanent logo asset, stock-photo content, or CMS schema changes. Subject cover artwork uses muted distinct colours rather than pretending different subject records exist.

Contrast checks (sRGB relative luminance): white on olive 8.79:1, white on purple 10.63:1, charcoal on marker 12.13:1, charcoal on paper 14.94:1. These are selected pairs, not a full WCAG audit.

## Public implementation

- Shared public and entry palette tokens: src/styles/public-consistency.css, public HSL bridge, existing component scopes and fallback values.
- Hero, platform overview, logo placeholders, course rail, guidance, closing and published stories use the mature palette. The existing hero image and CMS editable layout are retained.
- Home and /courses share the existing published catalogue and card model. The catalogue filters, drawer, full course and programme detail styles, factual overview/curriculum/projects/enrolment/FAQ structure, and empty/loading states align to the approved palette.
- Degree catalogue and online/campus detail share the palette, now with loading placeholders on listing/detail and explicit retry. The public detail no longer substitutes the listed institution name for an unknown awarding body. Existing publication/visibility, role checks and enquiries are preserved.
- SkyLab examples and available/planned states remain read-only demonstrations; SkyAI prepared panels preserve their existing behaviour with selective purple accents. Sign-in and career guide surfaces use the palette.
- Existing CMS mappings remain intact (Website Content, Programme Listings, Course & Lecture Studio, Degree Pathways, payments). No real records, logos, testimonial, partnership, fees, campuses or learner claims created. No database migration or production data mutation.

## Validation and release

The existing isolated homepage browser workflow now checks exact olive action fills, purple AI icon and marker; adds desktop and mobile scenarios for published/withdrawn degree visibility, course filtering, drawer and full page, degree list/detail, and absence of an invented awarding body. It intercepts synthetic public GET requests and blocks mutations. The existing release gate covers type/build, publication, authoring, access and API flows. Review the Actions run and screenshots for the final PR head before merge/deploy.

Authenticated dashboard/lesson/editor visual redesign, older unrelated routes, commissioned photography and real evidence collection remain separate work. Public changes are not proof of end-to-end signed-in QA. No physical-device or production visual verification claimed.

Authoring guide: docs/public-content-authoring.md.
