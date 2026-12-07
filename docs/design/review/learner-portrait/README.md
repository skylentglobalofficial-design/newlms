# Homepage hero review

Open the [desktop capture (1280 × 800)](desktop.jpg) and [mobile capture (390 × 844)](mobile.jpg) to review the learner, the violet shape and the two feature cards. Both captures show the compiled homepage connected to a seeded review database.

The hero uses [Sushmita Nag’s licensed Kolkata portrait](../../homepage-photo-provenance.md). The static waist-up crop keeps the face above the cards and the tablet visible across the responsive layout. Select **Project-led Learning** to scroll to SkyLab or **AI-powered Learning** to scroll to SkyAI. **Explore courses** opens the catalogue at `/courses`. **Watch overview** opens the existing overview dialog.

## Verification

TypeScript and the production build passed locally. Chromium checks covered widths of 320, 390, 701, 1024, 1280 and 1920 pixels. The header, hero and course explorer share 64 px outer margins at 1280 px and 20 px at 390 px. The checks also covered horizontal overflow, image decoding, both feature links, the course link and keyboard dismissal of the overview.

Review the portrait and card placement on desktop and mobile before merging. The pull request carries the release-gate results. After deployment, verify the portrait, both feature links and the course link on the production homepage.
