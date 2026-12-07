# Courses naming and balanced homepage gutters

Reviewed on 7 December 2026, based on main `d64f9a9f88448e04afbd543911bb6290b22cfcc2` after PR #246.

## User correction

The space before the hero text and after the photograph should be equal and visibly inset from the viewport. The public catalogue should be called **Courses**. The earlier generated learner portrait must not return.

## Changes

- The homepage header and content sections share a centered width: `min(1360px, calc(100% - clamp(40px, 10vw, 192px)))`.
- The public header, mobile menu, hero, overview dialog, closing CTA and generic search use Courses wording and the existing `/courses` catalogue.
- Catalogue index aliases have a consistent Courses document title. Course and programme detail routes and actual professional programme categories are unchanged.
- Generic loading, empty and unavailable catalogue messages use courses terminology. The existing empty-state assertion was updated without weakening the distinction between an empty successful response and an unavailable API.
- The real locally served photograph and its source credit remain. Its provenance is recorded in `../../homepage-photo-provenance.md`.

## Measured browser results

Measurements are CSS pixels. Document widths exclude the 10px scrollbar in this browser.

| Viewport | Document client/scroll width | Text left gutter | Photo right gutter | Logo left gutter |
| --- | --- | --- | --- | --- |
| 320 × 568 | 310 / 310 | 20 | 20 | 20 |
| 390 × 844 | 380 / 380 | 20 | 20 | 20 |
| 768 × 1024 | 758 / 758 | 38.4 | 38.4 | 38.4 |
| 1280 × 900 | 1270 / 1270 | 64 | 64 | 64 |
| 1920 × 1080 | 1910 / 1910 | 275 | 275 | 275 |

No horizontal page overflow was observed. The device-native font stack remained in use. The real image loaded at its intrinsic 1400 × 933 size and displayed at its natural aspect ratio. Primary CTA text was white on violet.

The desktop hero CTA and mobile Courses menu opened the existing catalogue; the mobile menu closed after navigation. The resulting title was `Courses · Skylent` and the heading was `Find your next course.`

Screenshots are actual browser captures of the Vite preview. Its API server was not running, so availability-unconfirmed fallback content is visible below the hero. Live enrolment and authenticated learner flows were not part of this UI review.

## Verification

- Frontend TypeScript and production Vite build passed.
- Release-readiness hardening, dashboard navigation and public catalogue copy assertions passed.
- Catalogue-truth assertions passed after updating the existing empty-state wording expectation.
- An independent source review confirmed the layout and route scope and identified the existing empty-state assertion that needed alignment.

The production homepage was separately checked before this correction: it already served `skylent-learning-photo.jpg` with Julio Lopez attribution. The user's attached screenshot showed the earlier illustrative asset; no browser-cache cause was established. The changes in this review still require their own merge/deployment.

