# Homepage stock photograph

The default homepage now uses a real stock photograph by **William Fortunato**, replacing the generated purple-sweater portrait. This is illustrative hero imagery, not an enrolled Skylent learner or an endorsement.

## Source and licence checked 7 December 2026

- Source: https://www.pexels.com/photo/indian-female-student-near-laptop-and-notebook-at-table-6392977/
- Photographer: William Fortunato.
- The source title identifies an Indian female student; no nationality is inferred from appearance.
- The source records Sony ILCE-7M3 camera metadata, photograph date 20 December 2020 and publication 4 January 2021.
- Licence: https://www.pexels.com/license/
- Pexels permits website and marketing use without mandatory attribution and prohibits implying personal endorsement. This is licensed stock, not a public-domain claim.
- Original download: https://images.pexels.com/photos/6392977/pexels-photo-6392977.jpeg?cs=srgb&dl=pexels-william-fortunato-6392977.jpg&fm=jpg

## Asset and presentation

- Asset: `public/images/skylent-learner-stock.jpg`, 4000 × 6000 pixels, approximately 1.43 MB.
- SHA-256: `b2640a333d95392e01527d12503b07173206cfbfd9d7928a75beb9510791e423`.
- The delivered JPEG is the source download. No face generation, retouching or background removal was applied.
- CSS crops the picture inside an organic frame. The lavender shape and interactive feature cards remain separate elements.
- Admin can select a full photograph or transparent portrait and adjust vertical focus from 0 to 100 percent. Older publications without these fields retain their prior cutout framing.
- The image is served locally with high fetch priority and non-draggable presentation. The existing global native-drag guard remains in place.
- The earlier generated file remains available for existing authored publications; the rejected floral-dress photograph is not restored.

This is a seated study portrait, so its pose differs from the reference's standing model. A future commissioned shoot can replace it through Website Content. A smaller approved delivery derivative can improve image loading without changing the person.

# Homepage journey photographs

The homepage hero and the SkyLab sample workspace use real photographs from Pexels.
No image is AI-generated. The four learners (Ananya, Rahul, Ishita and Kabir) are
illustrative sample journeys: the people photographed are stock models, not Skylent
learners. The UI labels every scene "Sample journey" and credits the photographer.

All files live in `src/assets/journey/`. They were downloaded from the Pexels CDN at
720 px wide as WebP (`?auto=compress&cs=tinysrgb&w=720&fm=webp`) so each file stays
under 120 KB for mobile.

| File | Pexels photo | Photographer | Used for |
| --- | --- | --- | --- |
| `pexels-16562722-ananya-notes.webp` | [16562722](https://www.pexels.com/photo/16562722/) | Shantanu Kumar | Design · Ananya, all stages |
| `pexels-4307711-rahul-laptop.webp` | [4307711](https://www.pexels.com/photo/4307711/) | Ketut Subiyanto | Tech · Rahul, Brief and Build |
| `pexels-4307817-rahul-desk.webp` | [4307817](https://www.pexels.com/photo/4307817/) | Ketut Subiyanto | Tech · Rahul, Review to Interview |
| `pexels-4308095-ishita-forecast.webp` | [4308095](https://www.pexels.com/photo/4308095/) | Ketut Subiyanto | Finance · Ishita, all stages |
| `pexels-7413908-kabir-pitch.webp` | [7413908](https://www.pexels.com/photo/7413908/) | RDNE Stock project | Marketing · Kabir, Brief and Build |
| `pexels-7413922-kabir-review.webp` | [7413922](https://www.pexels.com/photo/7413922/) | RDNE Stock project | Marketing · Kabir, Review to Interview |

## Licence (journey photos)

[Pexels licence](https://www.pexels.com/license/): free for commercial use, attribution
not required, modification allowed.

## Replacing a journey photo

Keep the `pexels-<id>-<learner>-<scene>.webp` file name, update the import and `alt`
text in `src/pages/founding/journey/journey-data.ts`, and add a row above.
