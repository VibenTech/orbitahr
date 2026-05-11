"use client"

import { useEffect, useRef } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Download, Printer } from "lucide-react"
import { generateCode128SVG } from "@/lib/barcode"

interface Props {
  open: boolean
  onClose: () => void
  asset: any
}

export function AssetBarcodeModal({ open, onClose, asset }: Props) {
  const svgRef = useRef<HTMLDivElement>(null)

  const assetTag: string = asset?.assetTag ?? ''

  let barcodeSvg = ''
  try {
    barcodeSvg = assetTag ? generateCode128SVG(assetTag, { height: 64, showText: true, fontSize: 12 }) : ''
  } catch {
    barcodeSvg = ''
  }

  const handleDownloadPDF = () => {
    const printWindow = window.open('', '_blank', 'width=600,height=400')
    if (!printWindow) return

    const labelHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Asset Label — ${assetTag}</title>
  <style>
    @page { size: 100mm 50mm; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Courier New', monospace; background: white; }
    .label {
      width: 100mm;
      height: 50mm;
      padding: 4mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      border: 1px solid #ccc;
    }
    .company { font-size: 9pt; font-weight: bold; letter-spacing: 0.1em; margin-bottom: 2mm; }
    .asset-name { font-size: 8pt; color: #444; margin-bottom: 3mm; text-align: center; max-width: 90mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .barcode { display: block; }
    .asset-tag { font-size: 8pt; margin-top: 2mm; letter-spacing: 0.15em; }
    @media print { .label { border: none; } }
  </style>
</head>
<body>
  <div class="label">
    <div class="company">WORKSYNCPRO</div>
    <div class="asset-name">${asset?.name ?? ''}</div>
    <div class="barcode">${barcodeSvg}</div>
  </div>
  <script>window.onload = function(){ window.print(); window.close(); }</script>
</body>
</html>`

    printWindow.document.write(labelHtml)
    printWindow.document.close()
  }

  const handleDownloadSVG = () => {
    if (!barcodeSvg) return
    const blob = new Blob([barcodeSvg], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${assetTag}.svg`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Asset Barcode</DialogTitle>
          <DialogDescription>
            Scan or print this label to attach to the physical asset.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-4">
          {/* Label preview */}
          <div className="border rounded-lg p-6 bg-white flex flex-col items-center gap-2 w-full max-w-xs shadow-sm">
            <p className="text-xs font-bold tracking-widest text-gray-600">WORKSYNCPRO</p>
            <p className="text-xs text-gray-500 text-center truncate w-full max-w-[220px]">{asset?.name}</p>
            {barcodeSvg ? (
              <div
                ref={svgRef}
                dangerouslySetInnerHTML={{ __html: barcodeSvg }}
                className="overflow-hidden"
              />
            ) : (
              <p className="text-sm text-destructive">Could not generate barcode</p>
            )}
            <p className="text-xs font-mono tracking-wider">{assetTag}</p>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleDownloadSVG} disabled={!barcodeSvg}>
              <Download className="h-4 w-4 mr-1.5" />
              Download SVG
            </Button>
            <Button size="sm" onClick={handleDownloadPDF} disabled={!barcodeSvg}>
              <Printer className="h-4 w-4 mr-1.5" />
              Print Label
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
