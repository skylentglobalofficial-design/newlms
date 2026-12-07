import type { Degree } from "../../lib/degrees"
import DegreeContentView from "./DegreeContentView"

/** Delivery is a record field; online and campus share the same public design system. */
export default function OnlineDegreeView({ degree }: { degree: Degree }) {
  return <DegreeContentView degree={degree} />
}
