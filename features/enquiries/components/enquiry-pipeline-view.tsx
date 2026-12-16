"use client"

import { useState } from "react"
import { closestCorners, DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent, type DraggableAttributes, type DraggableSyntheticListeners } from "@dnd-kit/core"
import type { CSSProperties, KeyboardEvent } from "react"
import { GripVerticalIcon, Loader2Icon, UsersIcon } from "lucide-react"
import { toast } from "sonner"
import { StatusBadge } from "@/components/shared/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ENQUIRY_STATUSES } from "../schema"
import { useUpdateEnquiry } from "../hooks/use-enquiry-mutations"
import type { Enquiry, EnquiryStatus } from "../types"

const label = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())
const statusTone: Record<string, string> = { new: "border-sky-200 dark:border-sky-900", contacted: "border-amber-200 dark:border-amber-900", interested: "border-violet-200 dark:border-violet-900", follow_up: "border-orange-200 dark:border-orange-900", converted: "border-emerald-200 dark:border-emerald-900", lost: "border-red-200 dark:border-red-900" }

export function EnquiryPipelineView({ enquiries, counts, onOpen }: { enquiries: Enquiry[]; counts: Record<(typeof ENQUIRY_STATUSES)[number], number>; onOpen: (id: string) => void }) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [lostDrop, setLostDrop] = useState<Enquiry | null>(null)
  const [lostReason, setLostReason] = useState("")
  const update = useUpdateEnquiry()
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }), useSensor(KeyboardSensor))
  const activeEnquiry = enquiries.find((enquiry) => enquiry.id === activeId) ?? null

  const move = async (enquiry: Enquiry, status: EnquiryStatus, reason?: string) => {
    if (status === "converted" || status === enquiry.status) return
    try { await update.mutateAsync({ enquiryId: enquiry.id, input: { status, ...(status === "lost" ? { lost_reason: reason?.trim() } : {}) } }); toast.success(`${enquiry.student_name} moved to ${label(status)}`) } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to move this enquiry.") }
  }
  const onDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id))
  const onDragEnd = (event: DragEndEvent) => {
    setActiveId(null)
    const enquiry = enquiries.find((item) => item.id === event.active.id)
    const target = typeof event.over?.id === "string" ? event.over.id as EnquiryStatus : null
    if (!enquiry || !target || !ENQUIRY_STATUSES.includes(target) || target === "converted" || target === enquiry.status) return
    if (target === "lost") { setLostReason(""); setLostDrop(enquiry); return }
    void move(enquiry, target)
  }
  const confirmLost = async () => { if (!lostDrop || !lostReason.trim()) return; const enquiry = lostDrop; setLostDrop(null); await move(enquiry, "lost", lostReason) }

  return <><div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2 text-xs text-muted-foreground"><span>Drag a card to move it between stages. Changes are saved immediately.</span><span>Converted is completed by admission.</span></div><DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}><div className="grid gap-3 overflow-x-auto pb-3 md:grid-cols-3 xl:grid-cols-6">{ENQUIRY_STATUSES.map((status) => <PipelineColumn key={status} status={status} enquiries={enquiries.filter((enquiry) => enquiry.status === status)} count={counts[status]} onOpen={onOpen} />)}</div><DragOverlay dropAnimation={null}>{activeEnquiry ? <PipelineCard enquiry={activeEnquiry} overlay /> : null}</DragOverlay></DndContext><Dialog open={Boolean(lostDrop)} onOpenChange={(open) => { if (!open) setLostDrop(null) }}><DialogContent><DialogHeader><DialogTitle>Mark enquiry as lost</DialogTitle><DialogDescription>Provide a reason so the team can understand why this enquiry was lost.</DialogDescription></DialogHeader><Input value={lostReason} onChange={(event) => setLostReason(event.target.value)} placeholder="Loss reason" maxLength={2000} autoFocus /><DialogFooter><Button variant="outline" onClick={() => setLostDrop(null)}>Cancel</Button><Button onClick={() => void confirmLost()} disabled={!lostReason.trim() || update.isPending}>{update.isPending ? <Loader2Icon className="animate-spin" /> : null}Move to Lost</Button></DialogFooter></DialogContent></Dialog></>
}

function PipelineColumn({ status, enquiries, count, onOpen }: { status: EnquiryStatus; enquiries: Enquiry[]; count: number; onOpen: (id: string) => void }) {
  const disabled = status === "converted"
  const { isOver, setNodeRef } = useDroppable({ id: status, disabled })
  return <section ref={setNodeRef} className={`min-h-80 min-w-64 rounded-xl border-2 bg-muted/20 p-3 transition-colors ${statusTone[status]} ${isOver && !disabled ? "border-primary bg-primary/5" : ""}`} aria-label={`${label(status)} enquiry stage`}><div className="mb-3 flex items-start justify-between gap-2"><div><h3 className="text-sm font-semibold">{label(status)}</h3><p className="mt-0.5 text-xs text-muted-foreground">{enquiries.length} visible on this page</p></div><Badge variant="outline" title="Filtered total from backend">{count}</Badge></div><div className="space-y-2">{enquiries.length ? enquiries.map((enquiry) => <DraggablePipelineCard key={enquiry.id} enquiry={enquiry} onOpen={onOpen} />) : <div className="flex min-h-32 items-center justify-center rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">Drop enquiries here</div>}</div>{disabled ? <p className="mt-3 text-[11px] text-muted-foreground">Admission completion sets this stage.</p> : null}</section>
}

function DraggablePipelineCard({ enquiry, onOpen }: { enquiry: Enquiry; onOpen: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: enquiry.id })
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined
  return <PipelineCard enquiry={enquiry} onOpen={onOpen} dragRef={setNodeRef} dragListeners={listeners} dragAttributes={attributes} style={style} className={isDragging ? "opacity-30" : undefined} />
}

function PipelineCard({ enquiry, onOpen, overlay = false, dragRef, dragListeners, dragAttributes, style, className }: { enquiry: Enquiry; onOpen?: (id: string) => void; overlay?: boolean; dragRef?: (node: HTMLElement | null) => void; dragListeners?: DraggableSyntheticListeners; dragAttributes?: DraggableAttributes; style?: CSSProperties; className?: string }) {
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    dragListeners?.onKeyDown?.(event)
    if (!event.defaultPrevented && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault()
      onOpen?.(enquiry.id)
    }
  }
  return <div ref={dragRef} style={style} {...dragAttributes} {...dragListeners} role="button" tabIndex={0} onClick={() => onOpen?.(enquiry.id)} onKeyDown={handleKeyDown} className={`${className ?? ""} rounded-lg border bg-background p-3 text-left shadow-sm transition ${overlay ? "w-64 rotate-2 shadow-lg" : "cursor-grab hover:border-primary hover:bg-muted/40 active:cursor-grabbing"}`}><div className="flex items-start gap-2"><GripVerticalIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-medium">{enquiry.student_name}</p><p className="font-mono text-[11px] text-muted-foreground">{enquiry.enquiry_code}</p></div><StatusBadge status={label(enquiry.status)} /></div><p className="mt-2 truncate text-xs text-muted-foreground">{enquiry.phone ?? enquiry.email ?? enquiry.guardian_phone ?? "No contact"}</p><p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><UsersIcon className="size-3" />{enquiry.course_ids.length} course interest{enquiry.course_ids.length === 1 ? "" : "s"}</p></div></div></div>
}
