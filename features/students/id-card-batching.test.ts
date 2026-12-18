import assert from "node:assert/strict"
import test from "node:test"
import { chunkStudentIdCardIds } from "./id-card-batching"

test("student card issue batches preserve ids and stay within the backend limit", () => {
  const ids = Array.from({ length: 205 }, (_, index) => `student-${index}`)
  const batches = chunkStudentIdCardIds(ids)

  assert.deepEqual(batches.map((batch) => batch.length), [100, 100, 5])
  assert.deepEqual(batches.flat(), ids)
})

test("student card issue batches handle no selection and reject unsupported limits", () => {
  assert.deepEqual(chunkStudentIdCardIds([]), [])
  assert.throws(() => chunkStudentIdCardIds(["student-1"], 101), RangeError)
})
