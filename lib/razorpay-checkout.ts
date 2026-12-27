export type RazorpaySuccessResponse = {
  razorpay_payment_id: string
  razorpay_order_id?: string
  razorpay_signature: string
}

export type RazorpayFailureResponse = {
  error?: {
    code?: string
    description?: string
    reason?: string
    step?: string
    source?: string
  }
}

export type RazorpayCheckoutOptions = {
  key: string
  order_id: string
  amount: number
  currency: string
  name: string
  description: string
  prefill?: {
    name?: string
    email?: string
  }
  theme?: {
    color?: string
  }
  modal?: {
    ondismiss?: () => void
  }
  handler: (response: RazorpaySuccessResponse) => void
}

type RazorpayInstance = {
  open: () => void
  on: (
    event: "payment.failed",
    callback: (response: RazorpayFailureResponse) => void
  ) => void
  close?: () => void
}

type RazorpayConstructor = new (
  options: RazorpayCheckoutOptions
) => RazorpayInstance

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor
  }
}

const RAZORPAY_SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js"

let scriptLoadPromise: Promise<void> | null = null
let activeInstance: RazorpayInstance | null = null

/**
 * Loads the official Razorpay Checkout script once on demand.
 * Resets cached promise on error so subsequent attempts can retry.
 */
export function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error("Razorpay Checkout can only be loaded in a browser.")
    )
  }
  if (typeof window.Razorpay === "function") {
    return Promise.resolve()
  }
  if (scriptLoadPromise) {
    return scriptLoadPromise
  }

  scriptLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_SRC}"]`
    )
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true })
      existing.addEventListener(
        "error",
        () => {
          scriptLoadPromise = null
          reject(new Error("Unable to load Razorpay Checkout."))
        },
        { once: true }
      )
      return
    }

    const script = document.createElement("script")
    script.src = RAZORPAY_SCRIPT_SRC
    script.async = true
    script.crossOrigin = "anonymous"
    script.onload = () => {
      if (typeof window.Razorpay === "function") {
        resolve()
      } else {
        scriptLoadPromise = null
        reject(new Error("Razorpay Checkout script initialized unexpectedly."))
      }
    }
    script.onerror = () => {
      script.remove()
      scriptLoadPromise = null
      reject(
        new Error(
          "Unable to load Razorpay Checkout. Check your network connection and try again."
        )
      )
    }
    document.head.appendChild(script)
  })

  return scriptLoadPromise
}

export async function openRazorpayCheckout(
  options: RazorpayCheckoutOptions,
  callbacks?: {
    onPaymentFailed?: (response: RazorpayFailureResponse) => void
  }
): Promise<void> {
  await loadRazorpayCheckoutScript()

  if (typeof window === "undefined" || typeof window.Razorpay !== "function") {
    throw new Error("Razorpay Checkout is unavailable in this browser.")
  }

  // Prevent duplicate active Checkout instances.
  if (activeInstance) {
    try {
      activeInstance.close?.()
    } catch {
      // Ignore close errors on stale instances.
    }
    activeInstance = null
  }

  const wrappedOptions: RazorpayCheckoutOptions = {
    ...options,
    handler: (response) => {
      activeInstance = null
      options.handler(response)
    },
    modal: {
      ...options.modal,
      ondismiss: () => {
        activeInstance = null
        options.modal?.ondismiss?.()
      },
    },
  }

  const instance = new window.Razorpay(wrappedOptions)
  instance.on("payment.failed", (failure) => {
    activeInstance = null
    callbacks?.onPaymentFailed?.(failure)
  })

  activeInstance = instance
  instance.open()
}

export function resetRazorpayCheckoutStateForTests(): void {
  activeInstance = null
  scriptLoadPromise = null
}
