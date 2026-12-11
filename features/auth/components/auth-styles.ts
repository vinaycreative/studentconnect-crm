// Shared class names for the auth screens' form controls.

/**
 * Field shell (Input or InputGroup): subtle `rounded-lg` corners, and
 * opacity/colour changes that ease in when the form is submitting instead
 * of snapping.
 */
export const authFieldClass =
  "h-11 rounded-lg border-foreground/12 bg-background shadow-xs transition-[color,background-color,border-color,box-shadow,opacity] duration-200 ease-out hover:border-foreground/20 disabled:opacity-60 has-disabled:opacity-60 md:text-sm dark:bg-input/20"

/** Horizontal padding for a plain Input using `authFieldClass`. */
export const authInputPaddingClass = "px-3.5"

/**
 * Keeps browser autofill from painting its own (blue) background inside the
 * fields: paints the field colour back with an inset shadow.
 * Apply to the <input> element itself.
 */
export const autofillFixClass =
  "autofill:shadow-[inset_0_0_0_1000px_var(--background)] autofill:[-webkit-text-fill-color:var(--foreground)] autofill:[caret-color:var(--foreground)]"

export const authLabelClass = "font-normal text-muted-foreground"

export const authButtonClass =
  "h-11 w-full rounded-lg text-sm font-medium transition-[color,background-color,border-color,box-shadow,opacity] duration-200 ease-out"

export const brandButtonClass = `${authButtonClass} bg-brand text-brand-foreground shadow-[0_10px_20px_-12px_color-mix(in_oklch,var(--brand)_70%,transparent)] hover:bg-brand/90 disabled:opacity-80`

export const outlineButtonClass = `${authButtonClass} border-foreground/15 bg-background hover:bg-muted/60`

/** Inline status/error alerts on the auth screens. */
export const authAlertClass = "rounded-lg px-4 py-3"
