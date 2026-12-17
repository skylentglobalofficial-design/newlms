import { prisma } from "./prisma.js"
import { hasPublicCourseDescription } from "./course-publication.js"
import type { Programme } from "./programme-schema.js"
import { readSchemaCapabilities } from "./schema-capabilities.js"

// Read directly from Course Builder so that unpublishing never leaves a stale public copy.
// Only public titles and module headings belong here. Never return lesson notes or quiz data.
export async function builderCatalogue(slug?: string): Promise<Programme[]> {
  const caps = await readSchemaCapabilities()
  if (!caps.coursePublication) return []
  const courses = await prisma.course.findMany({
    where: { authoredInApp: true, publicationStatus: "PUBLISHED", slug },
    orderBy: [{ createdAt: "desc" }, { slug: "asc" }],
    select: {
      id: true,
      title: true,
      category: true,
      level: true,
      price: true,
      slug: true,
      mode: true,
      duration: true,
      desc: true,
      outcomes: true,
      forWhom: true,
      ...(caps.courseWeeklyHours ? { weekly_hours: true } : {}),
      coverStorageKey: true,
      updatedAt: true,
      curriculum: {
        orderBy: { order: "asc" },
        select: {
          title: true,
          nodes: { orderBy: { order: "asc" }, select: { title: true, sourceId: true, nodeType: true } },
        },
      },
    },
  })
  return courses
    .filter((c) => hasPublicCourseDescription(c.desc) && c.curriculum.some((m) => m.nodes.length))
    .map((c) => {
      const nodes = c.curriculum.flatMap((m) => m.nodes)
      const labs = nodes.filter((n) => /^(lab|lck)-/.test(n.sourceId ?? ""))
      const project = labs[0]?.title ?? nodes.find((n) => n.nodeType === "ASSIGNMENT")?.title ?? c.title
      const cover = c.coverStorageKey
        ? "/api/v1/catalog/courses/" + c.slug + "/cover?v=" + c.updatedAt.getTime()
        : undefined
      const modules = c.curriculum
        .filter((m) => m.nodes.length)
        .map((m, i) => ({
          period: "Module " + (i + 1),
          title: m.title,
          topics: m.nodes.map((n) => n.title),
          deliverable:
            m.nodes.find((n) => n.nodeType === "ASSIGNMENT")?.title ??
            "Complete " + m.nodes[m.nodes.length - 1].title,
        }))
      return {
        id: c.id,
        slug: c.slug,
        title: c.title,
        category: c.category,
        type: "skill_course",
        status: "published",
        tuition_slot: null,
        revision: c.updatedAt.getTime(),
        updated_at: c.updatedAt.toISOString(),
        is_featured: false,
        display_order: 1000,
        audience: ["College Student", "Graduate", "Working Pro"],
        duration_label: c.duration === "Not set" ? modules.length + " modules" : c.duration,
        course: {
          cover,
          mode: c.mode,
          level: c.level,
          weekly_hours: c.weekly_hours ?? null,
          forWhom: c.forWhom,
          hasLab: labs.length > 0,
          graded: labs.some((n) => n.sourceId?.startsWith("lck-")),
        },
        fee_inr: c.price,
        next_batch_date: null,
        seat_limit: null,
        checkout_kind: c.price ? "course" : null,
        checkout_slug: c.price ? c.slug : null,
        short_summary: c.desc,
        key_outcomes: c.outcomes.length ? c.outcomes : modules.map((m) => m.deliverable),
        tools_stack: labs.length ? ["SkyLab"] : [],
        target_roles: [],
        curriculum_modules: modules,
        capstone_project: {
          title: project,
          description: labs.length
            ? "Open your project brief and try it in your course workspace."
            : "Work through the published lessons and put the skills into practice.",
          preview_image_url: cover ?? "",
        },
        hero_image_url: cover ?? "",
        faqs: [],
      }
    })
}
