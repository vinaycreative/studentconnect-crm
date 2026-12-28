"use client"

import { toast } from "sonner"

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

import {
  CONTEXTUAL_RESOURCE_METADATA,
  type ContextualComposerContext,
} from "../contextual.utils"
import type { SubmitCommunicationRequestResult } from "../requests.types"
import { MessagesComposerWorkspace } from "./messages-composer-workspace"

export type ContextualCommunicationSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  context: ContextualComposerContext | null
  onSubmitted?: (result: SubmitCommunicationRequestResult) => void
}

/**
 * Reusable slide-over wrapper around the single unified `MessagesComposerWorkspace`.
 * Keeps employees on the originating business screen while preserving filters,
 * pagination, and scroll state.
 */
export function ContextualCommunicationSheet({
  open,
  onOpenChange,
  context,
  onSubmitted,
}: ContextualCommunicationSheetProps) {
  const meta = context
    ? CONTEXTUAL_RESOURCE_METADATA[context.sourceReference.resource_type]
    : null
  const resetKey = context
    ? `${context.sourceReference.resource_type}:${context.sourceReference.resource_id}:${(context.initialRecipientCategories ?? []).join(",")}`
    : "closed"

  return (
    <Sheet open={open && Boolean(context)} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col overflow-hidden sm:max-w-2xl"
      >
        <SheetHeader className="border-b pb-4">
          <SheetTitle>{meta?.title ?? "Send message"}</SheetTitle>
          <SheetDescription>
            {context?.resourceTitle
              ? `${context.resourceTitle}${meta ? ` · ${meta.description}` : ""}`
              : (meta?.description ??
                "Send a contextual message using the unified composer.")}
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {open && context ? (
            <MessagesComposerWorkspace
              key={resetKey}
              contextual={context}
              embedded
              onClose={() => onOpenChange(false)}
              onSubmitted={(result) => {
                toast.success(
                  result.external_simulation_only
                    ? "Communication request accepted (simulated external mode)."
                    : result.status === "scheduled"
                      ? "Communication request scheduled."
                      : "Communication request accepted for processing."
                )
                onSubmitted?.(result)
              }}
            />
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  )
}
