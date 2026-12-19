// Test data can predate the publish gate. Apply the same checks on public reads.
// Short technical names (AI, UX, R, C++) are legitimate titles and categories.
export function usableCopy(value: string, descriptive = false) {
  const text = value.normalize("NFKC").trim()
  const key = text.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase()
  if (!/\p{L}/u.test(key) || /^(.)\1{2,}$/u.test(key)) return false
  if (/^(?:xyz|abc|asdf|qwerty|foo|bar|na|no|none|null|tba|tbd|todo|comingsoon|notset|untitled|title|category|description|deliverable|loremipsum.*|(?:test|sample|demo|dummy|placeholder|untitled)(?:course|program(?:me)?|title|category|description|project|deliverable|text|data|listing|content)?\d*)$/.test(key)) return false
  return descriptive ? key.length >= 6 : key.length >= 2 || /^(r|c)$/i.test(key)
}

// Course Builder derives public deliverables from assignment or final lesson titles.
export function builderCopyReady(course: {
  title: string
  category: string
  desc: string
  curriculum: { nodes: { title: string }[] }[]
}) {
  return usableCopy(course.title) && usableCopy(course.category) && usableCopy(course.desc, true)
    && course.curriculum.every(m => m.nodes.every(n => usableCopy(n.title)))
}
