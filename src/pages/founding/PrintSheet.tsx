import type { Programme } from "../../../server/src/lib/programme-schema"
import type { CatalogCurriculumModule } from "@/lib/catalog-api"

type Block = { title: string; lines: readonly string[] }
type Sheet = { title: string; subtitle: string; sections: Block[] }

// Create a self-contained A4 sheet. Assign all CMS copy through textContent, including the title.
export function downloadSheets(filename: string, pages: Sheet[]) {
  const doc = document.implementation.createHTMLDocument(pages[0].title)
  doc.documentElement.lang = "en"
  const add = (parent: HTMLElement, tag: string, text = "") => {
    const element = doc.createElement(tag)
    element.textContent = text
    parent.append(element)
    return element
  }
  add(doc.head, "meta").setAttribute("charset", "utf-8")
  const viewport = add(doc.head, "meta")
  viewport.setAttribute("name", "viewport")
  viewport.setAttribute("content", "width=device-width,initial-scale=1")
  add(doc.head, "style", `
    @page{size:A4;margin:16mm}
    body{margin:0 auto;max-width:178mm;color:#0a0a0d;font:11pt/1.5 Inter,Arial,sans-serif;overflow-wrap:anywhere}
    main{padding:24px;break-before:page}
    header,footer{border-block:1px solid #4c1d95;padding-block:12px;color:#4c1d95;font-weight:bold}
    h1,h2{font-family:"Plus Jakarta Sans",Arial,sans-serif;line-height:1.18;break-after:avoid}
    h1{font-size:24pt;margin-bottom:6px}
    h2{font-size:13pt;color:#4c1d95}
    section{border-top:1px solid #dedee8;break-inside:avoid;padding:5px 0 12px}
    p{margin:4px 0 12px} button{display:block;margin:16px auto;padding:12px;background:#4c1d95;color:white;border:none;cursor:pointer}
    @media print{button{display:none}main{padding:0}main:first-of-type{break-before:auto}}
  `)
  add(doc.body, "button", "Print / Save as PDF").setAttribute("onclick", "window.print()")
  for (const page of pages) {
    const main = add(doc.body, "main")
    add(main, "header", "Skylent   /   skylent.live")
    add(main, "h1", page.title)
    add(main, "p", page.subtitle)
    for (const block of page.sections) {
      const section = add(main, "section")
      add(section, "h2", block.title)
      for (const line of block.lines) if (line) add(section, "p", line)
    }
    add(main, "footer", "Skylent Global   ·   support@skylent.live   ·   +91 6370044001")
  }
  const url = URL.createObjectURL(new Blob(["<!doctype html>", doc.documentElement.outerHTML], { type: "text/html;charset=utf-8" }))
  const link = document.createElement("a")
  link.href = url
  link.download = "Skylent-" + filename + ".html"
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

type Course = { slug: string; title: string; duration?: string; curriculum: readonly CatalogCurriculumModule[] }

export function Syllabus(props: { item: Programme } | { course: Course }) {
  const track = "item" in props ? props.item : props.course
  const modules = "item" in props ? props.item.curriculum_modules : props.course.curriculum
  if (!modules.length) return null
  function download() {
    const sections = "item" in props
      ? props.item.curriculum_modules.map(m => ({
          title: [m.period, m.title].filter(Boolean).join(" · "),
          lines: [m.topics.join(" · "), m.deliverable && "Deliverable · " + m.deliverable],
        }))
      : props.course.curriculum.map((m, i) => ({
          title: (i + 1) + ". " + m.title,
          lines: [m.description ?? "", (m.nodes.length ? m.nodes.map(n => n.title) : m.topics ?? []).join(" · ")],
        }))
    downloadSheets(track.slug + "-syllabus", [{
      title: track.title,
      subtitle: ["Syllabus", "item" in props ? props.item.duration_label : props.course.duration, modules.length + " modules"].filter(Boolean).join(" · "),
      sections,
    }])
  }
  return <button type="button" className="sheet-download" onClick={download}>
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v13m-5-5 5 5 5-5M4 15v6h16v-6"/></svg>
    Download Syllabus Brochure
  </button>
}
