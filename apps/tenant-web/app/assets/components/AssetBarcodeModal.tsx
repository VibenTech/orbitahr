"use client"

import { useEffect, useState } from "react"
import QRCode from "qrcode"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Download, Printer } from "lucide-react"

interface Props {
  open: boolean
  onClose: () => void
  asset: any
}

export function AssetBarcodeModal({ open, onClose, asset }: Props) {
  const [qrSvg, setQrSvg] = useState("")

  const assetTag: string = asset?.assetTag ?? ""
  const scanUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/scan?tag=${encodeURIComponent(assetTag)}`
      : `/scan?tag=${encodeURIComponent(assetTag)}`

  useEffect(() => {
    if (!assetTag) { setQrSvg(""); return }
    QRCode.toString(scanUrl, {
      type: "svg",
      width: 180,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then(setQrSvg)
      .catch(() => setQrSvg(""))
  }, [assetTag, scanUrl])

  const assigneeName = asset?.assignedTo
    ? `${asset.assignedTo.firstName} ${asset.assignedTo.lastName}`
    : null
  const department = asset?.assignedTo?.department?.name ?? null

  // Escape all user-supplied strings before embedding them in the print HTML to
  // prevent stored XSS — an asset name/tag/condition/assignee containing script
  // tags would otherwise execute in the popup window opened by handlePrint.
  const escapeHtml = (str: string): string =>
    str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;")

  const safeAssetName = escapeHtml(asset?.name ?? "")
  const safeAssetTag = escapeHtml(assetTag)
  const safeCondition = asset?.condition ? escapeHtml(String(asset.condition)) : null
  const safeAssigneeName = assigneeName ? escapeHtml(assigneeName) : null
  const safeDepartment = department ? escapeHtml(String(department)) : null

  const labelHtml = (forPrint = false) => `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Asset Label — ${safeAssetTag}</title>
  <style>
    @page { size: 80mm 80mm; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Courier New', monospace; background: white; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
    .label {
      width: 76mm; padding: 4mm;
      display: flex; flex-direction: column; align-items: center; gap: 2mm;
      border: ${forPrint ? 'none' : '1px solid #ccc'};
    }
    .company { font-size: 8pt; font-weight: bold; letter-spacing: 0.12em; color: #333; }
    .asset-name { font-size: 9pt; font-weight: bold; text-align: center; max-width: 68mm; }
    .qr { display: block; }
    .tag { font-size: 7pt; letter-spacing: 0.15em; color: #555; margin-top: 1mm; }
    .meta { font-size: 7pt; color: #444; text-align: center; }
    .divider { width: 60mm; border-top: 0.5px solid #ccc; margin: 1mm 0; }
  </style>
</head>
<body>
  <div class="label">
    <div class="company">WORKSYNCPRO</div>
    <div class="asset-name">${safeAssetName}</div>
    <div class="qr">${qrSvg}</div>
    <div class="tag">${safeAssetTag}</div>
    ${safeCondition ? `<div class="meta">Condition: ${safeCondition}</div>` : ''}
    ${safeAssigneeName ? `<div class="divider"></div><div class="meta">Assigned to: <strong>${safeAssigneeName}</strong></div>${safeDepartment ? `<div class="meta">${safeDepartment}</div>` : ''}` : ''}
  </div>
  ${forPrint ? '<script>window.onload=function(){window.print();window.close();}<\/script>' : ''}
</body>
</html>`

  const handlePrint = () => {
    const w = window.open("", "_blank", "width=400,height=400")
    if (!w) return
    w.document.write(labelHtml(true))
    w.document.close()
  }

  const handleDownloadSVG = () => {
    if (!qrSvg) return
    const blob = new Blob([qrSvg], { type: "image/svg+xml" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${assetTag}-qr.svg`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle>Asset QR Label</SheetTitle>
          <SheetDescription>
            Scan with any mobile camera to view asset details. Print to attach to the physical asset.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex flex-1 flex-col items-center gap-4 overflow-y-auto px-6 py-5">
          {/* Label preview */}
          <div className="border rounded-lg p-5 bg-white flex flex-col items-center gap-2 w-full shadow-sm">
            <p className="text-[10px] font-bold tracking-widest text-gray-500 uppercase">WorkSyncPro</p>
            <p className="text-sm font-semibold text-center leading-tight">{asset?.name}</p>

            {qrSvg ? (
              <div
                dangerouslySetInnerHTML={{ __html: qrSvg }}
                className="overflow-hidden rounded"
              />
            ) : (
              <div className="w-[180px] h-[180px] flex items-center justify-center text-muted-foreground text-xs border rounded">
                Generating QR…
              </div>
            )}

            <p className="text-[10px] font-mono tracking-wider text-gray-500">{assetTag}</p>

            {asset?.condition && (
              <p className="text-[10px] text-gray-500">
                Condition: <span className="font-medium">{asset.condition}</span>
              </p>
            )}

            <div className="w-full border-t" />
            <p className="text-[10px] text-gray-500 text-center">
              {assigneeName ? (
                <>
                  Assigned to: <span className="font-medium">{assigneeName}</span>
                  {department && <><br />{department}</>}
                </>
              ) : (
                <span className="text-gray-400">Not assigned</span>
              )}
            </p>
          </div>

          <p className="text-[10px] text-muted-foreground text-center break-all px-2">
            {scanUrl}
          </p>

          </div>
          <div className="flex shrink-0 justify-center gap-2 border-t bg-background px-6 py-4">
            <Button variant="outline" size="sm" onClick={handleDownloadSVG} disabled={!qrSvg}>
              <Download className="h-4 w-4 mr-1.5" />
              Download QR
            </Button>
            <Button size="sm" onClick={handlePrint} disabled={!qrSvg}>
              <Printer className="h-4 w-4 mr-1.5" />
              Print Label
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
