> Historical review. The current editorial palette is defined in `src/styles/design-system.css`.

# Teal homepage — founder review

**Scope:** Draft PR #263, actual React implementation at /preview/homepage. Main / route, production maintenance, auth and backend unchanged. Port the accepted component into the production homepage only after visual approval and full regression checks. This draft must not be merged as a completed live homepage yet.

## Approved visual reference
Founder supplied screenshots of the prior private teal site on Dec 11. Recreate its composition using white, the original signature colour, #005F5D deep teal, #17343B ink, and restrained #EDF6F4 surfaces. The teal sampled from the screenshot is approximate (compressed image). Preserve the original mark shape. Brilliant-inspired visual economy: shared wide grid, clear editorial hierarchy, ample consistent whitespace, strong actual media, no extra decorative gradients. Desktop 1320px max content; consistent 88px section rhythm; reduced mobile spacing.

## Sections
Centred hero → curiosity-film slot → published programmes → degree pathways → Learn/Practice/Build sample → Skylab work examples → SkyAI guidance → mentors/feedback → career preparation → companies → consented learner stories → brand story → FAQ → closing CTA → white footer. These match the founder-provided screenshots with verified company slots added as requested earlier. Published course and degree records reuse the card component; if no degrees are confirmed, a truthful in-development panel replaces fictional degree cards. 

## Film
Set purposeFilmId in HomeDirectionPreview.tsx to the approved 11-character YouTube ID. Until then an illustrative photo placeholder is used and no external player request is made. Once configured, privacy-enhanced embed mounts only when substantially in view and the tab is visible, requests muted inline autoplay with hidden native controls, and unmounts when not visible; autoplay/branding depend on YouTube and browser policy. Reduced-motion preference suppresses the player; external stop-motion control and a watch-on-YouTube link provide access to controls/captions. Confirm autoplay, captions and CSP against the actual approved film before launch. No random video substituted.

## Truth and QA
Catalogue and degree hooks remain authoritative; no fabricated listings or fees. CMS lab/AI examples remain authored examples and explicitly labelled. Mentor/partner/story records require published content and consent where applicable; photo placeholders are illustrative, not identified learners. Reuse existing repository photography; individual rights audit remains required. This code pass is not a pixel-identical export of the old private site. Run full CI and browser visual review with connected data before integration/merge. No database or dependency changes.


## Founder refinement — 12 December 2026

Preserve the explicitly re-approved centred text-only hero and second-scroll film. Compact the headline (desktop maximum 74px), supporting copy and vertical spacing; use the same white/teal palette, headline and CTAs. No image, video or decorative panels in the hero. The approved video source must still be configured separately; never substitute an unrelated video.

After the film, present programmes and degree pathways in independent native horizontal card rails. Coding Ninjas informs category and programme metadata; Scaler informs academic distinctions; Netflix informs row navigation; Brilliant informs restrained visual hierarchy and interaction. Provide previous/next buttons, native touch/trackpad scrolling, keyboard navigation, a visible next-card edge when content overflows, and reduced-motion support. No autoplay carousel or cloned cards. The existing subject filters and published-catalogue hooks remain authoritative; browse links lead to the full catalogue. For an empty degree catalogue show only clearly labelled undergraduate/postgraduate discovery paths in development, never fictional degrees or awarding institutions.

Competitor references: https://www.codingninjas.com/ ; https://www.scaler.com/ ; https://www.scaler.com/school-of-technology/certification ; https://brilliant.org/ ; https://help.netflix.com/en/node/47765 . These are directional references, not a pixel-for-pixel copy or a measured animation benchmark.


## Catalogue review integration — 13 December 2026

Integrate the reviewed standalone catalogue concept into the existing React homepage as a separate draft for visual approval. Preserve the exact hero and film markup, unchanged hero/film stylesheet, section order, existing routes and other sections.

- Professional learning: compact editorial cards, small original decorative subject diagrams (not actual runtime output), published title, category/type, description, duration, mode, level and a single details action. Show a named example project only for an authored public course with a positive published project count (or a single-course published programme with corresponding project count). The six example names match the existing authored project catalogue. Other cards use published module counts/details. Do not replace the published record's wording with prototype copy.
- Course and degree rails use native horizontal scroll snapping, arrows, keyboard support and reduced-motion handling; subject filters remain on a single scrollable row. Remove the prior arbitrary six-record cap. Keep all catalogue and publication gates.
- Academic pathways: separate academic identity band, institution name/awarding body only from verified published institution fields, duration, delivery mode and published intake/listing information. Do not equate a published listing with open admissions. Empty catalogue uses two compact UG/PG discovery cards, explicitly in development; no fictional degree listing, affiliation or photograph of a purported institution.
- Homepage programme artwork is intentionally consistent and illustrative rather than using repeated stock covers; approved cover assets remain available to other catalogue surfaces.
- Visual targets follow the reviewed 1200px grid, approximately 314px wide desktop course cards, 112px artwork strip and compact 21px card heading. Actual height varies with published content. Retain metadata not included in the standalone concept; long titles are not cropped. Degree cards differ from professional learning cards.
- Browser tests must exercise all five viewports, more than six published courses, subject filters, authored and unknown project examples, actual route links, empty and populated degree states, verified versus unverified institution fields, exclusion of draft/sample degrees and no horizontal page overflow. Use synthetic fixtures only, never publish sample catalogue content.

This draft is not production approval. Review the actual React browser screenshots and CI before merge. The brand film ID and production inventory remain separate operational checks.


## Catalogue polish acceptance — 13 December 2026

The visual audit of PR #274 identified small generic artwork, uneven hierarchy, disabled navigation for non-overflowing collections, grid mismatch, and mobile brand inconsistency. This focused draft addresses those issues without altering the locked hero, film, or other content sections.

- Original subject-specific editorial vignettes depict learning concepts, not actual learner results. They remain decorative and use the restrained teal palette. Preserve the published copy, honest project-example rules and existing routes. A curated CMS order takes precedence; if none is configured, actually open, published flagship records can lead the collection.
- Match the existing homepage grid at all breakpoints. Give titles, learning metadata and example work a clear reading order and a single prominent details action. Preserve true availability and do not invent career outcomes.
- Native scroll snapping with responsive partially visible next cards, 44px controls, keyboard Arrow/Home/End navigation, visible position/range and reduced-motion support. Hide arrows and progress when content fits. Retain subject-filter focus and remove the test-only focus ring from presentation screenshots after keyboard assertions.
- Distinguish academic cards from professional learning, show only verified published institution/awarding-body fields, and include actual eligibility and intake when available. A listing is not an admission guarantee. Empty pathways remain explicitly in development; small mobile cards give text the full width.
- Homepage mobile-web quick navigation uses the teal brand; native app routes and behaviour are unchanged. Reserve space for the dock and avoid the assistant launcher being hidden behind it.
- Extend synthetic browser checks to six authored course artworks, an actual programme-type fixture, a waitlist listing, metadata, adaptive controls, focus retention, grid alignment, verified degree details, mobile nav and existing regression checks. The fixture is not actual public inventory.

Visual approval requires the rendered React screenshots at desktop and mobile widths in addition to exact-head CI. No numeric design score is guaranteed by automation. Real academic partners, eligibility and the brand film must be configured from approved sources before launch. Do not merge solely because implementation or CI is complete.


## Lavender catalogue accent — 13 December 2026

Founder direction after PR #275: keep the existing teal button/action colours and use a restrained purple shade for a premium, minimal EdTech presentation. This is an accent refinement, not a rebrand or homepage redesign.

- White canvas and dark existing text; muted lavender art surfaces, purple editorial illustration tones and academic identity bands. Keep primary CTA/active filter teal (retired teal), pale teal card action (#edf6f2), link colours and enrolment status semantics.
- Distinguish a programme from a linked skill course using a separate symbolic pathway composition and real published module metadata where applicable. Preserve both actual published offerings, names, project evidence and destinations; no invented outcomes or additional modules.
- Reduce artwork height to 96px desktop, 88px mobile and 80px narrow mobile; tighten the content rhythm while retaining essential information and touch targets. Let academic text use the full card width at tablet and below; protect catalogue rails with the existing career assistant overlap mechanism.
- References: Codecademy's current catalogue separates individual courses and learning paths (https://www.codecademy.com/catalog); Brilliant organizes concepts into progressive paths (https://brilliant.org/help/features/what-are-learning-paths/); FutureLearn foregrounds qualification and institution (https://www.futurelearn.com/degrees). Historical card screenshots are directional references, not current pixel measurements.
- Existing hero, second-scroll film, all other homepage sections, catalogue APIs, checkout, native navigation and publication rules remain unchanged. Review exact-head CI plus actual desktop/mobile screenshots before merging. Real university information and the approved film source remain separate content requirements.
