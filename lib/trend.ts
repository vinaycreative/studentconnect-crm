/** A change over time, shown as a percentage chip and a sparkline. */
export type Trend = {
  /** Change versus the previous period, in percent. */
  percent: number
  /** Recent values, oldest first. */
  series: number[]
  /** e.g. "vs last month" */
  label: string
}
