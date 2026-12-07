# Homepage photo, spacing and catalogue review

Reviewed on 7 December 2026 against main `bdde426e2c9f5edec8736e16db9c88a9e63bb787`.

## What changed

- Replaced the illustrative homepage learner with a locally served, licensed photograph. Source and licence details are in `../../homepage-photo-provenance.md`.
- Reduced the homepage hero's vertical padding and aligned the header, hero and page sections to the same responsive gutters. Preserved the device-native font stack.
- Restored direct navigation to the existing full `/programmes` catalogue from the header, mobile menu, hero, overview dialog and closing call to action. `/courses` remains an existing catalogue entry point.
- Kept shared mentor icon styling, verified learner-metric gating and the existing event-catalogue link.

## Browser review

The screenshots in this directory show the actual Vite application. The viewport includes the browser's scrollbar; content widths below are the measured document widths.

| Viewport | Document client/scroll width | Hero left gutter | Hero height |
| --- | --- | --- | --- |
| 320 × 568 | 310 / 310 px | 16 px | 667 px |
| 390 × 844 | 380 / 380 px | 16 px | 689 px |
| 768 × 1024 | 758 / 758 px | 16 px | 394 px |
| 1280 × 800 | 1270 / 1270 px | 26 px | 450 px |
| 1920 × 1080 | 1910 / 1910 px | 55 px | 568 px |

No horizontal page overflow was observed at these widths. At 390 px, the actual logo and hero both start at 16 px after removing the header's duplicate mobile padding. Short mobile screens scroll vertically.

Verified interactions:

- Desktop header and hero open the full `/programmes` catalogue.
- Mobile menu's Programmes link opens the catalogue and closes the menu.
- Footer All courses opens the existing `/courses` catalogue.
- Pro Programs filter and the search query `Generative` narrow the catalogue.
- Generative AI opens the existing Course details dialog and the dialog closes correctly.
- Primary programme CTA text remains white on violet after changing its destination.
- The hero photo loads at its intrinsic 1400 × 933 ratio, without a CSS crop.

The local preview did not run the API server. Catalogue interactions used the application's existing fallback records and its availability-unconfirmed state. This review does not verify live enrolment, authenticated learner flows or production data availability.

## Automated validation

- Frontend TypeScript check and full application build passed locally.
- Release-readiness hardening assertions, dashboard navigation assertions and public-catalogue copy assertions passed locally.
- The final branch must also pass the repository's GitHub release gate before merge.

An independent source review caught and resolved the shared icon-style regression and duplicate mobile header padding. No hosting, database or authentication configuration changes are included.

Photo SHA-256: `a126ca4ff01883f40751a9ffbaef1c7be0fe812418c183f0ac8bb75078e8e091`.

