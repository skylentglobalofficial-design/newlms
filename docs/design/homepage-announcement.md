# Homepage announcement

The public homepage supports one announcement above the logo and navigation. No campaign is active by default: `HOMEPAGE_ANNOUNCEMENT` in `src/lib/homepage-announcement.ts` is `null`.

## Publishing a confirmed message

Set that constant to a `HomepageAnnouncementConfig` object with a unique `id` and a non-empty `message`. An optional `cta` contains the visible `label` and destination `href`; prefer the relevant local course or programme URL. This is a code configuration released with the site, not an admin-console setting.

Optional `startsAt` and `endsAt` use ISO 8601 timestamps with an explicit timezone, such as `+05:30` for India or `Z` for UTC. The start is inclusive; the end is exclusive. A blank ID/message, invalid date or reversed date window hides the announcement. The component rechecks schedule boundaries and refreshes when the tab regains focus or visibility.

The strip is dismissible by default. Set `dismissible: false` only when the announcement must remain present. Dismissal is stored for the current browser session under the campaign ID; use a new ID when publishing a new campaign. Return the constant to `null` to remove the strip entirely.

Only confirmed offers, dates, prices and course availability should be entered. There is no sample offer displayed in the production configuration.

## Layout behavior

The header measures its complete rendered height with `ResizeObserver`, including wrapping announcement text, the navigation row, border and safe-area inset. It exposes `--site-header-h` on the public canvas. The page clearance, mobile menu and popover offsets, anchor scrolling and desktop homepage hero consume that height.

At desktop widths of at least 961 px, the hero budgets the remaining small viewport height (`100svh`, with a `100vh` fallback). Its portrait scales within that budget while retaining its aspect ratio and crop. A minimum height lets unusually short windows or enlarged text grow naturally instead of hiding content. Mobile uses the existing stacked layout.

## Focused review

- With configuration `null`, there is no announcement element or reserved announcement space.
- With a configured campaign, the strip appears above the logo and links, and its CTA opens the intended destination.
- At the schedule boundaries, the strip appears or disappears without a reload.
- Dismissal keeps focus on the home link and recalculates the header clearance; a new campaign ID can appear again.
- At 1366 × 768, 1280 × 720 and 1440 × 900, the headline, actions, supporting labels and portrait cards fit inside the desktop hero under both header states.
- Long text may wrap; the measured height, not a hardcoded 36 px, controls clearance. On mobile, check menu and popover positions below the full header.

The release gate checks TypeScript, production build and application behavior. It is not a browser-layout test; distinguish live measurements from source-based height calculations in review notes.
