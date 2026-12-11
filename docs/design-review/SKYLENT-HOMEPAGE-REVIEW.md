# Skylent homepage — premium design review

**Status:** Draft, founder review only. Do not merge/deploy as a production homepage. The standalone HTML is the exact candidate for visual review, not a React/CMS integration. The current app, temporary public maintenance policy and production routes are untouched.

## Review the candidate
Open `skylent-homepage-premium.html` in Chrome or Edge. No dependency installation or server is required. The logo, original vector covers and short purpose-film placeholder are embedded. Outbound links refer to existing Skylent routes; public availability is not verified, and the current main branch includes a temporary maintenance change.

## Owner-approved composition
1. Large centred, text-only hero. Keep “Build skills. Put them to work.” and white/purple.
2. Separate curiosity/purpose film slot, before offers. Final film will explain the education gap and the approach, not be a software tutorial. Existing 4.5-second illustrative placeholder auto-starts muted once in view, pauses outside the viewport or hidden tab, respects reduced motion, does not loop, and has no native player controls.
3. Programmes.
4. Degree pathways, equal card dimensions and visual hierarchy with programmes.
5. Skylab: brief, prototype, refine.
6. SkyAI: guidance inside learning.
7. Mentors.
8. Verified company relationships.
9. Testimonials.
10. Footer.

The hero is intentionally not a stock-photo or UI collage. Use the existing S-mark, #6542E8 purple, #4026A3 deep purple, #17182A ink and white, with subject-specific supporting tones confined to artwork. Colour choice is design guidance, not trademark clearance. Avoid decorative motion and repetitive gradients. The four editorial covers are original review illustrations. The chart and lab/AI examples are illustrative, not production learner evidence. No external photographs, partner logos or fonts were added. System font fallback is used.

## Browser checks on the standalone candidate
Chromium rendered the HTML with page.set_content (the environment blocked file-URL navigation). Six viewports tested:
| Width | Height | All four cards (CSS px) |
|---:|---:|---:|
| 1440 | 900 | 598 × 491 |
| 1024 | 768 | 468 × 452 |
| 820 | 1024 | 380 × 448 |
| 768 | 1024 | 354 × 448 |
| 390 | 844 | 354 × 405 |
| 320 | 568 | 292 × 410 |

All section-order checks, horizontal-overflow checks, and page-JavaScript-error checks passed. Desktop film autoplay and finish were observed; reduced motion prevented source assignment; mobile menu open and Escape/focus return passed. Tests are of the standalone prototype only. No app build, live data, field Core Web Vitals, full accessibility certification, network availability or CI success claimed.

## Adoption gates
- Founder approves this exact candidate visually and approves the final copy, original mark and media rights.
- Produce and approve the final curiosity film. Replace the embedded placeholder with a CDN-hosted compressed MP4/WebM and poster. Respect muted autoplay, offscreen pause, user reduced-motion settings, and accessible stop/disable-motion for motion longer than five seconds. Do not advertise placeholder footage as actual learner footage.
- Implement in the existing React/Vite source, beginning with the isolated `/preview/homepage` route and then the approved homepage composition. Current `src/pages/HomePage.tsx` uses `ApprovedHero`, `HomeProgrammes`, `HomepageDegrees`, `HomeLabExplorer`, `SkyAIExperience`, `ApprovedMentors`, `HomeTestimonials`, and `ApprovedClosing`. Reuse current `useSiteContent`, `useCatalogPrograms`, `useCatalogCourses`, `useDegreeCatalogue`, route/availability logic and existing auth behavior. Do not hardcode availability, fees, credentials or degree awarding institutions. Keep CMS validation and actual data as source of truth; the isolated prototype arrays are review placeholders, not CMS.
- Preserve fixed founder-approved section order while reconciling existing CMS visibility/order settings with explicit approval. Company section uses verified relationship labels, with permissioned logos; mentors and stories use real approved records. Hide empty trust placeholders in public production until data is approved.
- Confirm correct canonical programme/degree/lab links, accessibility and responsive layouts at all test widths, and test real app via `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd run test:site-content`, `npm.cmd run test:catalog-parity`, and public smoke checks. No database migration or new dependency expected for homepage presentation.
- Obtain separate explicit merge/deployment approval. Preserve main branch maintenance policy unless owner separately authorizes its removal. No direct push to main.

## Why the premium treatment
Brand consistency comes from the original mark, restrained purple and coherent hierarchy rather than extra decoration. Programmes/degrees use one equal-size structure but editorial illustrations distinguish the subject and learning work. Lab and AI show a concrete learning example instead of marketing claims. Actual human photographs and verified stories remain release assets to supply, not facts to invent.
