# Teal homepage — founder review

**Scope:** Draft PR #263, actual React implementation at /preview/homepage. Main / route, production maintenance, auth and backend unchanged. Port the accepted component into the production homepage only after visual approval and full regression checks. This draft must not be merged as a completed live homepage yet.

## Approved visual reference
Founder supplied screenshots of the prior private teal site on Dec 11. Recreate its composition using white, #007B78 signature teal, #005F5D deep teal, #17343B ink, and restrained #EDF6F4 surfaces. The teal sampled from the screenshot is approximate (compressed image). Preserve the original mark shape. Brilliant-inspired visual economy: shared wide grid, clear editorial hierarchy, ample consistent whitespace, strong actual media, no extra decorative gradients. Desktop 1320px max content; consistent 88px section rhythm; reduced mobile spacing.

## Sections
Centred hero → curiosity-film slot → published programmes → degree pathways → Learn/Practice/Build sample → Skylab work examples → SkyAI guidance → mentors/feedback → career preparation → companies → consented learner stories → brand story → FAQ → closing CTA → white footer. These match the founder-provided screenshots with verified company slots added as requested earlier. Published course and degree records reuse the card component; if no degrees are confirmed, a truthful in-development panel replaces fictional degree cards. 

## Film
Set purposeFilmId in HomeDirectionPreview.tsx to the approved 11-character YouTube ID. Until then an illustrative photo placeholder is used and no external player request is made. Once configured, privacy-enhanced embed mounts only when substantially in view and the tab is visible, requests muted inline autoplay with hidden native controls, and unmounts when not visible; autoplay/branding depend on YouTube and browser policy. Reduced-motion preference suppresses the player; external stop-motion control and a watch-on-YouTube link provide access to controls/captions. Confirm autoplay, captions and CSP against the actual approved film before launch. No random video substituted.

## Truth and QA
Catalogue and degree hooks remain authoritative; no fabricated listings or fees. CMS lab/AI examples remain authored examples and explicitly labelled. Mentor/partner/story records require published content and consent where applicable; photo placeholders are illustrative, not identified learners. Reuse existing repository photography; individual rights audit remains required. This code pass is not a pixel-identical export of the old private site. Run full CI and browser visual review with connected data before integration/merge. No database or dependency changes.
