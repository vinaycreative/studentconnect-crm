import { HttpError } from "@/lib/http"

export function getInstituteDiscoveryErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't load your institutes. Please try again."
  }

  if (error.status === null) {
    return "Unable to reach the server to load your institutes. Check your connection and try again."
  }

  if (error.status === 429) {
    return "Too many requests while loading institutes. Please wait a moment and try again."
  }

  return error.message || "Couldn't load your institutes. Please try again."
}

export function getInstituteSwitchErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't switch institutes. Please try again."
  }

  if (error.status === null) {
    return "Unable to reach the server to switch institutes. Your current workspace was kept unchanged."
  }

  if (error.code === "INSTITUTE_ACCESS_DENIED" || error.status === 403) {
    return "You do not have active membership access to that institute."
  }

  if (error.status === 429) {
    return "Too many switch attempts. Please wait a moment and try again."
  }

  return error.message || "Couldn't switch institutes. Please try again."
}
