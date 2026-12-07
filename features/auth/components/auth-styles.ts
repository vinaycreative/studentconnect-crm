// Shared class names for the auth screens' pill-shaped controls.

export const pillFieldClass =
  "h-12 rounded-full border-foreground/10 bg-background/80 shadow-xs backdrop-blur-sm md:text-sm dark:bg-background/40"

/**
 * Keeps browser autofill from painting its own (square, blue) background
 * inside the pill fields: paints the field colour back with an inset shadow.
 * Apply to the <input> element itself.
 */
export const autofillFixClass =
  "autofill:shadow-[inset_0_0_0_1000px_var(--background)] autofill:[-webkit-text-fill-color:var(--foreground)] autofill:[caret-color:var(--foreground)]"

export const pillLabelClass = "px-4 font-normal text-muted-foreground"

export const pillButtonClass = "h-12 w-full rounded-full text-sm font-medium"

export const brandButtonClass = `${pillButtonClass} bg-brand text-brand-foreground shadow-[0_12px_24px_-12px_color-mix(in_oklch,var(--brand)_80%,transparent)] hover:bg-brand/90`

export const outlinePillButtonClass = `${pillButtonClass} border-foreground/15 bg-background/50 backdrop-blur-sm hover:bg-background/80`
