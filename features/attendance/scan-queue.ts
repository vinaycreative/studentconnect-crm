/** Processes HID scans in arrival order and continues after individual failures. */
export async function drainScanQueue<T>(
  queue: T[],
  onQueueChange: (remaining: T[]) => void,
  processScan: (scan: T) => Promise<void>,
): Promise<void> {
  while (queue.length > 0) {
    const scan = queue.shift()
    if (scan === undefined) continue
    onQueueChange([...queue])
    try {
      await processScan(scan)
    } catch {
      // A failed scan is not replayed; the processor owns user feedback.
    }
  }
}
