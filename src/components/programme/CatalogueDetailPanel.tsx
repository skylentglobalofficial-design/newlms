import { lazy, Suspense, useEffect, useRef, type MouseEvent } from "react"
import { Link } from "react-router-dom"
import { ProgrammeSkeleton } from "./ProgrammeStates"
import "./CatalogueDetailPanel.css"

const CourseDetail = lazy(() => import("../../pages/CourseDetailPage").then(({ CourseDetailContent }) => ({ default: CourseDetailContent })))
const ProgramDetail = lazy(() => import("../../pages/ProgramPage").then(({ ProgramDetailContent }) => ({ default: ProgramDetailContent })))

export type CatalogueSelection = {
  kind: "course" | "program"
  slug: string
}

export function catalogueDetailPath({ kind, slug }: CatalogueSelection) {
  return `/${kind === "course" ? "course" : "courses"}/${encodeURIComponent(slug)}`
}

export function readCatalogueSelection(value: string | null): CatalogueSelection | null {
  const match = /^(course|program)\/([a-z0-9][a-z0-9_-]*)$/.exec(value ?? "")
  if (!match) return null
  return { kind: match[1] === "course" ? "course" : "program", slug: match[2] }
}

export function isPlainCatalogueClick(event: MouseEvent) {
  return event.button === 0 && !event.defaultPrevented
    && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey
}

export default function CatalogueDetailPanel({ selection, onClose }: {
  selection: CatalogueSelection
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const opener = document.activeElement
    const root = document.documentElement
    const previousOverflow = root.style.overflow
    dialog.showModal()
    root.style.overflow = "hidden"

    return () => {
      dialog.close()
      root.style.overflow = previousOverflow
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true })
    }
  }, [])

  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    if (!isPlainCatalogueClick(event)) return
    if (event.target === event.currentTarget) {
      onClose()
      return
    }
    const link = event.target instanceof Element ? event.target.closest("a") : null
    const href = link?.getAttribute("href")
    if (!href) return

    if (["/courses", "/programmes", "/programs"].includes(href)) {
      event.preventDefault()
      onClose()
    } else if (href.startsWith("#")) {
      const section = document.getElementById(href.slice(1))
      if (section && event.currentTarget.contains(section)) {
        event.preventDefault()
        section.scrollIntoView({ block: "start" })
      }
    }
  }

  const Detail = selection.kind === "course" ? CourseDetail : ProgramDetail

  return (
    <dialog
      ref={dialogRef}
      className="catalogue-detail-panel"
      aria-labelledby="catalogue-detail-heading"
      onClickCapture={handleClick}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div className="catalogue-detail-panel__header">
        <button type="button" className="catalogue-detail-panel__close" aria-label="Close details" onClick={onClose}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
        <span id="catalogue-detail-heading">Course details</span>
        <Link to={catalogueDetailPath(selection)} className="catalogue-detail-panel__link">Open full page</Link>
      </div>
      <div className="catalogue-detail-panel__content">
        <Suspense fallback={<ProgrammeSkeleton />}>
          <Detail slug={selection.slug} preview />
        </Suspense>
      </div>
    </dialog>
  )
}
