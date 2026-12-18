"use client"

import { useEffect, useRef } from "react"
import Image from "next/image"
import JsBarcode from "jsbarcode"
import { QRCodeSVG } from "qrcode.react"
import type { StudentIdCardReady } from "../id-cards"

export type IdCardCodeFormat = "code128" | "qr" | "both"

export function StudentIdCard({ item, format = "code128", className = "" }: { item: StudentIdCardReady; format?: IdCardCodeFormat; className?: string }) {
  const barcodeRef = useRef<SVGSVGElement>(null)
  const token = item.card.card_token
  const showBarcode = format === "code128" || format === "both"
  const showQr = format === "qr" || format === "both"

  useEffect(() => {
    if (!barcodeRef.current || !token || !showBarcode) return
    try {
      JsBarcode(barcodeRef.current, token, { format: "CODE128", displayValue: false, margin: 0, height: 32, width: 1.4 })
      barcodeRef.current.removeAttribute("data-error")
    } catch {
      barcodeRef.current.replaceChildren()
      barcodeRef.current.setAttribute("data-error", "true")
    }
  }, [showBarcode, token])

  if (!token || item.card.status !== "active") return null

  return <article className={`student-id-card ${className}`}>
    <div className="student-id-card-photo">
      {item.student.photo_url ? <Image unoptimized width={120} height={160} src={item.student.photo_url} alt={`${item.student.name} photo`} onError={(event) => { event.currentTarget.style.display = "none"; event.currentTarget.nextElementSibling?.classList.remove("hidden") }} /> : null}
      <div className={`student-id-card-photo-fallback ${item.student.photo_url ? "hidden" : ""}`}>{item.student.name.slice(0, 1).toUpperCase()}</div>
    </div>
    <div className="student-id-card-content">
      <div className="student-id-card-brand">
        {item.institute.logo_url ? <Image unoptimized width={80} height={64} src={item.institute.logo_url} alt={`${item.institute.name} logo`} onError={(event) => { event.currentTarget.style.display = "none" }} /> : null}
        <span>{item.institute.name}</span>
      </div>
      <div className="student-id-card-name">{item.student.name}</div>
      <div className="student-id-card-code">{item.student.student_code}</div>
      <div className="student-id-card-symbols">
        {showBarcode ? <div className="student-id-card-barcode-wrap"><svg className="student-id-card-barcode" ref={barcodeRef} aria-label="Code 128 barcode for scanner identifier" /><span className="student-id-card-barcode-error" aria-live="polite">Barcode format unavailable for this identifier. Choose QR or both.</span></div> : null}
        {showQr ? <QRCodeSVG value={token} size={38} level="M" aria-label="QR code for scanner identifier" /> : null}
      </div>
      <div className="student-id-card-token">{token}</div>
    </div>
  </article>
}
