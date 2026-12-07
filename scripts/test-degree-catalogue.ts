import { catalogueOrSamples, degreeDocumentFrom, degreeFromPublicRow, degreesFromPublicPayload, mergeDegreeCatalogues, safeDegreeUrl } from "../src/lib/degree-catalogue.ts"
import { getDegree, listDegrees, type Degree } from "../src/lib/degrees.ts"
import { homepageDegreeState } from "../src/lib/homepage-degrees.ts"

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

const published = degreesFromPublicPayload({
  data: [
    {
      slug: "confirmed-computing",
      title: "BSc Computing",
      level: "UNDERGRADUATE",
      deliveryMode: "ONLINE",
      discipline: "Computing",
      status: "PUBLISHED",
      sample: false,
      duration: "3 years",
      intake: null,
      skills: ["SQL", ""],
      careerRoles: [],
      institution: { slug: "harbor", name: "Harbor Institute", verified: true, logoUrl: null },
    },
    {
      slug: "draft-hidden",
      title: "Hidden",
      level: "UNDERGRADUATE",
      deliveryMode: "CAMPUS",
      discipline: "Business",
      status: "DRAFT",
      sample: false,
    },
    { slug: "broken" },
  ],
})

assert(published.length === 1, "Only a complete published row is listed")
assert(published[0].sample === false, "A published degree keeps its sample flag")
assert(published[0].institution?.name === "Harbor Institute", "Institution name comes from the API")
assert(published[0].status === "open", "A published degree is open in the page model")
assert(published[0].skills?.join() === "SQL", "Blank skills are dropped")
assert(published[0].duration === "3 years", "Duration is kept when the API sends it")

assert(degreesFromPublicPayload({ data: [] }).length === 0, "An empty catalogue adds nothing")
assert(degreesFromPublicPayload(null).length === 0, "An unreadable payload adds nothing")
assert(degreesFromPublicPayload({ error: "unavailable" }).length === 0, "An error body adds nothing")

const samples = listDegrees()
assert(samples.length === 0, "Local helper does not invent unpublished degree records")
assert(getDegree("sample-ug-business") === null, "Removed sample routes cannot bypass publication")
assert(catalogueOrSamples([]).length === 0, "An intentionally empty API catalogue remains empty")
const staleSample: Degree = { ...published[0], slug: "retired-sample", sample: true, status: "coming_soon" }
assert(mergeDegreeCatalogues([staleSample], []).length === 0, "Archiving the last published record does not restore a local sample")
const merged = mergeDegreeCatalogues([staleSample], published)
assert(merged.length === published.length, "Only published API records are returned")
assert(merged.some((degree) => degree.slug === "confirmed-computing"), "The published degree is present")
assert(!merged.some((degree) => degree.slug === staleSample.slug), "A stale sample is not merged into the catalogue")

const replacement: Degree = { ...published[0], slug: staleSample.slug, title: "Published title" }
const replaced = mergeDegreeCatalogues([staleSample], [replacement])
assert(replaced.length === 1, "The same slug does not create a second listing")
assert(replaced[0].title === "Published title", "The current published content is authoritative")

const detail = degreeFromPublicRow({
  ...published[0],
  status: "PUBLISHED",
  eligibility: "Foundation mathematics",
  description: "Published introduction",
  tuitionFee: "Fee confirmed on enquiry",
  curriculum: [{ label: "Term one", subjects: ["Querying", ""], teaching: "Published teaching note" }, { label: "Incomplete" }],
  institution: { name: "Harbor Institute", awardingBody: "Harbor University" },
})
assert(detail?.eligibility === "Foundation mathematics", "Eligibility comes from the published detail")
assert(detail?.curriculum?.length === 1 && detail.curriculum[0].subjects.join() === "Querying", "Valid curriculum stages come from the detail")
assert(detail?.institution?.awardingBody === "Harbor University", "Awarding body comes from the published detail")
assert(detail?.description === "Published introduction", "Published introduction is preserved")
assert(detail?.tuitionFee === "Fee confirmed on enquiry", "Published tuition wording is preserved")
assert(detail?.curriculum?.[0].teaching === "Published teaching note", "Legacy stage teaching notes are preserved")
assert(degreeFromPublicRow({ ...published[0], status: "DRAFT" }) === null, "A draft cannot render on the detail page")
assert(degreeFromPublicRow({ ...published[0], status: "ARCHIVED" }) === null, "An archived degree cannot render on the detail page")
assert(degreeFromPublicRow({ ...published[0], status: "COMING_SOON" }) === null, "A private coming-soon record cannot render on the detail page")
assert(degreesFromPublicPayload({ data: [{ ...published[0], status: "ARCHIVED" }] }).length === 0, "An archived row cannot reappear in the catalogue")

const authored = degreeFromPublicRow({
  ...published[0], status: "PUBLISHED",
  curriculum: {
    schemaVersion: 1,
    stages: [{ label: "Semester one", subjects: ["Research"], teaching: "Seminar" }],
    content: {
      heroAsset: { src: "/images/degree-cover.webp", alt: "Academic library", standIn: false },
      overview: "Published overview",
      outcomes: ["Build an analysis", ""],
      admissions: "Published admissions details",
      brochureUrl: "https://example.com/degree.pdf",
      sectionTitles: { curriculum: "What you study" },
    },
  },
})
assert(authored?.heroAsset?.src === "/images/degree-cover.webp", "Authored hero image reaches the public detail")
assert(authored?.heroAsset?.standIn === false, "The image provenance choice is retained")
assert(authored?.curriculum?.[0].subjects[0] === "Research", "Versioned curriculum stages are readable")
assert(authored?.content?.overview === "Published overview", "Overview comes from the same degree record")
assert(authored?.content?.outcomes?.join() === "Build an analysis", "Authored outcomes are retained without blank rows")
assert(authored?.content?.sectionTitles?.curriculum === "What you study", "Authored section labels are retained")
assert(authored?.content?.brochureUrl === "https://example.com/degree.pdf", "A safe brochure URL is retained")
const summaryWithImage = degreeFromPublicRow({ ...published[0], status: "PUBLISHED", heroAsset: { src: "/images/degree-cover.webp", alt: "Academic library" } })
assert(summaryWithImage?.heroAsset?.src === "/images/degree-cover.webp", "Catalogue summary accepts the server's hero asset")

for (const unsafe of ["javascript:alert(1)", "data:image/svg+xml,x", "//example.com/image", "/%2fexample.com/image", "/%5cexample.com/image", "https://user:pass@example.com/image", "https://example.com/<image>"]) {
  assert(safeDegreeUrl(unsafe) === undefined, "Unsafe media or brochure URL is rejected: " + unsafe)
}
assert(safeDegreeUrl("https://example.com/image.webp") === "https://example.com/image.webp", "HTTPS media is accepted")
assert(degreeDocumentFrom({ content: { heroAsset: { src: "javascript:alert(1)", alt: "Unsafe" } } }).content.heroAsset === undefined, "Unsafe stored imagery cannot render")

assert(homepageDegreeState([], false, false).phase === "loading", "Initial degree request has a loading skeleton")
assert(homepageDegreeState([], true, false).phase === "hidden", "No published degrees removes the entire homepage section")
assert(homepageDegreeState(published, true, true).phase === "hidden", "A failed request cannot expose stale degree cards")
const postgraduate: Degree = { ...published[0], slug: "published-masters", title: "MSc Computing", level: "POSTGRADUATE" }
const firstPublication = homepageDegreeState([postgraduate], true, false)
assert(firstPublication.phase === "ready" && firstPublication.selectedLevel === "POSTGRADUATE", "A first postgraduate publication automatically selects its available level")
assert(firstPublication.items[0]?.slug === postgraduate.slug, "A newly published degree becomes visible without changing homepage content")
const bothLevels = homepageDegreeState([...published, postgraduate], true, false, "POSTGRADUATE")
assert(bothLevels.levels.length === 2 && bothLevels.items[0]?.slug === postgraduate.slug, "A valid visitor level choice is preserved")
const withdrawnLevel = homepageDegreeState(published, true, false, "POSTGRADUATE")
assert(withdrawnLevel.selectedLevel === "UNDERGRADUATE" && withdrawnLevel.items.length > 0, "Withdrawing the selected level falls back to a published level")
assert(homepageDegreeState([], true, false, "POSTGRADUATE").phase === "hidden", "Archiving the final degree hides the section again")

console.log("Degree catalogue checks passed.")
