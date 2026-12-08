# Managing the public Skylent website

The public homepage, catalogue and degree pages share one Heritage Olive visual system, with selective Imperial Purple innovation accents and a book-marker highlight. Content is read from the API; editing a record must not require changing a slug-specific frontend copy map.

## Where to edit

Sign in as a superadmin and open the corresponding dashboard section:

| Section | URL | What it controls |
| --- | --- | --- |
| Website Content | `/dashboard/admin#website` | Hero and portrait, navigation, announcement, section order/visibility, catalogue order, support cards, footer, company logos, per-workspace SkyLab examples and prepared SkyAI interactions |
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

The editor warns about links to hidden homepage sections and unknown homepage anchors. This guidance does not block publication or prevent older content from loading. Recognised anchors include `hero`, `platform-overview`, `programmes` (and its `courses` alias), `degrees`, `skylab`, `skyai`, `mentors` and `learner-stories` (and its `testimonials` alias). Anchors on other pages, such as `/courses#curriculum`, are outside this check. Actual catalogue publication can also determine whether a section is present.

Image fields accept an existing site path or an HTTPS image URL, with required alt text. Course cover uploads stay in the existing Course Studio. Keep the company-logo list empty until actual logos are approved; an empty list displays static placeholders and does not imply a partnership. No learner-count or partner claim is added by this feature.

For the hero, choose Full photograph in a frame for a normal photo, or Transparent portrait for a cutout asset. Vertical photo focus adjusts the framed photo's crop: 0 favours the top, 50 the centre and 100 the bottom. It does not alter the underlying image or the transparent-portrait layout. Review the face, hands and important details at desktop and mobile sizes after changing it. Older publications without these settings retain transparent-portrait treatment and a default focus of 50, preserving their existing framing.

## Announcements

Enable a campaign only when its message and destination are ready. A campaign may start immediately or use optional start/end dates entered in the editor's device time zone. The strip appears above the navigation and participates in the measured header height.

Change the campaign ID for a new announcement. Dismissal is remembered for that campaign in the visitor's browser session. Leaving the announcement disabled reserves no space.

## Courses and programmes

Homepage course cards form a manual horizontal rail. Arrow controls, keyboard arrows and touch scrolling are supported; there is no autoplay. A normal card click opens the right-side detail panel. The URL keeps the selected item, so a copied preview URL can be reopened. Modified link clicks still open the full detail route.

Course and programme detail pages share the same overview, curriculum, project, enrolment and FAQ structure. Homepage cards and the course catalogue share the same card component, fields and ordering. Lists and details use fresh API metadata and current published course links. A successful empty response remains empty; a failed request shows an unavailable/retry state. Neither seeded content nor session-cache records can restore a withdrawn listing during an outage. Public views refresh when revisited or refocused; programme and degree saves also notify open public tabs in the same browser.

Under Website Content → Catalogue order, select existing public listings to show first, then move or remove those selections. The homepage and Courses page use the same order. This setting references `course:<slug>` and `program:<slug>` records; it does not duplicate titles, images, subjects or availability. Other current listings follow in their normal order. A saved reference to a withdrawn listing is retained in the editor for review and skipped in public results. When the catalogue cannot be loaded, its saved order is preserved and the editor does not offer unconfirmed records to add.

Course learning material is authored in Course Studio. Programme links reference that material without deleting or recreating learner-progress records. The public API exposes outline metadata, never lesson bodies, assessment answers or private material downloads. Prices and checkout eligibility continue to use the existing offer and enrolment rules.

New programmes default to Show in public catalogue with Coming soon availability; uncheck visibility to keep a new record private. Setting Open alone does not launch a new paid programme; the existing supported-programme eligibility and active-offer requirements remain in force.

Use Show in public catalogue to hide or restore a programme. Hiding removes it from public lists, details, assistant recommendations, access probes by non-enrolled visitors, and new purchase/enrolment entry points. It does not delete course material or revoke an existing learner's access, and a previously initiated paid order can still complete. Visibility is saved atomically with the programme revision in a dedicated runtime key; older records stay visible by default without a schema migration. Courses use their existing publication controls. A hidden programme and its linked course are separate records, so hiding one does not silently unpublish the other.

## Degrees

Online and campus degrees share the same light page structure. Only published records appear in the public catalogue. A draft or archived record is not restored from the former sample fallback.

An optional degree image replaces the academic illustration. Enter the actual awarding body separately from the institution name; if the awarding body is missing, the public page explicitly states that it has not been published. A published proposed pathway is still not an enrolment promise. Overview, outcomes, admissions and curriculum are stored with the degree record. Existing curriculum-array records remain readable. Publishing a record requires its real description and academic information; this change does not create sample institutions or degrees automatically.

The homepage displays degree-card skeletons while its first catalogue request is pending. The degree catalogue and detail routes also display loading placeholders, with retry on request failure. With no published degrees, the whole homepage degree section is omitted, including its heading and spacing. Publishing the first degree makes the section appear on the next public read; only levels with published records are offered. The Website Content visibility switch remains an explicit override. Catalogue views revalidate when revisited or refocused and after an editor publishes, so a new listing does not require a frontend deployment.

## Homepage SkyLab examples

Website Content → SkyLab workspace catalogue controls both the workspace list and each homepage worked example. Add, edit, order or remove an entry, then expand its Homepage worked example panel to edit the task and result. Available entries require a working destination; planned entries have no launch button. Changing a label or example never creates a lab runtime.

Each example has an editable title, learner task, prepared output, caption and optional source files. The output can be plain text, a table, a sequence of steps or a page-card illustration. Tables have explicit column headings and matching cells; steps have a title and explanation. The page-card format has fixed presentation fields, not arbitrary markup. Captions should identify illustrative data and assumptions.

Files are literal code or notes, with whitespace and angle brackets preserved. They are rendered as text and never evaluated, embedded as HTML or compiled. A non-code project brief can have no files; the public explorer then omits its code control. The limits are six files per example, 8,000 characters per file, six table columns and twelve rows, or eight output steps. All homepage lab examples together are limited to 250 KB so publication remains a bounded website-content request. Longer teaching materials belong in the actual course or lab.

Changing the output format starts a fresh output of that format; it keeps the task and files. Changing the workspace type does not replace its example. The explicit Use starter button replaces only that entry's example in the unsaved draft. Reloading the saved publication discards that change along with other unsaved edits.

Defaults distinguish the current SQL, Python-pipeline and ML-cohort practice routes from planned combined HTML/CSS/JavaScript, C and C++ workspaces. Their displayed outputs are prepared teaching examples, not results of a live execution.

Existing published workspace entries that predate this editor receive an example matching their type only when their example field is missing. Existing names, descriptions, destinations and authored examples are preserved. An intentionally empty workspace list stays empty.

## SkyAI prepared interactions

Website Content → SkyAI features and meaning edits each tab's label, purpose hint, task heading, explanation and example question. Prompt-library cards can be added, reordered or removed. Each card selects an allowed prepared interaction: explanation, practice, summary, study plan or session note. It cannot introduce an executable instruction or arbitrary destination.

The separate SkyAI prepared teaching example form edits the concept, explanation, key takeaway, practice question and study-plan steps. Its two explicitly labelled Legacy showcase fields control the older showcase's introduction and question placeholder; they do not change the current homepage interaction. Exactly one answer must be correct, and answer labels must be distinct. Keep these fields and the Chat example question about the same topic. The built-in scenario now explains the difference between a user problem and a proposed solution; an existing authored scenario is not overwritten by deployment.

Visitors can try the prepared explanation, practice question, checklist and notes without any claim that an AI model is generating those responses. Demo notes and checklist state belong to the current preview session. Editing the example does not change a learner's actual progress, saved projects or contextual AI responses. Missing tab labels/hints and prompt cards hydrate defaults for older publications, while intentional empty card lists and authored copy remain intact.

## Separate /os project showcase

Website Content → Project showcase on /os (advanced) edits the legacy project presentation's chart, slides and feedback. This JSON editor contains the `labPreview` object fields only. It does **not** change the homepage lab explorer's task, files or output, which live under each workspace entry. The showcase remains a labelled example and does not create a learner project or real review.

## Learner stories

Website Content includes an ordered learner-story editor with name, role, course, quote, optional image and source. Confirm permission and publish a real story to show it on the homepage. With no published stories, this section is hidden. No sample names, ratings or outcomes are seeded. Draft or unapproved stories are also excluded from the public API response, while the admin editor retains them.

Stories appear after the main homepage sections and before the closing action. Unpublish a story to remove it from public display while retaining it for editing, or remove its content record in the editor before publishing the updated website content.

## Save and conflict behavior

Website content is stored under one dedicated runtime configuration key in the database. A save is successful only after storage confirms it. The editor preserves unsaved input on a failed request.

Visited Website Content, Programme Listings and Degree Pathways forms remain mounted when switching between admin sections, preserving unsaved input during that workflow. Public preview links open a new tab. Save before leaving the dashboard or closing the browser tab.

Website, programme and degree editors use revision checks so a stale form cannot silently replace a newer save. Reload the latest record and reapply the intended changes after a conflict. Publishing takes effect on subsequent public reads; an open public tab refreshes content when refocused after the cache freshness window.

No production content is seeded or published by deploying this code. Existing records remain the source of truth.
