import type { Programme } from "../../server/src/lib/programme-schema"
import { courseRefund } from "./refund-copy"

/**
 * Self-paced courses are built from Course Builder records, which carry no FAQs,
 * tools or target roles. Fill only those gaps, and only with statements that are
 * already true of every self-paced course or that the course's own modules and
 * "for whom" copy support. Live programmes are CMS-authored and never touched.
 */
type Grounding = Partial<Pick<Programme, "tools_stack" | "target_roles" | "is_featured" | "display_order">>

const grounding: Record<string, Grounding> = {
  // Modules 2-5 produce a research note, a priority memo and a written product specification;
  // the course's own audience copy names Associate Product Manager and Product Analyst roles.
  "product-management": {
    tools_stack: ["Research note", "Priority memo", "Product specification"],
    target_roles: ["Associate Product Manager", "Product Analyst"],
    is_featured: true,
    display_order: 5,
  },
}

export function selfPacedFaqs(item: Pick<Programme, "fee_inr" | "checkout_kind">): Programme["faqs"] {
  const faqs: Programme["faqs"] = [
    {
      question: "How does this course work?",
      answer: "It is self-paced. You work through the published modules and their activities on your own schedule. There are no live sessions and no fixed timetable.",
    },
  ]
  if (item.fee_inr > 0 && item.checkout_kind) {
    faqs.push({
      question: "How do I get access after paying?",
      answer: "Sign in, then continue to checkout. Access is linked to your account once payment is verified.",
    })
  }
  if (item.fee_inr > 0) {
    faqs.push({
      question: "What is the refund policy?",
      answer: courseRefund + " The payment and refund terms list the full conditions.",
    })
  }
  faqs.push({
    question: "Is the certificate a job guarantee?",
    answer: "No. A certificate is a verifiable record of completion — not project evidence, and not a job guarantee. Anyone can check an issued certificate by its ID on the verify page.",
  })
  return faqs
}

export function withCatalogueFallbacks(item: Programme): Programme {
  if (!item.course) return item
  const extra = grounding[item.slug]
  return {
    ...item,
    tools_stack: item.tools_stack.length ? item.tools_stack : extra?.tools_stack ?? [],
    target_roles: item.target_roles.length ? item.target_roles : extra?.target_roles ?? [],
    is_featured: item.is_featured || Boolean(extra?.is_featured),
    display_order: extra?.display_order !== undefined && item.display_order >= 1000 ? extra.display_order : item.display_order,
    faqs: item.faqs.length ? item.faqs : selfPacedFaqs(item),
  }
}
