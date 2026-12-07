import { useMutation } from "@tanstack/react-query"

import { resendActivationLink } from "../api"

export function useResendActivation() {
  return useMutation({ mutationFn: resendActivationLink })
}
