import type { Degree } from "../../lib/degrees"
import DegreeContentView from "./DegreeContentView"

export default function CampusDegreeView({ degree }: { degree: Degree }) {
  return <DegreeContentView degree={degree} />
}
