import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { parseReminderDays } from "./components/institute-settings-view"
import { settingsInputSchema } from "./schema"

describe("institute reminder settings", () => {
  it("sends an empty array for an empty input and preserves explicit zero", () => {
    assert.deepEqual(parseReminderDays(""), [])
    assert.deepEqual(parseReminderDays("  "), [])
    assert.deepEqual(parseReminderDays("7, 0, 3"), [7, 0, 3])
  })

  it("retains documented array validation and numeric boundaries", () => {
    assert.equal(settingsInputSchema.safeParse({ reminders: { fee_due_reminder_days_before: [] } }).success, true)
    assert.equal(settingsInputSchema.safeParse({ reminders: { fee_due_reminder_days_before: [0, 90] } }).success, true)
    assert.equal(settingsInputSchema.safeParse({ reminders: { fee_due_reminder_days_before: [-1] } }).success, false)
    assert.equal(settingsInputSchema.safeParse({ reminders: { fee_due_reminder_days_before: [91] } }).success, false)
    assert.equal(settingsInputSchema.safeParse({ reminders: { fee_due_reminder_days_before: [7, 7] } }).success, false)
  })
})
