import { cn } from "@/lib/utils"

type SparklineProps = {
  values: number[]
  className?: string
}

type Point = { x: number; y: number }

const WIDTH = 80
const HEIGHT = 32

const fmt = (n: number) => n.toFixed(1)

/**
 * Smooth curve through every point. Each segment's control points sit level
 * with its ends, so the curve eases between values and never overshoots
 * above the highest or below the lowest point.
 */
function smoothPath(points: Point[]) {
  return points.reduce((path, p, i) => {
    if (i === 0) return `M${fmt(p.x)},${fmt(p.y)}`
    const prev = points[i - 1]
    const midX = (prev.x + p.x) / 2
    return `${path} C${fmt(midX)},${fmt(prev.y)} ${fmt(midX)},${fmt(p.y)} ${fmt(p.x)},${fmt(p.y)}`
  }, "")
}

/** A tiny trend line with a soft fill. Colour comes from the text colour. */
export function Sparkline({ values, className }: SparklineProps) {
  if (values.length < 2) return null

  const min = Math.min(...values)
  const range = Math.max(...values) - min || 1
  const points = values.map((value, i) => ({
    x: (i / (values.length - 1)) * WIDTH,
    y: HEIGHT - 2 - ((value - min) / range) * (HEIGHT - 4),
  }))
  const line = smoothPath(points)
  const area = `${line} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={cn("h-8 w-20", className)}
      aria-hidden="true"
    >
      <path d={area} fill="currentColor" opacity={0.12} />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
    </svg>
  )
}
