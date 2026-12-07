import type { Degree, DegreeLevel } from "./degrees"

const levels: readonly DegreeLevel[] = ["UNDERGRADUATE", "POSTGRADUATE"]

export function homepageDegreeState(
  degrees: readonly Degree[],
  settled: boolean,
  unavailable: boolean,
  preferredLevel: DegreeLevel = "UNDERGRADUATE",
) {
  // The public API owns publication. A failed or empty response never creates a card.
  const available = unavailable ? [] : degrees
  const availableLevels = levels.filter(level => available.some(degree => degree.level === level))
  const selectedLevel = availableLevels.includes(preferredLevel) ? preferredLevel : availableLevels[0]
  return {
    phase: !settled ? "loading" as const : !available.length ? "hidden" as const : "ready" as const,
    levels: availableLevels,
    selectedLevel,
    items: selectedLevel ? available.filter(degree => degree.level === selectedLevel).slice(0, 3) : [],
  }
}
