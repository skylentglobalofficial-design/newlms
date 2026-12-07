# Homepage hero refinement — 7 December 2026

## Design decision

Keep the lavender, two-column homepage direction from the approved concept. Strengthen the heading, tighten the centre gap, align the copy and company-logo area with the portrait, and keep the desktop hero within the first screen beneath the measured navigation and any active announcement.

The company-logo area is a reserved layout, not evidence of partnerships. It contains four static anonymous skeletons and the visible label **Company logos · Coming soon**. There are no real company marks, partner names, endorsements, learner counts or animated loading indicators. The former repeated feature labels and optional learner-metric output have been removed from this hero. `PUBLIC_LEARNER_METRIC` remains null in its existing configuration.

## Changes

- Increase desktop headline scale modestly and reduce the gap between the two columns.
- Arrange the main message and company-logo strip as two parts of the copy column, with the strip finishing alongside the illustration base.
- Restore a compact, dark, title-case homepage wordmark while retaining the existing purple ribbon symbol.
- Match the homepage navigation CTA and hero CTA in violet, radius and restrained shadow. Other routes retain their current button styling.
- Rename the existing navigation dialog action to **Platform overview**, with a layers icon, because it does not play a video.
- Move the AI badge upward and make the homepage career-guide launcher a compact violet control. The hero actions, logo area and floating cards use the existing launcher-clearance mechanism.
- Preserve the existing announcement scheduling and measured header, hero links, dialog behavior, image drag protection and global native-drag guard.

## Layout contract

The desktop hero uses `100svh` where supported and subtracts the actual `--site-header-h`. Its height remains a minimum, so enlarged text and very short screens can grow naturally. Portrait dimensions remain limited by available viewport height. Mobile retains a natural stacked layout without clipping or a forced one-screen height.

Styles for the new typography, primary actions, wordmark and compact launcher are scoped to the homepage. Shared degree, SkyAI and SkyLab components retain their existing typography/actions.

## Portrait status

The existing generated portrait remains in use. The previously rejected floral-dress stock photograph has not been restored, and none of the unselected stock options has been substituted. A suitable real stock photograph is still to be selected; it should be evaluated for pose/crop as well as its commercial-use licence before replacement.

## Adding company logos later

Replace the anonymous skeletons only when approved assets and the exact public relationship description are available. The visible wording must describe that verified relationship; a company name must not be presented as a customer, partner or endorsement merely because its tools appear in a course. Remove the **Coming soon** label when real approved content is supplied. Do not add a learner total until the count and its basis are verified.

## Verification

The pull request's Verification section and CI checks record the tested revision, actual viewport sizes and remaining limitations. Treat those results separately: a successful build is not a visual review. Independent source review also checked narrow-screen feature-card separation, homepage-only styling and the existing launcher-clearance behavior.
