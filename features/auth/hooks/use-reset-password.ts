"use client"

import { useMutation } from "@tanstack/react-query"

import { performResetPassword } from "../session"

export function useResetPassword() {
  return useMutation({ mutationFn: performResetPassword })
}
