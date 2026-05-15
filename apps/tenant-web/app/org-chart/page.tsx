"use client"

import { useEffect, useState } from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"

interface Node {
  id: string
  name: string
  title: string | null
  departmentName: string | null
  children: Node[]
}

function OrgNode({ node, depth }: { node: Node; depth: number }) {
  return (
    <li className="list-none">
      <div
        className="rounded-md border border-border bg-card px-3 py-2 text-sm mb-2"
        style={{ marginLeft: depth * 16 }}
      >
        <div className="font-medium">{node.name}</div>
        <div className="text-muted-foreground text-xs">
          {node.title}
          {node.departmentName ? ` · ${node.departmentName}` : ""}
        </div>
      </div>
      {node.children?.length ? (
        <ul className="space-y-1">
          {node.children.map((c) => (
            <OrgNode key={c.id} node={c} depth={depth + 1} />
          ))}
        </ul>
      ) : null}
    </li>
  )
}

function OrgChartContent() {
  const [roots, setRoots] = useState<Node[]>([])
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    void apiClient.getOrgChart().then((r) => {
      if (r.success && r.data?.roots) setRoots(r.data.roots)
      else setMsg(r.message || "Unable to load org chart")
    })
  }, [])

  return (
    <div className="container max-w-5xl py-8">
      <h1 className="text-2xl font-semibold mb-4">Organization chart</h1>
      {msg && <p className="text-destructive text-sm mb-4">{msg}</p>}
      <ul className="space-y-2">
        {roots.map((n) => (
          <OrgNode key={n.id} node={n} depth={0} />
        ))}
      </ul>
    </div>
  )
}

export default function OrgChartPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <OrgChartContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
