# Homepage hero review

## Current portrait

The hero uses an original generated portrait of an adult Indian woman in a violet sweater holding a laptop. Her head and gaze face screen-left toward the desktop headline. See the [asset provenance](../../homepage-photo-provenance.md).

The image is a locally served, transparent 1024 × 1536 WebP. Its CSS framing keeps the portrait within the organic violet shape. Both feature cards remain independent links: **Project-led Learning** targets SkyLab and **AI-powered Learning** targets SkyAI.

## Desktop composition

At widths of 961 px and above, the hero fills the viewport space remaining below the complete fixed header. The header's measured height includes an active announcement, the navigation row, its border and any safe-area inset. The portrait's width and height are capped together to fit this space, retaining the taller `.92` frame and the existing hand-safe crop. Vertical padding, headline size and supporting-label spacing respond to viewport height as well as width.

The hero uses a minimum height and natural content flow. It does not hide overflowing copy or force a fixed-height crop. Very short windows and enlarged text may need natural scrolling to remain readable. Tablet and phone layouts below 961 px retain their existing flow.

The optional announcement sits above the logo and navigation. Its default configuration is `null`, so no unconfirmed discount or course announcement appears and no empty strip is reserved. See [announcement configuration](../../homepage-announcement.md).

## Review this revision

The portrait was introduced in [PR #248](https://github.com/skylentglobalofficial-design/newlms/pull/248). The first-screen height follow-up is on `skylent/fit-homepage-hero`; use its current Hostinger preview for this revision. Check the face, laptop and hands, both feature cards, and the primary course action. The current release-gate run on the pull request records automated validation for its commit; it does not contain browser viewport tests.

Review desktop at 1366 × 768, 1280 × 720 and 1440 × 900, with the announcement hidden and with a confirmed announcement configured. The hero should begin at the header's bottom and end at the viewport bottom, with both actions and the portrait cards inside it. Verify a wrapped announcement and dismissal also update this clearance. On a phone, verify readable natural scrolling and a menu that begins below the complete header.

**Explore courses** opens `/courses`. **Watch overview** opens the existing overview dialog. The portrait's source asset and its internal crop are unchanged by the height follow-up.

## Earlier captures

The [desktop capture (1280 × 800)](desktop.jpg) and [mobile capture (390 × 844)](mobile.jpg) in this directory show the previous stock portrait against a seeded review database. They are historical layout references and do not show the generated portrait in the current revision. Use the current PR preview for visual acceptance.
