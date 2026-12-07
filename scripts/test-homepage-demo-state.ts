import assert from "node:assert/strict"
import { aiSampleRevisions, appendSampleTakeaway, skyAILearningAction } from "../src/lib/homepage-demo-state.ts"

const sample = {
  conceptTitle: "A problem before a solution",
  concept: "Describe the user's need before choosing what to build.",
  question: "Which statement describes a problem?",
  choices: [{ label: "People cannot find the next step.", correct: true }, { label: "Add a new dashboard.", correct: false }],
  planSteps: ["Describe the need.", "Gather evidence.", "Suggest a small experiment."],
  intro: "A guided example.",
}
const original = aiSampleRevisions(sample)
const refreshed = JSON.parse(JSON.stringify(sample))
assert.notEqual(refreshed, sample, "A successful JSON refresh gives React a different object")
assert.deepEqual(aiSampleRevisions(refreshed), original, "An unchanged refresh must preserve answers and checklist state")
assert.deepEqual(aiSampleRevisions({ ...sample, intro: "Updated presentation copy." }), original, "Presentation-only edits must preserve teaching state")

const questionEdit = aiSampleRevisions({ ...sample, question: "Which need should we investigate?" })
assert.notEqual(questionEdit.practice, original.practice, "Changing a question invalidates its previous answer")
assert.equal(questionEdit.plan, original.plan, "Changing a question does not erase an unchanged study plan")
const choiceEdit = aiSampleRevisions({ ...sample, choices: [...sample.choices].reverse() })
assert.notEqual(choiceEdit.practice, original.practice, "Reordered choices cannot inherit an index-based answer")
const correctnessEdit = aiSampleRevisions({ ...sample, choices: sample.choices.map(choice => ({ ...choice, correct: !choice.correct })) })
assert.notEqual(correctnessEdit.practice, original.practice, "Changing answer correctness resets the practice result")
const planEdit = aiSampleRevisions({ ...sample, planSteps: ["Interview a learner.", ...sample.planSteps] })
assert.notEqual(planEdit.plan, original.plan, "A changed plan cannot inherit index-based checkmarks")
assert.equal(planEdit.practice, original.practice, "Changing the plan preserves an unrelated practice answer")
const topicEdit = aiSampleRevisions({ ...sample, conceptTitle: "A different teaching topic" })
assert.notEqual(topicEdit.practice, original.practice)
assert.notEqual(topicEdit.plan, original.plan)

assert.deepEqual(skyAILearningAction(null), { href: "/login", label: "Sign in to learn", returnTo: undefined })
assert.equal(skyAILearningAction("student").href, "/dashboard/student")
assert.equal(skyAILearningAction("faculty").href, "/dashboard/faculty")
assert.equal(skyAILearningAction("admin").href, "/dashboard/curriculum")
assert.equal(skyAILearningAction("superadmin").href, "/dashboard/admin")
assert.equal(skyAILearningAction("student", "/learn/example/lesson-2").href, "/learn/example/lesson-2", "An actual enrolled lesson is preserved")
assert.equal(skyAILearningAction(null, "/learn/example/lesson-2").returnTo, "/learn/example/lesson-2", "Sign-in can preserve an explicit lesson destination")

assert.deepEqual(appendSampleTakeaway("My own idea", "A useful takeaway"), { note: "My own idea\n\nA useful takeaway", status: "added" })
assert.equal(appendSampleTakeaway("My own idea\n\nA useful takeaway", "A useful takeaway").status, "already-present")
const fullNote = "x".repeat(1198)
assert.deepEqual(appendSampleTakeaway(fullNote, "Too long to fit"), { note: fullNote, status: "too-long" }, "Adding a sample never truncates existing writing")
console.log("Homepage demo continuity and destination checks passed.")
