import { deepEqual } from "node:assert/strict"
import { describe, it } from "node:test"

import { drainScanQueue } from "./scan-queue"

describe("reception scan queue", () => {
  it("preserves arrival order and continues after an uncertain scan without retrying it", async () => {
    const queue = [
      { token: "CARD-1", branchId: "branch-a", mode: "check-in" },
      { token: "CARD-2", branchId: "branch-b", mode: "check-out" },
      { token: "CARD-1", branchId: "branch-a", mode: "check-in" },
    ]
    const attempts: string[] = []
    const pendingSizes: number[] = []

    await drainScanQueue(queue, (remaining) => pendingSizes.push(remaining.length), async (scan) => {
      attempts.push(`${scan.token}:${scan.branchId}:${scan.mode}`)
      if (scan.token === "CARD-2") throw new Error("network outcome unknown")
    })

    deepEqual(attempts, [
      "CARD-1:branch-a:check-in",
      "CARD-2:branch-b:check-out",
      "CARD-1:branch-a:check-in",
    ])
    deepEqual(pendingSizes, [2, 1, 0])
    deepEqual(queue, [])
  })
})
