import { z } from "zod"

export const programmeTypes = ["skill_course", "career_track", "advanced_cert", "campus_bootcamp"] as const
export const audiences = ["College Student", "Graduate", "Working Pro"] as const
export const programmeSlug = z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const line = (max = 400) => z.string().trim().min(1).max(max)
const words = z.array(line()).max(30)
const image = z.string().trim().max(2048).refine(value =>
  /^\/(?!\/)[^\\\s]+$/.test(value) || /^https:\/\/[^\s\\]+$/.test(value) && URL.canParse(value),
  "Use an HTTPS image or a path starting with /")
const moduleSchema = z.strictObject({title:line(180),period:line(100),topics:words.min(1),deliverable:line(1000)})
const faq = z.strictObject({question:line(),answer:line(1500)})
export const programmeInput = z.strictObject({
  slug: programmeSlug, title: line(180), type: z.enum(programmeTypes), category: line(100),
  audience: z.array(z.enum(audiences)).min(1).max(3),
  status: z.enum(["draft","published"]), is_featured: z.boolean(),
  display_order: z.int().min(0).max(100000),
  fee_inr: z.literal([499,4999,11999]), duration_label: line(100),
  next_batch_date: z.iso.date().nullable(), seat_limit: z.int().positive().max(100000).nullable(),
  checkout_kind: z.enum(["course","program","workshop"]).nullable(),
  checkout_slug: programmeSlug.nullable(), hero_image_url: image, short_summary: line(1200),
  key_outcomes: words, tools_stack: words, target_roles: words,
  curriculum_modules: z.array(moduleSchema).max(52),
  capstone_project: z.strictObject({title:line(180),description:line(2000),preview_image_url:image}),
  faqs: z.array(faq).max(20),
}).superRefine((item, ctx) => {
  const error = (field:string, message:string) => ctx.addIssue({code:"custom",path:[field],message})
  if (!!item.checkout_slug !== !!item.checkout_kind) error("checkout_slug","Choose both a target type and slug, or neither.")
  if (item.status === "published") {
    for (const key of ["key_outcomes","tools_stack","curriculum_modules","faqs"] as const) {
      if (!item[key].length) error(key,"Add at least one entry before publishing.")
    }
    if (item.type === "campus_bootcamp" && item.fee_inr !== 499) error("fee_inr","Campus registration is ₹499.")
    if (item.type === "career_track" && item.fee_inr === 499) error("fee_inr","Use the Builder or Full Career Track fee.")
    if (/^6[ -]weeks?\b/i.test(item.duration_label) && item.fee_inr !== 4999) error("fee_inr","The six-week sprint costs ₹4,999.")
    if (/^12[ -]weeks?\b/i.test(item.duration_label) && item.fee_inr !== 11999) error("fee_inr","The twelve-week track costs ₹11,999.")
    if (/^2[ -]days?\b/i.test(item.duration_label) && item.fee_inr !== 499) error("fee_inr","The two-day workshop costs ₹499.")
  }
})
export type ProgrammeInput = z.infer<typeof programmeInput>
export type Programme = Omit<ProgrammeInput,"fee_inr"> & {
  fee_inr:number
  checkoutBatch?:{courseSlug:string;courseId:string;batchId:string;startTime:string;endTime:string}|null
  course?: {
    cover?: string
    mode: string
    level: string
    hasLab: boolean
    graded: boolean
    weekly_hours?: number | null
    forWhom?: string[]
  }
  id:string
  tuition_slot:"workshop"|"builder"|"full"|"campus"|null
  revision:number
  updated_at:string
}
