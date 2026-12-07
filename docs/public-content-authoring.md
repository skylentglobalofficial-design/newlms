# Managing the public Skylent website

The public homepage, catalogue and degree pages share one lavender visual system. Content is read from the API; editing a record must not require changing a slug-specific frontend copy map.

## Where to edit

Sign in as a superadmin and open the corresponding dashboard section:

| Section | URL | What it controls |
| --- | --- | --- |
| Website Content | `/dashboard/admin#website` | Hero copy and portrait, navigation, scheduled announcement, homepage section order/visibility, support cards, footer, company logos and labelled SkyLab/SkyAI examples |
| Programme Listings | `/dashboard/admin#programmes` | Programme metadata, outcomes, audience, enrolment state and links to authored courses |
| Course & Lecture Studio | `/dashboard/admin#curriculum` | Course metadata, cover uploads, modules, lessons, practice and publication |
| Degree Pathways | `/dashboard/admin#degrees` | Degree records, institution, delivery mode, hero, overview, curriculum, outcomes and admissions |
| Pricing, Coupons & Gateway | `/dashboard/admin#payments` | Actual enrolment offers and payment configuration |

The Website Content and Programme/ Degree publishing controls require a superadmin on both the client and the server. A platform-admin account does not gain these permissions by opening a URL.

## Homepage

The hero remains the first section. The five main sections can be reordered or hidden independently; the closing action remains at the end. Hiding a homepage section does not archive its courses or degrees.

Use a short first headline line and a short second line/accent to preserve the reference composition. Larger copy remains readable and may make the hero taller on small or enlarged-text viewports.

The default secondary hero action, `#platform-overview`, opens the overview dialog. Other configured destinations act as normal links. Use `/?public=1` to review the public homepage while signed in; `/` otherwise routes an authenticated user to their dashboard.

Platform overview is an explanatory tour. Its heading, description and ordered steps are editable under Website Content. Each step has its own purpose, icon and destination.

Image fields accept an existing site path or an HTTPS image URL, with required alt text. Course cover uploads stay in the existing Course Studio. Keep the company-logo list empty until actual logos are approved; an empty list displays static placeholders and does not imply a partnership. No learner-count or partner claim is added by this feature.

## Announcements

Enable a campaign only when its message and destination are ready. A campaign may start immediately or use optional start/end dates entered in the editor's device time zone. The strip appears above the navigation and participates in the measured header height.

Change the campaign ID for a new announcement. Dismissal is remembered for that campaign in the visitor's browser session. Leaving the announcement disabled reserves no space.

## Courses and programmes

Homepage course cards form a manual horizontal rail. Arrow controls, keyboard arrows and touch scrolling are supported; there is no autoplay. A normal card click opens the right-side detail panel. The URL keeps the selected item, so a copied preview URL can be reopened. Modified link clicks still open the full detail route.

Course and programme detail pages share the same overview, curriculum, project, enrolment and FAQ structure. Homepage cards and the course catalogue share the same card component, fields and ordering. Lists and details use fresh API metadata and current published course links. A successful empty response remains empty; a failed request shows an unavailable/retry state. Neither seeded content nor session-cache records can restore a withdrawn listing during an outage. Public views refresh when revisited or refocused; programme and degree saves also notify open public tabs in the same browser.

Course learning material is authored in Course Studio. Programme links reference that material without deleting or recreating learner-progress records. The public API exposes outline metadata, never lesson bodies, assessment answers or private material downloads. Prices and checkout eligibility continue to use the existing offer and enrolment rules.

New programmes default to Show in public catalogue with Coming soon availability; uncheck visibility to keep a new record private. Setting Open alone does not launch a new paid programme; the existing supported-programme eligibility and active-offer requirements remain in force.

Use Show in public catalogue to hide or restore a programme. Hiding removes it from public lists, details, assistant recommendations, access probes by non-enrolled visitors, and new purchase/enrolment entry points. It does not delete course material or revoke an existing learner's access, and a previously initiated paid order can still complete. Visibility is saved atomically with the programme revision in a dedicated runtime key; older records stay visible by default without a schema migration. Courses use their existing publication controls. A hidden programme and its linked course are separate records, so hiding one does not silently unpublish the other.

## Degrees

Online and campus degrees share the same light page structure. Only published records appear in the public catalogue. A draft or archived record is not restored from the former sample fallback.

An optional degree image replaces the academic illustration. Overview, outcomes, admissions and curriculum are stored with the degree record. Existing curriculum-array records remain readable. Publishing a record requires its real description and academic information; this change does not create sample institutions or degrees automatically.

The homepage displays degree-card skeletons while its first catalogue request is pending. With no published degrees, the whole homepage degree section is omitted, including its heading and spacing. Publishing the first degree makes the section appear on the next public read; only levels with published records are offered. The Website Content visibility switch remains an explicit override. Catalogue views revalidate when revisited or refocused and after an editor publishes, so a new listing does not require a frontend deployment.

## Sample presentations

SkyLab and SkyAI previews remain explicitly labelled examples. Their content is editable under Website Content; the advanced JSON editor validates chart rows, slides, feedback, concepts and practice answers before publication. A practice question must have exactly one correct answer. Editing an example does not change a learner's actual progress, saved projects or contextual AI responses.

The homepage SkyLab workspace list is separate from the project presentation on the SkyLab page. Add, edit, order or remove lab categories in Website Content. Available entries require a working destination; planned entries have no launch button. Defaults distinguish the current SQL, Python-pipeline and ML-cohort practice routes from planned combined HTML/CSS/JavaScript, C and C++ workspaces. The homepage code/output walkthroughs are read-only examples and never execute visitor code.

SkyAI's Chat, Workspace, Skill insights, Prompt library and My notes tabs have editable meanings and examples. Visitors can try a prepared explanation, a practice question, a session checklist and session notes. These demonstrations do not claim to save account data or generate a live model response.

## Learner stories

Website Content includes an ordered learner-story editor with name, role, course, quote, optional image and source. Confirm permission and publish a real story to show it on the homepage. With no published stories, this section is hidden. No sample names, ratings or outcomes are seeded. Draft or unapproved stories are also excluded from the public API response, while the admin editor retains them.

Stories appear after the main homepage sections and before the closing action. Unpublish a story to remove it from public display while retaining it for editing, or remove its content record in the editor before publishing the updated website content.

## Save and conflict behavior

Website content is stored under one dedicated runtime configuration key in the database. A save is successful only after storage confirms it. The editor preserves unsaved input on a failed request.

Visited Website Content, Programme Listings and Degree Pathways forms remain mounted when switching between admin sections, preserving unsaved input during that workflow. Public preview links open a new tab. Save before leaving the dashboard or closing the browser tab.

Website, programme and degree editors use revision checks so a stale form cannot silently replace a newer save. Reload the latest record and reapply the intended changes after a conflict. Publishing takes effect on subsequent public reads; an open public tab refreshes content when refocused after the cache freshness window.

No production content is seeded or published by deploying this code. Existing records remain the source of truth.
