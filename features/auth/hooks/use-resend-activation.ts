"use client"

import { useCallback, useEffect, useState } from "react"
import { useMutation } from "@tanstack/react-query"

import { resendActivationLink } from "../api"
import { RESEND_ACTIVATION_COOLDOWN_SECONDS } from "../constants"

export function useResendActivation() {
  return useMutation({ mutationFn: resendActivationLink })
}

/** Tracks an active resend cooldown in whole seconds. */
export function useResendCooldown(
  defaultDurationSeconds: number = RESEND_ACTIVATION_COOLDOWN_SECONDS,
  initialSeconds: number = 0
) {
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(() =>
    initialSeconds > 0 ? Date.now() + initialSeconds * 1000 : null
  )
  const [secondsRemaining, setSecondsRemaining] = useState(
    Math.max(0, initialSeconds)
  )

  const startCooldown = useCallback(
    (seconds: number = defaultDurationSeconds) => {
      if (seconds <= 0) {
        setCooldownUntil(null)
        setSecondsRemaining(0)
        return
      }
      setCooldownUntil(Date.now() + seconds * 1000)
      setSecondsRemaining(seconds)
    },
    [defaultDurationSeconds]
  )

  const resetCooldown = useCallback(() => {
    setCooldownUntil(null)
    setSecondsRemaining(0)
  }, [])

  useEffect(() => {
    if (cooldownUntil === null) {
      return
    }

    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((cooldownUntil - Date.now()) / 1000)
      )
      setSecondsRemaining(remaining)
      if (remaining === 0) {
        setCooldownUntil(null)
      }
    }

    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [cooldownUntil])

  return {
    secondsRemaining,
    isCoolingDown: secondsRemaining > 0,
    startCooldown,
    resetCooldown,
  }
}
