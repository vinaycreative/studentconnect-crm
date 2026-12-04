import { PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

/**
 * The primary "Add …" button in page headers.
 * Not wired up yet: the create forms are the next step.
 */
export function AddButton({ label }: { label: string }) {
  return (
    <Button>
      <PlusIcon data-icon="inline-start" />
      {label}
    </Button>
  )
}
