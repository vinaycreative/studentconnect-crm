import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { PROTECTED_CRM_PREFIXES } from "@/features/auth/constants"
import { HttpError } from "@/lib/http"

import { getProfessorAssignmentErrorMessage } from "./errors"
import { getProfessorAssignmentInstituteId } from "./hooks/use-professor-assignment-mutations"
import { professorAssignmentQueryKeys } from "./keys"
import { assignmentToFormValues } from "./components/professor-assignment-management-view"

const INSTITUTE_ID = "11111111-1111-4111-8111-111111111111"
const PROFESSOR_ID = "22222222-2222-4222-8222-222222222222"
const BATCH_ID = "33333333-3333-4333-8333-333333333333"

describe("professor assignment remediation", () => {
  it("keeps general, professor-scoped, and batch-scoped caches separate", () => {
    assert.notDeepEqual(professorAssignmentQueryKeys.list(INSTITUTE_ID), professorAssignmentQueryKeys.professor(INSTITUTE_ID, PROFESSOR_ID))
    assert.notDeepEqual(professorAssignmentQueryKeys.professor(INSTITUTE_ID, PROFESSOR_ID), professorAssignmentQueryKeys.batch(INSTITUTE_ID, BATCH_ID))
  })

  it("uses the mutated assignment tenant for invalidation", () => {
    assert.equal(getProfessorAssignmentInstituteId({ institute_id: "44444444-4444-4444-8444-444444444444" }), "44444444-4444-4444-8444-444444444444")
  })

  it("maps the documented overlap error", () => {
    const error = new HttpError("overlap", { code: "ASSIGNMENT_OVERLAP", status: 409 })
    assert.equal(getProfessorAssignmentErrorMessage(error), "This assignment overlaps another assignment.")
  })

  it("resets form values from the selected assignment and to a new form", () => {
    const assignment = { professor_id: PROFESSOR_ID, batch_id: BATCH_ID, subject_id: "55555555-5555-4555-8555-555555555555", start_date: "2026-12-01", end_date: null } as never
    assert.deepEqual(assignmentToFormValues(assignment), { professor_id: PROFESSOR_ID, batch_id: BATCH_ID, subject_id: "55555555-5555-4555-8555-555555555555", start_date: "2026-12-01", end_date: "" })
    assert.deepEqual(assignmentToFormValues(null), { professor_id: "", batch_id: "", subject_id: "", start_date: "", end_date: "" })
  })

  it("protects every CRM page, including professor assignments", () => {
    assert.ok(PROTECTED_CRM_PREFIXES.includes("/professor-assignments"))
    for (const path of ["/dashboard", "/professors", "/professor-assignments", "/settings"]) assert.ok(PROTECTED_CRM_PREFIXES.includes(path as never))
  })
})
