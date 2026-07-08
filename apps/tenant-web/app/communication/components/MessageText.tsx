"use client"

import React from "react"

/**
 * Minimal, safe inline rendering for chat messages:
 * `code`, **bold**, _italic_, [label](url) and bare URLs.
 * Builds React elements only — no HTML injection.
 */
const TOKEN_RE =
  /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(_[^_\n]+_)|(\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))|(https?:\/\/[^\s<>]+)/g

export function MessageText({ text, own = false }: { text: string; own?: boolean }) {
  const nodes: React.ReactNode[] = []
  let last = 0
  let i = 0
  const linkClass = own
    ? "underline font-medium text-primary-foreground hover:opacity-80"
    : "underline font-medium text-primary hover:opacity-80"

  for (const match of text.matchAll(TOKEN_RE)) {
    const idx = match.index ?? 0
    if (idx > last) nodes.push(text.slice(last, idx))
    const token = match[0]
    const key = `t${i++}`

    if (token.startsWith("`")) {
      nodes.push(
        <code key={key} className={`rounded px-1 font-mono text-[12px] ${own ? "bg-primary-foreground/20" : "bg-muted"}`}>
          {token.slice(1, -1)}
        </code>,
      )
    } else if (token.startsWith("**")) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith("_")) {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>)
    } else if (token.startsWith("[")) {
      const label = token.slice(1, token.indexOf("]"))
      const url = token.slice(token.indexOf("](") + 2, -1)
      nodes.push(
        <a key={key} href={url} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {label}
        </a>,
      )
    } else {
      nodes.push(
        <a key={key} href={token} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {token}
        </a>,
      )
    }
    last = idx + token.length
  }
  if (last < text.length) nodes.push(text.slice(last))

  return <>{nodes}</>
}
