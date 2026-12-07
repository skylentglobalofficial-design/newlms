# Homepage hero review

## Current portrait

The hero uses a real stock photograph by Ravi Roshan: a smiling woman in a blue floral dress, looking screen-left toward the desktop headline. The Pexels source, free commercial-use licence and future model-shoot replacement notes are recorded in the [asset provenance](../../homepage-photo-provenance.md).

The image is a locally served, transparent 990 × 1160 WebP. CSS centres the photograph at its natural aspect ratio, gives the hair a small top clearance, and softens the lower-right clipping corner to protect the extended hand. Both feature cards remain independent links: **Project-led Learning** targets SkyLab and **AI-powered Learning** targets SkyAI.

## Desktop composition

At widths of 961 px and above, the hero fills the viewport space remaining below the complete fixed header. The header's measured height includes an active announcement, the navigation row, its border and any safe-area inset. The portrait's width and height are capped together to fit this space, retaining the taller `.92` frame and the existing hand-safe crop. Vertical padding, headline size and supporting-label spacing respond to viewport height as well as width.

The hero uses a minimum height and natural content flow. It does not hide overflowing copy or force a fixed-height crop. Very short windows and enlarged text may need natural scrolling to remain readable. Tablet and phone layouts below 961 px retain their existing flow.

The optional announcement sits above the logo and navigation. Its default configuration is `null`, so no unconfirmed discount or course announcement appears and no empty strip is reserved. See [announcement configuration](../../homepage-announcement.md).

## Review this revision

The first-screen height budget was introduced in [PR #249](https://github.com/skylentglobalofficial-design/newlms/pull/249). The real-stock-photo and sitewide drag follow-up is [PR #250](https://github.com/skylentglobalofficial-design/newlms/pull/250); use its current preview for this revision. Check the face, both hands, feature cards, and the primary course action. The current release-gate run records automated validation for its commit; it does not contain browser viewport tests.

Review desktop at 1366 × 768, 1280 × 720 and 1440 × 900, with the announcement hidden and with a confirmed announcement configured. The hero should begin at the header's bottom and end at the viewport bottom, with both actions and the portrait cards inside it. Verify a wrapped announcement and dismissal also update this clearance. On a phone, verify readable natural scrolling and a menu that begins below the complete header.

**Explore courses** opens `/courses`. **Watch overview** opens the existing overview dialog.

## Sitewide native dragging

The shared entry point installs `src/lib/native-drag-guard.ts` before rendering React. Native image, link and selected-text drag previews are prevented across public and signed-in routes. Normal text selection, copying, clicks, context menus and incoming file-drop events remain available. Image selection is disabled through `src/styles/native-drag.css`.

Intentional application drag sources can opt in with `draggable="true"`; the nearest explicit `draggable` boundary controls the handler and image styles. A nearer `draggable="false"` boundary blocks a nested control or asset. The homepage portrait is explicitly non-draggable.

## Earlier captures

The [desktop capture (1280 × 800)](desktop.jpg) and [mobile capture (390 × 844)](mobile.jpg) predate the current first-screen height budget and portrait framing. They are historical references, not captures of this revision. Use the current PR preview for visual acceptance.
