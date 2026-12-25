import { usableCopy } from "./public-copy.js"
import { z } from "zod"

export const programmeTypes = ["skill_course", "career_track", "advanced_cert", "campus_bootcamp"] as const
export const audiences = ["College Student", "Graduate", "Working Pro"] as const
export const programmeSlug = z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const line = (max = 400) => z.string().trim().min(1).max(max)
const words = z.array(line()).max(30)
export const programmeImage = z.string().trim().max(2048).refine(value =>
  /^\/(?!\/)[^\\\s]+$/.test(value) || /^https:\/\/[^\s\\]+$/.test(value) && URL.canParse(value),
  "Use an HTTPS image or a path starting with /")
const moduleSchema = z.strictObject({title:line(180),period:line(100),topics:words.min(1),deliverable:line(1000)})
const faq = z.strictObject({question:line(),answer:line(1500)})
export const programmeInput = z.strictObject({
  slug: programmeSlug, title: line(180), type: z.enum(programmeTypes), category: line(100),
  audience: z.array(z.enum(audiences)).min(1).max(3),
  status: z.enum(["draft","published"]), is_featured: z.boolean(),
  display_order: z.int().min(0).max(100000),
  portal:z.enum(["individuals","colleges","both"]).optional(),
  offering:z.enum(["workshop","sprint","career_track","campus_bootcamp"]).optional(),
  schedule_label:z.string().trim().max(100).optional(),outcomes_working:words.optional(),
  checkout_enabled:z.boolean().optional(), courseId:z.uuid().nullable().optional(),
  interview_slots:z.int().min(0).max(12).optional(),
  fee_inr: z.int().min(0).max(1000000), duration_label: line(100),
  next_batch_date: z.iso.date().nullable(), seat_limit: z.int().positive().max(100000).nullable(),
  checkout_kind: z.enum(["course","program","workshop"]).nullable(),
  checkout_slug: programmeSlug.nullable(), hero_image_url: programmeImage.or(z.literal("")), short_summary: line(1200),
  key_outcomes: words, tools_stack: words, target_roles: words,
  curriculum_modules: z.array(moduleSchema).max(52),
  capstone_project: z.strictObject({title:line(180),description:line(2000),preview_image_url:programmeImage.or(z.literal(""))}),
  faqs: z.array(faq).max(20),
}).superRefine((item, ctx) => {
  const error = (field:string, message:string) => ctx.addIssue({code:"custom",path:[field],message})
  if (!!item.checkout_slug !== !!item.checkout_kind) error("checkout_slug","Choose both a target type and slug, or neither.")
  if (item.status === "published") {
    for (const key of ["title", "category", "short_summary"] as const) {
      if (!usableCopy(item[key], key === "short_summary")) error(key, "Replace placeholder copy before publishing.")
    }
    if (!usableCopy(item.capstone_project.title) || !usableCopy(item.capstone_project.description, true)) {
      error("capstone_project", "Provide a real project title and description.")
    }
    item.curriculum_modules.forEach((module, index) => {
      if (!usableCopy(module.deliverable, true)) {
        ctx.addIssue({code:"custom", path:["curriculum_modules",index,"deliverable"], message:"Describe the work learners will submit."})
      }
    })
    for (const key of ["key_outcomes","tools_stack","curriculum_modules","faqs"] as const) {
      if (!item[key].length) error(key,"Add at least one entry before publishing.")
    }
    if (item.checkout_kind && !item.fee_inr) error("fee_inr","A payable listing requires a positive fee.")
  }
})
export type ProgrammeInput = z.infer<typeof programmeInput>
export type Programme = ProgrammeInput & {
  weekly_effort?:string | null
  checkoutBatch?:{courseSlug:string;courseId:string;batchId:string;startTime:string;endTime:string}|null
  course?: {
    cover?: string
    mode: string
    level: string
    hasLab: boolean
    graded: boolean
    forWhom?: string[]
  }
  id:string
  tuition_slot:"workshop"|"builder"|"full"|"campus"|null
  seats_enrolled?:number
  revision:number
  updated_at:string
}
