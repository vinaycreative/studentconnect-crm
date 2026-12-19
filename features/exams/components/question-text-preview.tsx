"use client"

import { cn } from "@/lib/utils"

const SYMBOL_MAP: Array<[RegExp, string]> = [
  [/\\alpha/g, "α"],
  [/\\beta/g, "β"],
  [/\\gamma/g, "γ"],
  [/\\delta/g, "δ"],
  [/\\Delta/g, "Δ"],
  [/\\theta/g, "θ"],
  [/\\lambda/g, "λ"],
  [/\\mu/g, "μ"],
  [/\\pi/g, "π"],
  [/\\sigma/g, "σ"],
  [/\\omega/g, "ω"],
  [/\\Omega/g, "Ω"],
  [/\\times/g, "×"],
  [/\\div/g, "÷"],
  [/\\pm/g, "±"],
  [/\\leq/g, "≤"],
  [/\\geq/g, "≥"],
  [/\\neq/g, "≠"],
  [/\\approx/g, "≈"],
  [/\\infty/g, "∞"],
  [/\\rightarrow|\\to/g, "→"],
  [/\\sqrt\{([^}]+)\}/g, "√($1)"],
  [/\\frac\{([^}]+)\}\{([^}]+)\}/g, "($1)/($2)"],
]

function formatFormulaText(input: string): string {
  let out = input
  for (const [pattern, replacement] of SYMBOL_MAP) {
    out = out.replace(pattern, replacement)
  }
  return out
}

/**
 * Safe text & lightweight formula renderer (no dangerouslySetInnerHTML, zero extra deps).
 * Renders inline `$...$` expressions with monospace formula styling and readable symbols.
 */
export function QuestionTextPreview({
  text,
  className,
}: {
  text: string
  className?: string
}) {
  const segments = text.split(/(\$[^$]+\$)/g)

  return (
    <span className={cn("whitespace-pre-wrap break-words", className)}>
      {segments.map((segment, index) => {
        if (segment.startsWith("$") && segment.endsWith("$") && segment.length > 2) {
          const inner = segment.slice(1, -1)
          return (
            <code
              key={index}
              className="mx-0.5 rounded bg-muted px-1 py-0.5 font-mono text-[0.92em] text-foreground"
            >
              {formatFormulaText(inner)}
            </code>
          )
        }
        return <span key={index}>{segment}</span>
      })}
    </span>
  )
}
