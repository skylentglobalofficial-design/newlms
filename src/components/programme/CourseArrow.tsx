type Direction = "right" | "left" | "up-right" | "down"

const paths: Record<Direction, string> = {
  right: "M4 12h16m-6-6 6 6-6 6",
  left: "M20 12H4m6-6-6 6 6 6",
  "up-right": "M6 18 18 6M6 6h12v12",
  down: "M12 4v16m-6-6 6 6 6-6",
}

/** Decorative arrows use SVG so their appearance never depends on font glyphs. */
export default function CourseArrow({ direction = "right" }: { direction?: Direction }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: "inline-block", flexShrink: 0, verticalAlign: "-0.16em" }}
    >
      <path d={paths[direction]} />
    </svg>
  )
}
