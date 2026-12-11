"use client"

import { useMutation } from "@tanstack/react-query"

import { performActivateAccount } from "../session"

export function useActivateAccount() {
  return useMutation({ mutationFn: performActivateAccount })
}
