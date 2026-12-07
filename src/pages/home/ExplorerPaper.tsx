import type { ReactNode } from "react"

const icons = {
  degree: (
    <>
      <path d="m2 9 10-5 10 5-10 5-10-5zm4 2v5c3.7 3.1 8.3 3.1 12 0v-5m4-2v7" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8.5 7V5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v2M3 12c4 3 14 3 18 0m-10 2v2h2v-2" />
    </>
  ),
  menu: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16" />
    </>
  ),
  next: (
    <>
      <path d="m8 5 7 7-7 7" />
    </>
  ),
  book: (
    <>
      <path d="M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14" />
    </>
  ),
  file: (
    <>
      <path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6" />
    </>
  ),
  pencil: (
    <>
      <path d="m3 21 4.5-1.1L20 7.4a2 2 0 0 0-3.4-3.4L4.1 16.5 3 21Zm11.8-15 3.3 3.3" />
    </>
  ),
  focus: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </>
  ),
  close: (
    <>
      <path d="m6 6 12 12M18 6 6 18" />
    </>
  ),
} as const

export function ExplorerIcon({ name }: { name: keyof typeof icons }) {
  return (
    <svg className="pe-ico" viewBox="0 0 24 24" aria-hidden="true">
      {icons[name]}
    </svg>
  )
}

export function ExplorerPaper({
  label,
  title,
  children,
  footer,
}: {
  label: string
  title: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="pe-desk">
      <div className="pe-sheets">
        <div className="pe-sheet">
          <div className="pe-sheet-top">
            <span className="pe-doc-mark">
              <ExplorerIcon name="file" />
              {label}
            </span>
            <span className="pe-dot-matrix" aria-hidden="true" />
          </div>
          <h4>{title}</h4>
          {children}
          {footer && <div className="pe-sheet-foot">{footer}</div>}
        </div>
      </div>
    </div>
  )
}
