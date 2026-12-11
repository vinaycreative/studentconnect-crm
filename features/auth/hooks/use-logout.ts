"use client"

import { useRouter } from "next/navigation"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"

import { HttpError } from "@/lib/http"

import { AUTH_ROUTES } from "../constants"
import { performLogout } from "../session"

export function useLogout() {
  const router = useRouter()

  return useMutation({
    mutationFn: performLogout,
    onSuccess: ({ revokedOnServer }) => {
      if (revokedOnServer) {
        toast.success("Signed out")
      } else {
        toast.info("Your session had already ended")
      }
      router.replace(AUTH_ROUTES.login)
    },
    onError: (error) => {
      const message =
        error instanceof HttpError && error.status === null
          ? "Couldn't reach the server to sign out. Check your connection and try again."
          : "Couldn't sign out right now. Please try again."
      toast.error(message)
    },
  })
}
