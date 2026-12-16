> Historical review. The current editorial palette is defined in `src/styles/design-system.css`.

# Teal release hardening

Based on merged PR #264 and the founder's white/teal, low-copy, visual-first direction. No homepage composition redesign, backend changes, database migrations, payment or role-policy changes. The production root route remains unchanged.

- Mobile navigation exposes Sign in / My learning, with Escape focus return. Announcement dismissal can restore focus to the new homepage brand. Footer displays configured address and company links are respected through the existing link resolver.
- Existing shared public, entry, checkout and explicitly editorial non-admin workspace tokens now use white / retired teal / #17343B / pale teal. Subject artwork and semantic warning/error/success colours are retained. Admin workspace palette is not migrated. Existing original ribbon silhouette is recoloured in an SVG, shared by public/account/editorial shells and the SVG browser favicon. Existing PNG/installed native app icons are not replaced in this pass.
- Browser title, Open Graph/Twitter title, theme colour and PWA text metadata updated; existing social preview image retained pending approved brand photography.
- CMS distinguishes locked live composition from legacy fields. Visibility stays editable; stored legacy order is read-only. No stored data or schema changes.
- Configure the founder-approved 11-character YouTube ID via VITE_SKYLENT_PURPOSE_FILM_ID at build time; empty/invalid shows the illustrative poster with no external video request. Confirm actual autoplay, privacy and captions on production once video is supplied.
- Browser tests retain legacy structural checks, change only colour/mark expectations to the new palette, and add mobile sign-in, focus and canonical title checks. CI and visual review required before merging. No claim of live Core Web Vitals, authenticated production smoke testing, photo rights clearance or completed film/verified trust content.
