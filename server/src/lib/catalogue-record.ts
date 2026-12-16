import type { PublicProgramme } from "@prisma/client"

// The original fee column is restricted to the original three price points.
// New prices live in price_inr. A null price identifies a pre-upgrade row.
export function launchDefaults(
  row: Pick<
    PublicProgramme,
    | "tuition_slot"
    | "type"
    | "title"
    | "duration_label"
    | "next_batch_date"
    | "key_outcomes"
    | "fee_inr"
    | "revision"
  >,
) {
  const campus = row.type === "campus_bootcamp",
    workshop = row.tuition_slot === "workshop",
    full = row.tuition_slot === "full"
  const defaults: Record<string, string> = {
    "2-Day Live Weekend Workshop": "2-Day Live AI & Data Workshop",
    "12-Week Full Career Track": "12-Week Full Career Track + 3 Mock Interviews",
    "2-Day On-Campus Live AI & Data Bootcamp": "2-Day Campus AI & Data Bootcamp",
  }
  return {
    price_inr: row.fee_inr,
    portal: campus ? "colleges" : workshop ? "both" : "individuals",
    title:
      row.revision === 1 && row.tuition_slot && Object.hasOwn(defaults, row.title)
        ? defaults[row.title]
        : row.title,
    offering: campus
      ? "campus_bootcamp"
      : row.tuition_slot === "builder"
        ? "sprint"
        : row.type === "career_track"
          ? "career_track"
          : "workshop",
    schedule_label: campus ? "12 hours over two days" : workshop ? "Sat–Sun live" : row.duration_label,
    outcomes_working: row.key_outcomes,
    interview_slots: full ? 3 : 0,
    next_batch_date: full && row.revision === 1 && !row.next_batch_date ? "2027-01-03" : row.next_batch_date,
  }
}
export function catalogueRecord(row: PublicProgramme) {
  const { price_inr, ...fields } = row
  if (price_inr !== null) return { ...fields, fee_inr: price_inr }
  const { price_inr: fee_inr, ...initial } = launchDefaults(row)
  return { ...fields, ...initial, fee_inr }
}
