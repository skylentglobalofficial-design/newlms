/** Content is visible immediately. Keep Reveal's public API for existing page composition. */
import { type CSSProperties, type ElementType, type ReactNode } from "react"

type RevealProps = {
  children: ReactNode
  /** Element to render. Defaults to div. */
  as?: ElementType
  className?: string
  /** Delay in ms, for staggering siblings. */
  delay?: number
  /** "up" fades and rises; "plate" also settles a slight scale, for product plates. */
  variant?: "up" | "plate"
  /**
   * Reveal the parts in sequence instead of the block at once. `true` takes the direct
   * children, stepping into any child marked `data-reveal-group`; a string is a selector.
   */
  stagger?: boolean | string
  /** Direction the staggered parts travel: "y" rises, "x" slides in from the right. */
  axis?: "y" | "x"
  /** Gap between staggered parts, in ms. */
  step?: number
  id?: string
  style?: CSSProperties
  "aria-labelledby"?: string
  "aria-label"?: string
}


export function Reveal({ children, as, className, delay: _delay, variant: _variant, stagger: _stagger, axis: _axis, step: _step, style, ...rest }: RevealProps) {
  const Tag = (as ?? "div") as ElementType
  return <Tag className={["sky-reveal", className].filter(Boolean).join(" ")} style={style} {...rest}>{children}</Tag>
}
