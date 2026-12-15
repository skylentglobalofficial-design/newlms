# Skylent learner workspace and course publishing handoff

## Where each record appears

| Surface | Source and placement | Learner action |
| --- | --- | --- |
| Home, course discovery | Up to six matching public records. The featured order comes first. Type and subject controls are above the cards. The left rail names the same records. | Select a name or card for details. Explore all courses carries the current type and subject to the catalogue. |
| Courses, `/courses` | All eligible published teaching courses, certificate programmes and professional programmes. Each record keeps its own title, availability and cover. | Search and filter by subject, type, level, format, duration and enrolment. Sort by featured order or name. The URL preserves the filters. |
| Student, Explore Programmes | The same discovery component, filters, records and detail drawer open inside the signed-in workspace. Mobile refinements sit under Show filters. | Search, open a card and close it to return to the same view. The current offer controls enrolment. |
| Student, My Courses | The signed-in learner’s direct enrolments and courses in enrolled programmes. An enrolled course can remain available after public withdrawal. | Open the lesson player and resume actual progress. Missing lesson counts display as unknown. |
| Course Studio, `/dashboard/curriculum` | Draft and published teaching records. The status beside the selected record checks the public catalogue. The saved image preview works in draft. | Create or edit teaching content, upload a cover and publish. Public Course Page opens that teaching record. |
| Admin, Programme Listings | A separately named pathway with its own type, linked courses, public visibility and enrolment settings. | Edit the pathway here. Hiding it preserves independently published courses and existing learner access. |

Two cards with the same name can be a course and a linked programme. Their badges and detail destinations identify the records. Use a distinctive programme name when the offering is genuinely broader. Course links use `/course/<slug>` and programme links use `/courses/<slug>` through the catalogue. The signed-in homepage can redirect to the learner dashboard. Use a signed-out window to review public Home.

## Add a teaching course

1. Open **Course Studio → 1. Select or Create Course → New course**. Enter a learner-facing title, a stable URL slug and one specific category such as Finance, Marketing or IT. Use a consistent category spelling across related records. Published subjects supply the filters.
2. Write a course overview that names the task and its output. For example, a budget course could ask learners to prepare a quarterly cash forecast and explain two assumptions. Add the actual level, duration and listed price. Enter outcomes and intended audience where known. Choose **Create draft course**.
3. In **2. Add Module**, name and order a module. Under **3. Add Lecture Under Module**, choose its parent module, lesson type and title. Add the teaching material appropriate to the lesson. Publication requires at least one module, one lecture and a meaningful description.
4. Select the course and use **Upload course cover**. The image saves on upload. Check the saved preview and filename. **Edit Course Details → Save Course Changes** saves text edits. The media panel’s cover upload writes to the same course.
5. Choose **Publish course**. Wait for the status to show the public title. Use **Public Course Page** to check the teaching record, its curriculum and image. Visibility and ability to enrol are separate. An open, confirmed offer controls the enrolment action.
6. In **Website Content → Catalogue order**, select the published record, add it to the feature list, position it and publish the website changes. The first six matches appear on Home. Unfeatured published matches fill available places. A stale featured key cannot restore a withdrawn course.
7. In a signed-out window, verify the Home card and Courses search. In a student session, verify Explore Programmes. An existing enrolment is needed to check My Courses. **Revert to Draft** removes public discovery and preserves enrolled learners’ course access.

## Programme and support settings

In **Programme Listings**, choose an existing programme or **New programme**, name it and select its actual **Programme type**. Link the teaching courses in learner order. Choose **Show in public catalogue** when ready, set enrolment availability and save. An eligible programme can appear alongside its teaching courses. The programme draws its subject from its first eligible linked course and uses the first available uploaded linked-course cover.

| Discovery control | Source |
| --- | --- |
| Skill courses | Published standalone teaching records, including courses linked into a programme |
| Certificate programmes | Explicit CERTIFICATE programme type. Certificate issuance depends on the learner’s eligibility. |
| Professional programmes | Explicit PROFESSIONAL programme type |
| Career assistance | **Career support → Included** on an eligible programme. Verify the actual service and its terms before enabling this setting. Unspecified and Not included are excluded. |

Keep course subject and programme type separate. Finance is a subject. Professional is a programme type. Career assistance describes a service. Adding an IT or Marketing label alone cannot create a course.

## Photo brief and hierarchy

| Placement | Asset and purpose |
| --- | --- |
| Student welcome | The existing licensed study photograph identifies the learning workspace. The adjacent copy and resume action use the signed-in learner’s information. The person pictured is illustrative. |
| Course tile, drawer and full detail | Use one distinctive photograph for the course. Put it above the title on the card and above the facts on detail. Reusing it lets learners recognise the same course after opening it. |
| My Courses and Resume | Use a smaller crop of that course cover beside its title. Reserve the main space for progress and the next action. The enrolled learner can see the saved cover after public withdrawal. |
| Missing or broken upload | Show a relevant existing subject photograph when available, then subject artwork. These defaults are illustrative. A later valid upload takes priority. |
| Filters, settings and wallet | Text labels, values and actions carry the information. Images belong next to learning content. |

For a new cover, supply a **16:9 landscape image**, ideally **1280 × 720**. Keep the subject in the central area so both the large card and small thumbnail retain it. Aim for **350 KB or less**. WebP is preferred for a photograph; JPEG, PNG and GIF are also accepted. The size is a delivery target. The request body includes base64 overhead and server limits apply. Keep headlines, prices and badges in the live fields where edits and assistive technology can reach them.

| Subject | Suggested original or licensed photo |
| --- | --- |
| IT | A workstation showing the type of system or project taught, with dummy data on screen |
| Marketing | A campaign storyboard, creative review or audience-planning session |
| Finance | A budgeting worksheet, forecast or statement with fictional figures |
| Design | A sketch, prototype or usability session focused on the work |

## Verification handoff

On a disposable local PostgreSQL database, exercise Course Studio creation, a module and lecture, draft image preview, publication, title edit, cover replacement, homepage subject selection, catalogue search and detail, learner enrolment, lesson completion, a lab verification check, mobile filters and menu, public withdrawal and continuing enrolled access. Repeat My Courses with a second account. Revalidate the release gate and presentation browser workflow on the pull request when the source changes. Screenshots from fixture accounts illustrate the flow. Actual production learner records and private admin settings require an authorised signed-in session.

The Career Prep entry is part of learner navigation. Its interior workflows and other role dashboards have separate product scopes. This delivery contains application and presentation changes. It requires no content migration.
