"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { Check, ImagePlus, LoaderCircle, Pencil, ShieldAlert, Trash2, UploadCloud } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuthorization, useInstitute, useInstituteEntitlements } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { useRemoveWebsiteAsset, useUpdateWebsiteAsset, useUploadWebsiteAsset } from "../hooks/use-website-mutations"
import { useWebsiteAssetPreview, useWebsiteAssets } from "../hooks/use-website-queries"
import { getWebsiteImageDimensionValidation, getWebsiteImageValidation, websiteAssetTypesForUsage } from "../media-schema"
import type { WebsiteAsset, WebsiteAssetType, WebsiteAssetUsage } from "../media-schema"

function errorText(error: unknown) {
  return error instanceof HttpError ? `${error.code ? `${error.code}: ` : ""}${error.message}` : error instanceof Error ? error.message : "Request failed."
}

function formatBytes(value: number | null) {
  if (value === null) return "Size unavailable"
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(0)} KB`
  return `${(value / (1024 * 1024)).toFixed(1)} MB`
}

export function WebsiteAssetPreview({ assetId, alt, className = "", width = 160, height = 100, previewUrl, allowAuthorizedLookup = true }: { assetId: string | null; alt?: string; className?: string; width?: number; height?: number; previewUrl?: string | null; allowAuthorizedLookup?: boolean }) {
  const query = useWebsiteAssetPreview(assetId, Boolean(assetId && !previewUrl && allowAuthorizedLookup))
  const [imageFailed, setImageFailed] = useState(false)
  if (!assetId) return <div className={`flex items-center justify-center rounded-md border border-dashed bg-muted/50 text-xs text-muted-foreground ${className}`} style={{ width, height }}>No image selected</div>
  if (previewUrl && !imageFailed) return <Image src={previewUrl} alt={alt ?? "Website image preview"} width={width} height={height} unoptimized className={`rounded-md border object-cover ${className}`} onError={() => setImageFailed(true)} />
  if (!allowAuthorizedLookup) return <div className={`flex items-center justify-center rounded-md border border-dashed bg-muted/50 px-2 text-center text-xs text-muted-foreground ${className}`} style={{ width, height }}>Authorized preview unavailable</div>
  if (query.isPending) return <div className={`flex items-center justify-center rounded-md border bg-muted/50 ${className}`} style={{ width, height }}><LoaderCircle className="size-4 animate-spin text-muted-foreground" aria-label="Loading authorized image preview" /></div>
  if (!query.data?.url || imageFailed) return <div className={`flex flex-col items-center justify-center gap-2 rounded-md border border-dashed bg-muted/50 p-2 text-center text-xs text-muted-foreground ${className}`} style={{ width, height }}><span>Authorized preview is unavailable.</span><Button type="button" size="xs" variant="outline" disabled={query.isFetching} onClick={() => { setImageFailed(false); void query.refetch() }}>Refresh preview</Button></div>
  return <Image src={query.data.url} alt={alt ?? "Website image preview"} width={width} height={height} unoptimized className={`rounded-md border object-cover ${className}`} onError={() => setImageFailed(true)} />
}

export function WebsiteImageField({ label, usage, value, onChange, disabled = false, readOnly = false, className = "", onAssetMutation }: {
  label: string
  usage: WebsiteAssetUsage
  value: string | null
  onChange: (assetId: string | null) => void
  disabled?: boolean
  readOnly?: boolean
  className?: string
  onAssetMutation?: () => void
}) {
  const { instituteId } = useInstitute()
  const authorization = useAuthorization()
  const [open, setOpen] = useState(false)
  const [revokeOpen, setRevokeOpen] = useState(false)
  const [revokeError, setRevokeError] = useState<string | null>(null)
  const revoke = useRemoveWebsiteAsset()
  const canSelect = !disabled && !readOnly
  const canRevoke = authorization.hasPermission("website.content.manage")
  async function revokeCurrentAsset() {
    if (!instituteId || !value || !canRevoke) return
    setRevokeError(null)
    try {
      await revoke.mutateAsync({ instituteId, assetId: value, mode: "revoke" })
      setRevokeOpen(false)
      toast.success("Website asset access revoked")
      onAssetMutation?.()
    } catch (error) { setRevokeError(errorText(error)) }
  }
  return <div className={`space-y-2 ${className}`}>
    <Label>{label}</Label>
    <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
      <WebsiteAssetPreview assetId={value} width={112} height={76} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{value ? "Website image selected" : "No website image selected"}</p>
        {value ? <p className="mt-1 break-all text-xs text-muted-foreground">Asset reference {value}</p> : <p className="mt-1 text-xs text-muted-foreground">Select an existing image or upload one to the private website asset library.</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" disabled={!canSelect} onClick={() => setOpen(true)}><ImagePlus />{value ? "Replace image" : "Choose image"}</Button>
          {value && <Button type="button" size="sm" variant="ghost" disabled={!canSelect} onClick={() => onChange(null)}>Remove reference</Button>}
          {value && canRevoke && <Button type="button" size="sm" variant="destructive" onClick={() => { setRevokeError(null); setRevokeOpen(true) }}><ShieldAlert />Revoke asset access</Button>}
        </div>
      </div>
    </div>
    <p className="text-xs text-muted-foreground">Removing this reference changes only the current draft form; it does not remove or revoke the asset.</p>
    <WebsiteMediaPicker open={open} onOpenChange={setOpen} usage={usage} selectedAssetId={value} canSelect={canSelect} onSelect={(asset) => { onChange(asset.id); setOpen(false) }} onAssetMutation={onAssetMutation} />
    <Dialog open={revokeOpen} onOpenChange={(next) => !revoke.isPending && setRevokeOpen(next)}><DialogContent><DialogHeader><DialogTitle>Immediately revoke this image asset?</DialogTitle><DialogDescription>This can suppress every website location using this asset, including published content. A preview URL already issued may continue working until its 60-second expiry. Revocation does not delete the stored file.</DialogDescription></DialogHeader>{revokeError && <p role="alert" className="text-sm text-destructive">{revokeError}</p>}<DialogFooter><Button type="button" variant="outline" disabled={revoke.isPending} onClick={() => setRevokeOpen(false)}>Cancel</Button><Button type="button" variant="destructive" disabled={revoke.isPending} onClick={() => void revokeCurrentAsset()}>{revoke.isPending ? "Revoking…" : "Revoke access"}</Button></DialogFooter></DialogContent></Dialog>
  </div>
}

export function WebsiteMediaPicker({ open, onOpenChange, usage, selectedAssetId, canSelect, onSelect, onAssetMutation }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  usage: WebsiteAssetUsage
  selectedAssetId: string | null
  canSelect: boolean
  onSelect: (asset: WebsiteAsset) => void
  onAssetMutation?: () => void
}) {
  const { instituteId } = useInstitute()
  const authorization = useAuthorization()
  const entitlements = useInstituteEntitlements()
  const compatibleTypes = websiteAssetTypesForUsage[usage]
  const [assetType, setAssetType] = useState<WebsiteAssetType>(usage)
  const [offset, setOffset] = useState(0)
  const [tab, setTab] = useState<"existing" | "upload">("existing")
  const [selected, setSelected] = useState<WebsiteAsset | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [localPreview, setLocalPreview] = useState<string | null>(null)
  const [altText, setAltText] = useState("")
  const [validationError, setValidationError] = useState<string | null>(null)
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [confirmAction, setConfirmAction] = useState<{ asset: WebsiteAsset; mode: "remove" | "revoke" } | null>(null)
  const [editingAlt, setEditingAlt] = useState<WebsiteAsset | null>(null)
  const [altDraft, setAltDraft] = useState("")
  const assetsQuery = useWebsiteAssets({ assetType, enabled: open && tab === "existing", offset })
  const upload = useUploadWebsiteAsset()
  const update = useUpdateWebsiteAsset()
  const remove = useRemoveWebsiteAsset()
  const canManage = authorization.hasPermission("website.content.manage") && entitlements.hasResolved && entitlements.isFeatureEnabled("website.enabled")
  const canRevoke = authorization.hasPermission("website.content.manage")
  const assets = assetsQuery.data?.assets ?? []
  const selectedAsset = selected ?? assets.find((asset) => asset.id === selectedAssetId) ?? null

  useEffect(() => () => { if (localPreview) URL.revokeObjectURL(localPreview) }, [localPreview])

  function handleOpenChange(next: boolean) {
    if (!next) {
      if (upload.isPending || update.isPending || remove.isPending) return
      setSelected(null)
      setOffset(0)
      setAssetType(usage)
      setFile(null)
      setTab("existing")
      setLocalPreview(null)
      setValidationError(null)
      setMutationError(null)
    }
    onOpenChange(next)
  }

  async function chooseFile(nextFile?: File) {
    if (fileInputRef.current) fileInputRef.current.value = ""
    setFile(null)
    setLocalPreview(null)
    setValidationError(null)
    setMutationError(null)
    if (!nextFile) return
    const error = getWebsiteImageValidation(nextFile)
    if (error) { setValidationError(error); return }
    try {
      const bitmap = await createImageBitmap(nextFile)
      const dimensionsError = getWebsiteImageDimensionValidation(assetType, bitmap.width, bitmap.height)
      bitmap.close()
      if (dimensionsError) { setValidationError(dimensionsError); return }
    } catch {
      setValidationError("The selected file is not a readable supported image.")
      return
    }
    setFile(nextFile)
    setLocalPreview(URL.createObjectURL(nextFile))
    setAltText("")
  }

  async function uploadFile() {
    if (!file || !instituteId || !canManage) return
    setMutationError(null)
    setUploadProgress(null)
    try {
      const asset = await upload.mutateAsync({ instituteId, file, assetType, altText, onUploadProgress: setUploadProgress })
      setSelected({ ...asset, draft_referenced: false, published_referenced: false, profile_referenced: false })
      setFile(null)
      setLocalPreview(null)
      setTab("existing")
      setOffset(0)
      toast.success("Website image uploaded. Select it to add it to the draft.")
      await assetsQuery.refetch()
    } catch (error) { setMutationError(errorText(error)) }
  }

  async function saveAltText() {
    if (!instituteId || !editingAlt || !canManage) return
    setMutationError(null)
    try {
      await update.mutateAsync({ instituteId, assetId: editingAlt.id, input: { alt_text: altDraft } })
      setEditingAlt(null)
      toast.success("Asset alternative text updated for all usages")
      onAssetMutation?.()
      await assetsQuery.refetch()
    } catch (error) { setMutationError(errorText(error)) }
  }

  async function performAssetAction() {
    if (!instituteId || !confirmAction) return
    setMutationError(null)
    try {
      await remove.mutateAsync({ instituteId, assetId: confirmAction.asset.id, mode: confirmAction.mode })
      toast.success(confirmAction.mode === "remove" ? "Website asset removed from future use" : "Website asset public access revoked")
      onAssetMutation?.()
      setSelected((current) => current?.id === confirmAction.asset.id ? null : current)
      setConfirmAction(null)
      await assetsQuery.refetch()
    } catch (error) { setMutationError(errorText(error)); setConfirmAction(null) }
  }

  return <>
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader><DialogTitle>Choose a website image</DialogTitle><DialogDescription>Only available assets of a compatible type can be selected. Uploads stay private and do not change the website until you save the containing draft.</DialogDescription></DialogHeader>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Website media picker view">
          <Button type="button" size="sm" variant={tab === "existing" ? "default" : "outline"} role="tab" aria-selected={tab === "existing"} onClick={() => setTab("existing")}>Existing images</Button>
          <Button type="button" size="sm" variant={tab === "upload" ? "default" : "outline"} role="tab" aria-selected={tab === "upload"} disabled={!canManage || !canSelect} onClick={() => setTab("upload")}><UploadCloud />Upload new</Button>
        </div>
        {tab === "existing" ? <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-3"><div className="min-w-52 space-y-1.5"><Label htmlFor="website-media-type">Compatible asset classification</Label><select id="website-media-type" className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={assetType} onChange={(event) => { setAssetType(event.target.value as WebsiteAssetType); setOffset(0); setSelected(null) }}>{compatibleTypes.map((type) => <option key={type} value={type}>{type.replaceAll("_", " ")}</option>)}</select></div><p className="pb-2 text-xs text-muted-foreground">Filename search is not supported by the asset API. Results are newest first.</p></div>
          {assetsQuery.isPending ? <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Loading website images…</div> : assetsQuery.isError ? <Alert variant="destructive"><AlertTitle>Website images could not be loaded</AlertTitle><AlertDescription className="space-y-2"><p>{errorText(assetsQuery.error)}</p><Button size="sm" variant="outline" onClick={() => void assetsQuery.refetch()}>Retry</Button></AlertDescription></Alert> : assets.length === 0 ? <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No available {assetType.replaceAll("_", " ")} images. Upload an image or choose another compatible classification.</div> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{assets.map((asset) => {
            const referenced = asset.draft_referenced || asset.published_referenced || asset.profile_referenced
            const isSelected = selectedAsset?.id === asset.id
            return <article key={asset.id} className={`min-w-0 rounded-lg border p-2 ${isSelected ? "border-primary ring-2 ring-primary/20" : ""}`}>
              <WebsiteAssetPreview assetId={asset.id} alt={asset.alt_text || asset.original_filename || "Website image"} width={300} height={150} className="w-full" />
              <div className="mt-2 space-y-1"><p className="truncate text-sm font-medium" title={asset.original_filename ?? undefined}>{asset.original_filename ?? "Website image"}</p><p className="text-xs text-muted-foreground">{asset.asset_type.replaceAll("_", " ")} · {formatBytes(asset.size_bytes)} · {asset.mime_type ?? "Type unavailable"}</p><p className="line-clamp-2 min-h-8 text-xs text-muted-foreground">Alt text: {asset.alt_text || "Not set"}</p><div className="flex flex-wrap gap-1">{asset.draft_referenced && <Badge variant="secondary">Draft use</Badge>}{asset.published_referenced && <Badge variant="secondary">Published use</Badge>}{asset.profile_referenced && <Badge variant="secondary">Profile use</Badge>}</div></div>
              <div className="mt-2 flex flex-wrap gap-1 border-t pt-2">
                <Button type="button" size="xs" variant={isSelected ? "default" : "outline"} disabled={!canSelect} onClick={() => setSelected(asset)}>{isSelected ? <Check /> : null}{isSelected ? "Selected" : "Select"}</Button>
                {canManage && !asset.published_referenced && <Button type="button" size="xs" variant="ghost" onClick={() => { setEditingAlt(asset); setAltDraft(asset.alt_text); setMutationError(null) }}><Pencil />Alt text</Button>}
                {canManage && !referenced && <Button type="button" size="xs" variant="ghost" onClick={() => setConfirmAction({ asset, mode: "remove" })}><Trash2 />Remove asset</Button>}
                {canRevoke && <Button type="button" size="xs" variant="destructive" onClick={() => setConfirmAction({ asset, mode: "revoke" })}><ShieldAlert />Revoke access</Button>}
              </div>
              {asset.published_referenced && <p className="mt-1 text-[11px] text-muted-foreground">Alternative text is locked while the asset is published. Upload and select a replacement for a future draft.</p>}
              {referenced && canManage && <p className="mt-1 text-[11px] text-muted-foreground">Referenced by website content. Removal is blocked; revocation affects all references.</p>}
            </article>
          })}</div>}
          {assetsQuery.data && <div className="flex items-center justify-between border-t pt-3 text-sm"><span>{assetsQuery.data.pagination.total ? `${offset + 1}–${Math.min(offset + assets.length, assetsQuery.data.pagination.total)} of ${assetsQuery.data.pagination.total}` : "0 images"}</span><div className="flex gap-2"><Button type="button" size="sm" variant="outline" disabled={offset === 0 || assetsQuery.isFetching} onClick={() => setOffset((value) => Math.max(0, value - 50))}>Previous</Button><Button type="button" size="sm" variant="outline" disabled={offset + assets.length >= assetsQuery.data.pagination.total || assetsQuery.isFetching} onClick={() => setOffset((value) => value + 50)}>Next</Button></div></div>}
        </div> : <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label htmlFor="website-media-upload-type">Asset classification</Label><select id="website-media-upload-type" className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={assetType} onChange={(event) => { setAssetType(event.target.value as WebsiteAssetType); setFile(null); setLocalPreview(null); setValidationError(null) }}>{compatibleTypes.map((type) => <option key={type} value={type}>{type.replaceAll("_", " ")}</option>)}</select></div><div className="space-y-1.5"><Label htmlFor="website-media-alt">Alternative text (max 300 characters)</Label><Input id="website-media-alt" maxLength={300} value={altText} onChange={(event) => setAltText(event.target.value)} disabled={!canManage || upload.isPending} /></div></div>
          <label htmlFor="website-media-file" className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed p-4 text-center hover:bg-muted/50 focus-within:ring-3 focus-within:ring-ring/50" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void chooseFile(event.dataTransfer.files[0]) }}><UploadCloud className="mb-2 size-5 text-muted-foreground" /><span className="text-sm font-medium">Choose an image or drop it here</span><span className="mt-1 text-xs text-muted-foreground">JPEG, PNG, or WebP · up to 10 MiB</span><input ref={fileInputRef} id="website-media-file" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" disabled={!canManage || upload.isPending} onChange={(event) => void chooseFile(event.target.files?.[0])} /></label>
          {file && localPreview && <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3"><Image src={localPreview} alt="Local file preview; not uploaded yet" width={160} height={100} unoptimized className="rounded-md border object-cover" /><div className="min-w-0"><p className="truncate text-sm font-medium">{file.name}</p><p className="text-xs text-muted-foreground">Local preview only · {formatBytes(file.size)} · {file.type}</p></div></div>}
          {validationError && <Alert variant="destructive"><AlertTitle>Image cannot be uploaded</AlertTitle><AlertDescription>{validationError}</AlertDescription></Alert>}
          {mutationError && <Alert variant="destructive"><AlertTitle>Website image request failed</AlertTitle><AlertDescription>{mutationError}</AlertDescription></Alert>}
          {upload.isPending && <div className="space-y-1" role={uploadProgress === null ? "status" : "progressbar"} aria-valuenow={uploadProgress ?? undefined} aria-valuemin={uploadProgress === null ? undefined : 0} aria-valuemax={uploadProgress === null ? undefined : 100}><p className="text-sm text-muted-foreground">{uploadProgress === null ? "Uploading image…" : `Uploading image… ${uploadProgress}%`}</p>{uploadProgress !== null && <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-[width]" style={{ width: `${uploadProgress}%` }} /></div>}</div>}
          <p className="text-xs text-muted-foreground">The server validates and re-encodes image content. Only after it confirms the upload can this asset be selected. Uploading does not save or publish your current form.</p>
          <DialogFooter><Button type="button" variant="outline" disabled={upload.isPending} onClick={() => { setFile(null); setLocalPreview(null); setValidationError(null); setMutationError(null) }}>Clear selection</Button><Button type="button" disabled={!file || Boolean(validationError) || !canManage || upload.isPending} onClick={() => void uploadFile()}>{upload.isPending ? <><LoaderCircle className="animate-spin" />Uploading…</> : <><UploadCloud />Upload image</>}</Button></DialogFooter>
        </div>}
        {mutationError && tab === "existing" && <Alert variant="destructive"><AlertDescription>{mutationError}</AlertDescription></Alert>}
        {tab === "existing" && <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="button" disabled={!selectedAsset || !canSelect} onClick={() => onSelect(selectedAsset!)}>Use selected image</Button></DialogFooter>}
      </DialogContent>
    </Dialog>
    <Dialog open={Boolean(editingAlt)} onOpenChange={(next) => !next && setEditingAlt(null)}><DialogContent><DialogHeader><DialogTitle>Edit alternative text</DialogTitle><DialogDescription>Alternative text is stored on the asset and applies to every configuration or profile that references it.</DialogDescription></DialogHeader><div className="space-y-1.5"><Label htmlFor="website-asset-alt-edit">Alternative text (max 300 characters)</Label><Input id="website-asset-alt-edit" maxLength={300} value={altDraft} onChange={(event) => setAltDraft(event.target.value)} /></div>{mutationError && <p role="alert" className="text-sm text-destructive">{mutationError}</p>}<DialogFooter><Button type="button" variant="outline" onClick={() => setEditingAlt(null)}>Cancel</Button><Button type="button" disabled={update.isPending || !canManage} onClick={() => void saveAltText()}>{update.isPending ? "Saving…" : "Save alt text"}</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={Boolean(confirmAction)} onOpenChange={(next) => !next && setConfirmAction(null)}><DialogContent><DialogHeader><DialogTitle>{confirmAction?.mode === "revoke" ? "Immediately revoke this asset?" : "Remove this website asset?"}</DialogTitle><DialogDescription>{confirmAction?.mode === "revoke" ? "This safety action blocks new previews and assignments, including across any published website references. A preview URL already issued may work until its 60-second expiry." : "This marks the unreferenced asset unavailable for future use. It does not delete the private file or storage object."}</DialogDescription></DialogHeader>{mutationError && <p role="alert" className="text-sm text-destructive">{mutationError}</p>}<DialogFooter><Button type="button" variant="outline" onClick={() => setConfirmAction(null)}>Cancel</Button><Button type="button" variant="destructive" disabled={remove.isPending || !(confirmAction?.mode === "revoke" ? canRevoke : canManage)} onClick={() => void performAssetAction()}>{remove.isPending ? "Working…" : confirmAction?.mode === "revoke" ? "Revoke access" : "Remove asset"}</Button></DialogFooter></DialogContent></Dialog>
  </>
}
