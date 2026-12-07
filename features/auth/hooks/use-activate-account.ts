import { useMutation } from "@tanstack/react-query"

import { activateAccount } from "../api"

export function useActivateAccount() {
  return useMutation({ mutationFn: activateAccount })
}
