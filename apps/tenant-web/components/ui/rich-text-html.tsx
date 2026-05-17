"use client"

import { useMemo } from "react"
import { cn } from "@/lib/utils"
import { sanitizeQuillHtml } from "@/lib/sanitize-quill-html"

type RichTextHtmlProps = {
  html: string
  className?: string
}

/** Opening or closing HTML tag, without matching accidental "a < b" prose. */
const TAG_START = /<\/?[a-zA-Z][a-zA-Z0-9]*\b/

/**
 * Decode common entities so values like "&lt;h2&gt;…&lt;/h2&gt;" still render as HTML.
 * Order: numeric / hex → named (&amp; last).
 */
function decodeMinimalHtmlEntities(s: string): string {
  let out = s
  out = out.replace(/&#x([\da-f]+);/gi, (full, hex: string) => {
    try {
      const code = Number.parseInt(hex, 16)
      if (!Number.isFinite(code)) return full
      return String.fromCodePoint(code)
    } catch {
      return full
    }
  })
  out = out.replace(/&#(\d+);/g, (full, num: string) => {
    try {
      const code = Number.parseInt(num, 10)
      if (!Number.isFinite(code)) return full
      return String.fromCodePoint(code)
    } catch {
      return full
    }
  })
  out = out.replace(/&amp;/gi, "&")
  out = out.replace(/&lt;/gi, "<")
  out = out.replace(/&gt;/gi, ">")
  out = out.replace(/&quot;/gi, '"')
  out = out.replace(/&#39;/g, "'")
  return out
}

function looksLikeHtmlMarkup(s: string): boolean {
  return TAG_START.test(s)
}

function normalizeHtmlInput(raw: string): { markup: string; isHtml: boolean } {
  const trimmed = raw.trim()
  if (!trimmed) return { markup: "", isHtml: false }

  if (looksLikeHtmlMarkup(trimmed)) {
    return { markup: trimmed, isHtml: true }
  }

  const decoded = decodeMinimalHtmlEntities(trimmed)
  if (decoded !== trimmed && looksLikeHtmlMarkup(decoded.trim())) {
    return { markup: decoded.trim(), isHtml: true }
  }

  return { markup: trimmed, isHtml: false }
}

/**
 * Renders RichTextEditor / Quill HTML safely (client-side allowlist).
 * Plain text (no tags) keeps newline preservation like the previous UI.
 */
export function RichTextHtml({ html, className }: RichTextHtmlProps) {
  const raw = html ?? ""
  const { markup, isHtml } = normalizeHtmlInput(raw)

  if (!markup) return null

  if (!isHtml) {
    return (
      <div className={cn("whitespace-pre-wrap", className)}>{markup}</div>
    )
  }

  return <SanitizedRichHtml html={markup} className={className} />
}

function SanitizedRichHtml({
  html,
  className,
}: {
  html: string
  className?: string
}) {
  const clean = useMemo(() => {
    if (typeof document === "undefined") return ""
    try {
      return sanitizeQuillHtml(html)
    } catch {
      return ""
    }
  }, [html])

  return (
    <div
      className={cn(
        "max-w-none [&_a]:break-words [&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h4]:font-semibold [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:border-l-2 [&_blockquote]:pl-4 [&_blockquote]:italic [&_img]:max-w-full [&_img]:h-auto",
        className,
      )}
      dangerouslySetInnerHTML={{ __html: clean }}
      suppressHydrationWarning
    />
  )
}
