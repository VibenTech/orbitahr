"use client"

import { useEffect, useState } from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

function DocumentsContent() {
  const user = useUser()
  const [docs, setDocs] = useState<any[]>([])
  const [category, setCategory] = useState("OTHER")
  const [title, setTitle] = useState("")
  const [fileUrl, setFileUrl] = useState("")
  const [msg, setMsg] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  const load = () => {
    void apiClient.listDocuments().then((r) => {
      if (r.success && r.data) {
        const list = Array.isArray(r.data) ? r.data : []
        setDocs(list)
      }
    })
  }

  useEffect(() => {
    load()
  }, [])

  const saveVaultRow = (url: string, objectKey?: string, mimeType?: string, sizeBytes?: number) => {
    if (!user?.id || !title.trim() || !url.trim()) return
    setMsg(null)
    void apiClient
      .createDocument({
        userId: user.id,
        category: category || "OTHER",
        title: title.trim(),
        fileUrl: url.trim(),
        objectKey,
        mimeType,
        sizeBytes,
      })
      .then((r) => {
        if (r.success) {
          setTitle("")
          setFileUrl("")
          load()
        } else setMsg(r.message || "Failed")
      })
  }

  return (
    <div className="container max-w-3xl py-8 space-y-6">
      <h1 className="text-2xl font-semibold">Document vault</h1>
      <p className="text-sm text-muted-foreground">
        Store offer letters, NDAs, ID copies, and contracts. Files are uploaded securely, then indexed here for quick
        access.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>Add document</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Category</Label>
            <Input
              placeholder="e.g. CONTRACT, OFFER, ID, NDA, CERTIFICATE"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Title</Label>
            <Input placeholder="e.g. 2024 offer letter" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Upload file</Label>
            <Input
              type="file"
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file || !user?.id || !title.trim()) {
                  setMsg(!title.trim() ? "Enter a title before uploading" : null)
                  return
                }
                setUploading(true)
                setMsg(null)
                void apiClient
                  .uploadFile(file, { category: "documents" })
                  .then((r) => {
                    const payload = r.data as { url?: string; objectKey?: string } | undefined
                    if (r.success && payload?.url) {
                      saveVaultRow(payload.url, payload.objectKey, file.type, file.size)
                    } else setMsg(r.message || "Upload failed")
                  })
                  .catch((err: Error) => setMsg(err.message || "Upload failed"))
                  .finally(() => {
                    setUploading(false)
                    e.target.value = ""
                  })
              }}
            />
            <p className="text-xs text-muted-foreground">PDF, Word, or images up to 10 MB (tenant storage limits apply).</p>
          </div>

          <div className="border-t border-border pt-4 space-y-2">
            <Label>Or paste file URL</Label>
            <Input placeholder="https://…" value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} />
            <Button
              type="button"
              variant="secondary"
              disabled={!user?.id || !title.trim() || !fileUrl.trim()}
              onClick={() => saveVaultRow(fileUrl.trim())}
            >
              Save URL only
            </Button>
          </div>

          {msg && <p className="text-destructive text-sm">{msg}</p>}
          {uploading && <p className="text-sm text-muted-foreground">Uploading…</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Vault</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="text-sm space-y-2">
            {docs.map((d) => (
              <li key={d.id} className="flex flex-wrap justify-between gap-2 border-b border-border/60 pb-2">
                <div>
                  <span className="font-medium">{d.title}</span>
                  <span className="text-muted-foreground"> · {d.category}</span>
                  {d.sizeBytes ? (
                    <span className="text-muted-foreground text-xs"> · {(d.sizeBytes / 1024).toFixed(1)} KB</span>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <a className="text-primary underline text-xs" href={d.fileUrl} target="_blank" rel="noreferrer">
                    Open
                  </a>
                  <button
                    type="button"
                    className="text-destructive text-xs"
                    onClick={() => void apiClient.deleteDocument(d.id).then(load)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
            {!docs.length && <li className="text-muted-foreground">No documents yet.</li>}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}

export default function DocumentsPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <DocumentsContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
