# Mature public colour pass

Date: 7 December 2026. Base: 620da55279956951d66790438a20bdef14dda59b (merged PR #254).

## Decision and scope

The user requested a mature treatment without choosing a permanent new hue family. This proposal retains the existing purple family, with less saturation and neutral white/grey surfaces. Primary #4C326B; hover #39244F; focus #765E93; ink #211E26; muted text #5F6068; wash #F6F6F7; line #E3E3E6. White on primary has calculated contrast 10.63:1. This is reversible and is not a permanent rebrand or a green-palette rejection.

The public colour tokens and HSL bridge are shared. Hero surround, public actions, overview, home rail, shared catalogue cards and drawer chrome, degree artwork, SkyLab, SkyAI, guidance and closing surfaces use more restrained colours. Subject artwork stays differentiated. No layout, content, photography, logo asset, CMS, navigation or backend changes; no database writes or migrations. Signed-in dashboards and legacy detail-page-specific styles are outside this focused pass.

## Verification

The targeted source transformations preserved CSS delimiter balance. Added an exact primary-fill assertion to the existing homepage browser workflow. Check exact-head CI and screenshots before production merge. No live browser or authenticated visual verification is claimed by this source change.
