import { Router } from 'express'
import { z } from 'zod'

import { prisma } from '../lib/prisma.js'
import { readSchemaCapabilities } from '../lib/schema-capabilities.js'
import { overlayPublicCourse, overlayPublicProgramme } from '../lib/public-catalogue-copy.js'
import { downloadFile, StorageServiceError } from '../lib/storage.js'
import { courseIsEnrolable, hasPublicCourseDescription } from '../lib/course-publication.js'
import { programIsCatalogueVisible, readProgramCatalogueVisibility } from '../lib/program-catalogue-visibility.js'

const router = Router()

const slugParamSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
})

const publicNodeSelect = {
  sourceId: true,
  order: true,
  title: true,
  nodeType: true,
  duration: true,
} as const

const curriculumInclude = {
  curriculum: {
    orderBy: { order: 'asc' as const },
    include: {
      nodes: {
        orderBy: { order: 'asc' as const },
        select: publicNodeSelect,
      },
    },
  },
}

/**
 * Only public curriculum metadata is selected; lesson bodies, solutions and files
 * are deliberately excluded from the catalogue response.
 */
function programCourseInclude(publication: boolean) {
  return {
    programCourses: {
      orderBy: { sortOrder: 'asc' as const },
      include: {
        course: {
          select: {
            slug: true,
            title: true,
            category: true,
            desc: true,
            updatedAt: true,
            ...(publication ? { publicationStatus: true, authoredInApp: true, coverStorageKey: true } : {}),
            curriculum: {
              orderBy: { order: 'asc' as const },
              select: { id: true, sourceId: true, order: true, title: true, description: true, duration: true, topics: true, nodes: { orderBy: { order: 'asc' as const }, select: publicNodeSelect } },
            },
          },
        },
      },
    },
  }
}

function publicCoverUrl(course: { slug: string; coverStorageKey?: string | null; updatedAt: Date }): string | undefined {
  return course.coverStorageKey ? `/api/v1/catalog/courses/${encodeURIComponent(course.slug)}/cover?v=${course.updatedAt.getTime()}` : undefined
}

function countLearnableNodes(
  curriculum: Array<{ nodes: Array<{ nodeType: string }> }>,
): number {
  return curriculum.reduce(
    (sum, module) => sum + module.nodes.filter((node) => node.nodeType !== 'TOPIC').length,
    0,
  )
}

function withProgramFacts<
  T extends {
    slug: string
    desc: string
    format: string
    moduleCount: number
    curriculum?: Array<{ sourceId: string | null; order: number; title: string; description: string | null; duration: string | null; topics: string[]; nodes: Array<{ sourceId: string | null; order: number; title: string; nodeType: string; duration: string | null }> }>
    programCourses: Array<{
      course: {
        slug: string
        title: string
        category: string
        desc: string
        publicationStatus?: string
        authoredInApp?: boolean
        coverStorageKey?: string | null
        updatedAt: Date
        curriculum: Array<{ id: string; sourceId: string | null; order: number; title: string; description: string | null; duration: string | null; topics: string[]; nodes: Array<{ sourceId: string | null; order: number; title: string; nodeType: string; duration: string | null }> }>
      }
    }>
  },
>(program: T) {
  const { programCourses: linked, curriculum, ...rest } = program
  const programCourses = linked.filter((link) => (link.course.publicationStatus ?? 'PUBLISHED') === 'PUBLISHED' && (!link.course.authoredInApp || hasPublicCourseDescription(link.course.desc)))
  const moduleCountFromCourses = programCourses.reduce(
    (sum, link) => sum + link.course.curriculum.length,
    0,
  )
  // Brochure curriculum on the programme row is not a taught module count.
  // A programme with no published linked course reports zero. Its published
  // outline remains a separate field and cannot grant learner access.
  return overlayPublicProgramme({
    ...rest,
    category: programCourses[0]?.course.category ?? '',
    coverUrl: programCourses.find(link => link.course.coverStorageKey) ? publicCoverUrl(programCourses.find(link => link.course.coverStorageKey)!.course) : undefined,
    ...(curriculum ? { curriculum: curriculum.map(module => ({ sourceId: module.sourceId, order: module.order, title: module.title, description: module.description, duration: module.duration, topics: module.topics, nodes: module.nodes })) } : {}),
    linkedCourses: programCourses.map(({ course }) => ({ slug: course.slug, title: course.title, coverUrl: publicCoverUrl(course), curriculum: course.curriculum.map(({ id: _id, ...module }) => module) })),
    linkedCourseSlugs: programCourses.map((link) => link.course.slug),
    moduleCount: moduleCountFromCourses,
  })
}

router.get('/courses', async (_request, response, next) => {
  response.setHeader('Cache-Control', 'no-store')
  try {
    const publication = (await readSchemaCapabilities()).coursePublication
    const courses = await prisma.course.findMany({
      ...(publication ? { where: { publicationStatus: 'PUBLISHED' as const } } : {}),
      orderBy: { title: 'asc' },
      select: {
        slug: true,
        title: true,
        desc: true,
        outcomes: true,
        category: true,
        level: true,
        duration: true,
        mode: true,
        price: true,
        originalPrice: true,
        projectCount: true,
        updatedAt: true,
        ...(publication ? { publicationStatus: true, authoredInApp: true, coverStorageKey: true } : {}),
        ...curriculumInclude,
      },
    })

    response.json({
      data: courses.filter((course) => !course.authoredInApp || hasPublicCourseDescription(course.desc)).map((course) => ({
        slug: course.slug,
        title: course.title,
        authoredInApp: course.authoredInApp === true,
        enrollable: publication && courseIsEnrolable({
          slug: course.slug, publicationStatus: course.publicationStatus!, authoredInApp: course.authoredInApp === true, desc: course.desc,
        }),
        category: course.category,
        level: course.level,
        duration: course.duration,
        description: course.desc,
        outcome: course.outcomes[0],
        mode: course.mode,
        coverUrl: publicCoverUrl(course),
        price: course.price,
        originalPrice: course.originalPrice,
        moduleCount: course.curriculum.length,
        lessonCount: countLearnableNodes(course.curriculum),
        projectCount: course.projectCount,
      })),
    })
  } catch (error) {
    next(error)
  }
})

router.get('/programs', async (_request, response, next) => {
  response.setHeader('Cache-Control', 'no-store')
  try {
    const publication = (await readSchemaCapabilities()).coursePublication
    const programs = await prisma.program.findMany({
      orderBy: { name: 'asc' },
      include: { pricing: true, ...programCourseInclude(publication) },
    })
    const visibility = await readProgramCatalogueVisibility(prisma, programs.map((program) => program.id))
    response.json({ data: programs.filter((program) => visibility.get(program.id) === true).map(withProgramFacts) })
  } catch (error) {
    next(error)
  }
})

router.get('/programs/:slug', async (request, response, next) => {
  response.setHeader('Cache-Control', 'no-store')
  const parsed = slugParamSchema.safeParse(request.params)
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid slug' })
    return
  }

  try {
    const publication = (await readSchemaCapabilities()).coursePublication
    const program = await prisma.program.findUnique({
      where: { slug: parsed.data.slug },
      // The programme's published outline is separate from linked taught modules.
      include: { pricing: true, ...curriculumInclude, ...programCourseInclude(publication) },
    })
    if (!program || !await programIsCatalogueVisible(prisma, program.id)) {
      response.status(404).json({ error: 'Program not found' })
      return
    }
    response.json({ data: withProgramFacts(program) })
  } catch (error) {
    next(error)
  }
})

router.get('/courses/:slug', async (request, response, next) => {
  response.setHeader('Cache-Control', 'no-store')
  const parsed = slugParamSchema.safeParse(request.params)
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid slug' })
    return
  }

  try {
    const { coursePublication: publication, courseWeeklyHours } = await readSchemaCapabilities()
    const course = await prisma.course.findUnique({
      where: { slug: parsed.data.slug },
      select: {
        slug: true,
        title: true,
        category: true,
        level: true,
        duration: true,
        mode: true,
        price: true,
        originalPrice: true,
        desc: true,
        longDesc: true,
        outcomes: true,
        forWhom: true,
        ...(courseWeeklyHours ? { weekly_hours: true } : {}),
        projectCount: true,
        updatedAt: true,
        ...(publication ? { publicationStatus: true, authoredInApp: true, coverStorageKey: true } : {}),
        ...curriculumInclude,
      },
    })
    if (!course || (publication && (course.publicationStatus !== 'PUBLISHED'
      || (course.authoredInApp && !hasPublicCourseDescription(course.desc))))) {
      response.status(404).json({ error: 'Course not found' })
      return
    }
    const published = overlayPublicCourse({
      slug: course.slug,
      desc: course.desc,
      longDesc: course.longDesc,
      outcomes: course.outcomes,
      forWhom: course.forWhom,
      mode: course.mode,
    })
    response.json({
      data: {
        slug: course.slug,
        title: course.title,
        authoredInApp: course.authoredInApp === true,
        coverUrl: publicCoverUrl(course),
        enrollable: publication && courseIsEnrolable({
          slug: course.slug, publicationStatus: course.publicationStatus!, authoredInApp: course.authoredInApp === true, desc: course.desc,
        }),
        category: course.category,
        level: course.level,
        duration: course.duration,
        mode: published.mode,
        price: course.price,
        originalPrice: course.originalPrice,
        desc: published.desc,
        longDesc: published.longDesc,
        outcomes: published.outcomes,
        forWhom: published.forWhom,
        weekly_hours: course.weekly_hours ?? null,
        projectCount: course.projectCount,
        moduleCount: course.curriculum.length,
        lessonCount: countLearnableNodes(course.curriculum),
        curriculum: course.curriculum.map((module) => ({
          sourceId: module.sourceId,
          order: module.order,
          title: module.title,
          description: module.description,
          duration: module.duration,
          topics: module.topics,
          nodes: module.nodes.map((node) => ({
            sourceId: node.sourceId,
            order: node.order,
            title: node.title,
            nodeType: node.nodeType,
            duration: node.duration,
          })),
        })),
      },
    })
  } catch (error) {
    next(error)
  }
})

router.get('/courses/:slug/cover', async (request, response, next) => {
  const parsed = slugParamSchema.safeParse(request.params)
  if (!parsed.success) { response.status(400).json({ error: 'Invalid slug' }); return }
  try {
    if (!(await readSchemaCapabilities()).coursePublication) { response.status(404).end(); return }
    const course = await prisma.course.findUnique({ where: { slug: parsed.data.slug }, select: { publicationStatus: true, authoredInApp: true, desc: true, coverStorageKey: true, coverContentType: true } })
    if (!course || course.publicationStatus !== 'PUBLISHED' || (course.authoredInApp && !hasPublicCourseDescription(course.desc)) || !course.coverStorageKey || !course.coverContentType || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(course.coverContentType)) { response.status(404).end(); return }
    const image = await downloadFile(course.coverStorageKey)
    response.set({ 'Content-Type': course.coverContentType, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=300' }).send(image)
  } catch (error) {
    if (error instanceof StorageServiceError) { response.status(error.code === 'FILE_NOT_FOUND' ? 404 : 503).end(); return }
    next(error)
  }
})

export default router
