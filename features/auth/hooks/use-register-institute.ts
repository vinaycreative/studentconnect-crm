import { useMutation } from "@tanstack/react-query"

import { registerInstitute } from "../api"

export function useRegisterInstitute() {
  return useMutation({ mutationFn: registerInstitute })
}
