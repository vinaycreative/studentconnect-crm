"use client"

import { useMutation } from "@tanstack/react-query"

import { performLogin } from "../session"

export function useLogin() {
  return useMutation({ mutationFn: performLogin })
}
