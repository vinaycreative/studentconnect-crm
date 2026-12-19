type Choice = { value: string; label: string; description?: string }

export function ChoiceCards({
  legend,
  value,
  options,
  onChange,
  required = false,
  error,
  columns = 2,
  layout = "grid",
}: {
  legend: string
  value: string
  options: Choice[]
  onChange: (value: string) => void
  required?: boolean
  error?: string
  columns?: 2 | 3
  layout?: "grid" | "inline"
}) {
  return <fieldset aria-describedby={error ? `${legend}-error` : undefined} className="min-w-0 space-y-2">
    <legend className="text-sm font-medium">{legend} {required ? <span aria-hidden="true" className="text-destructive">*</span> : null}</legend>
    <div className={layout === "inline" ? "flex flex-wrap gap-2" : `grid gap-2 ${columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      {options.map((option) => <label key={option.value} className={`flex min-h-10 cursor-pointer items-start gap-2.5 rounded-md border p-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-ring ${layout === "inline" ? "max-w-full" : ""} ${value === option.value ? "border-primary bg-primary/5" : "hover:bg-muted/40"}`}>
        <input className="mt-0.5 size-4 shrink-0 accent-primary" type="radio" name={legend} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)}/>
        <span className="min-w-0"><span className="block font-medium">{option.label}</span>{option.description ? <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{option.description}</span> : null}</span>
      </label>)}
    </div>
    {error ? <p id={`${legend}-error`} role="alert" className="text-xs font-normal text-destructive">{error}</p> : null}
  </fieldset>
}

export function RequiredMark() {
  return <span aria-label="required" className="ml-1 text-destructive">*</span>
}

export function OptionalMark() {
  return <span className="ml-1 text-xs font-normal text-muted-foreground">(optional)</span>
}
