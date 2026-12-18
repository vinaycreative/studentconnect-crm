export function chunkStudentIdCardIds(studentIds: string[], batchSize = 100) {
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 100) throw new RangeError("Student ID card issue batches must contain 1–100 students.")
  return Array.from({ length: Math.ceil(studentIds.length / batchSize) }, (_, index) => studentIds.slice(index * batchSize, (index + 1) * batchSize))
}
