const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
})

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount)
}

/** Formats an ISO date string (YYYY-MM-DD) like "4 Dec 2026". */
export function formatDate(isoDate: string): string {
  return dateFormatter.format(new Date(isoDate))
}
