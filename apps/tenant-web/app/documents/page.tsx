"use client"

import { useEffect, useState } from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

function DocumentsContent() {
  const user = useUser()
  const [docs, setDocs] = useState<any[]>([])
  const [category, setCategory] = useState("OTHER")
  const [title, setTitle] = useState("")
  const [fileUrl, setFileUrl] = useState("")
  const [msg, setMsg] = useState<string | null>(null)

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

  return (
    <div className="container max-w-3xl py-8 space-y-6">
      <h1 className="text-2xl font-semibold">My documents</h1>
      <p className="text-sm text-muted-foreground">
        Upload files via Settings or the uploader, then register the returned URL here (offer letters, ID, contracts,
        etc.).
      </p>

      <Card>
        <CardHeader>
          <CardTitle>Add document</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input placeholder="Category (e.g. CONTRACT, ID, OFFER)" value={category} onChange={(e) => setCategory(e.target.value)} />
          <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Input placeholder="File URL from upload" value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} />
          {msg && <p className="text-destructive text-sm">{msg}</p>}
          <Button
            onClick={() => {
              if (!user?.id || !title.trim() || !fileUrl.trim()) return
              setMsg(null)
              void apiClient
                .createDocument({
                  userId: user.id,
                  category: category || "OTHER",
                  title: title.trim(),
                  fileUrl: fileUrl.trim(),
                })
                .then((r) => {
                  if (r.success) {
                    setTitle("")
                    setFileUrl("")
                    load()
                  } else setMsg(r.message || "Failed")
                })
            }}
          >
            Save
          </Button>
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
