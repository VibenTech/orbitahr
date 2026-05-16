"use client"

import { useLayoutEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { sanitizeQuillHtml } from "@/lib/sanitize-quill-html"

type RichTextHtmlProps = {
  html: string
  className?: string
}

const LOOKS_LIKE_HTML = /<[a-z][\s\S]*>/i

/**
 * Renders RichTextEditor / Quill HTML safely (client-side allowlist).
 * Plain text (no tags) keeps newline preservation like the previous UI.
 */
export function RichTextHtml({ html, className }: RichTextHtmlProps) {
  const raw = html ?? ""
  const trimmed = raw.trim()
  if (!trimmed) return null

  if (!LOOKS_LIKE_HTML.test(trimmed)) {
    return (
      <div className={cn("whitespace-pre-wrap", className)}>{raw}</div>
    )
  }

  return <SanitizedRichHtml html={raw} className={className} />
}

function SanitizedRichHtml({
  html,
  className,
}: {
  html: string
  className?: string
}) {
  const [clean, setClean] = useState("")

  useLayoutEffect(() => {
    setClean(sanitizeQuillHtml(html))
  }, [html])

  return (
    <div
      className={cn("prose max-w-none [&_a]:break-words", className)}
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  )
}
