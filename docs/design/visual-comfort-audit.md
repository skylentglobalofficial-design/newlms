# Visual comfort follow-through
Baseline: merged PR #258, main 13301f49869dcac2b9869056be2f0be0b286dfdb.

Prior synthetic desktop/mobile screenshot and source inspection: alternating near-white cards/bands, small metadata, heavy headline, global smooth scrolling, scroll-triggered fades, animated hover/press states, self-starting career walkthrough and self-rotating course preview. Previous browser CI forced reduced motion, masking normal browser motion.

Changes: public/learner screens static by default regardless of OS preference. Optional walkthrough play slowed to at least eight seconds and respects reduced motion; course preview stages manual. Warm paper, stronger muted text, original Heritage Olive and Imperial Purple identity. No global brightness/opacity filter or photo desaturation. Existing course ordering, filters, hero photo, navigation, focus indicators, permissions and admin palette preserved. Shared scroll and count-up behavior is calmer. Browser checks use normal OS motion preference and assert default animation-free visible hero and stable paper background.

Limits: live visual browser session and physical display brightness are unavailable here. Earlier CI screenshot used synthetic data, not the current production site. Verify the exact new head on desktop/mobile and with real learners before release. These design changes do not establish a medical cause or guarantee symptom relief.
