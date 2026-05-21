/**
 * Client-only sanitizer for RichTextEditor / Quill HTML (job description, etc.).
 * Avoids extra deps; runs synchronously after parse via <template>.
 */
export function sanitizeQuillHtml(html: string): string {
  if (typeof document === "undefined") return ""

  const ALLOWED = new Set([
    "P",
    "BR",
    "STRONG",
    "B",
    "EM",
    "I",
    "U",
    "S",
    "STRIKE",
    "H1",
    "H2",
    "H3",
    "H4",
    "H5",
    "H6",
    "UL",
    "OL",
    "LI",
    "A",
    "IMG",
    "BLOCKQUOTE",
    "SPAN",
    "DIV",
    "SUB",
    "SUP",
  ])

  const tpl = document.createElement("template")
  tpl.innerHTML = html

  const sanitizeNode = (parent: ParentNode) => {
    let child = parent.firstChild
    while (child) {
      const next = child.nextSibling
      if (child.nodeType === Node.COMMENT_NODE) {
        parent.removeChild(child)
        child = next
        continue
      }
      if (child.nodeType === Node.TEXT_NODE) {
        child = next
        continue
      }
      if (child.nodeType !== Node.ELEMENT_NODE) {
        parent.removeChild(child)
        child = next
        continue
      }

      const el = child as Element
      const tag = el.tagName
      if (
        tag === "SCRIPT" ||
        tag === "STYLE" ||
        tag === "IFRAME" ||
        tag === "OBJECT" ||
        tag === "EMBED"
      ) {
        parent.removeChild(el)
        child = next
        continue
      }
      if (!ALLOWED.has(tag)) {
        // Unwrap: promote children into the parent. Continue traversal from the
        // first promoted child (not `next`) so the promoted subtree is itself
        // sanitized — otherwise e.g. `<font><img onerror=…></font>` would slip an
        // unsanitized <img> through.
        const firstPromoted = el.firstChild
        while (el.firstChild) {
          parent.insertBefore(el.firstChild, el)
        }
        parent.removeChild(el)
        child = firstPromoted ?? next
        continue
      }

      const attrs = [...el.attributes]
      for (const attr of attrs) {
        const n = attr.name.toLowerCase()
        if (n.startsWith("on") || n === "style") {
          el.removeAttribute(attr.name)
        }
      }

      if (tag === "A") {
        for (const attr of [...el.attributes]) {
          const n = attr.name.toLowerCase()
          if (!["href", "title", "target", "rel"].includes(n)) {
            el.removeAttribute(attr.name)
          }
        }
        const href = el.getAttribute("href") ?? ""
        if (/^\s*(javascript|data|vbscript):/i.test(href)) {
          el.removeAttribute("href")
        }
        if (el.hasAttribute("target")) {
          el.setAttribute("rel", "noopener noreferrer")
        }
      } else if (tag === "IMG") {
        for (const attr of [...el.attributes]) {
          const n = attr.name.toLowerCase()
          if (!["src", "alt", "title", "class"].includes(n)) {
            el.removeAttribute(attr.name)
          }
        }
        const src = el.getAttribute("src") ?? ""
        if (/^\s*(javascript|data):/i.test(src)) {
          el.removeAttribute("src")
        }
      } else {
        for (const attr of [...el.attributes]) {
          const n = attr.name.toLowerCase()
          if (n !== "class") {
            el.removeAttribute(attr.name)
          }
        }
      }

      sanitizeNode(el)
      child = next
    }
  }

  sanitizeNode(tpl.content)
  return tpl.innerHTML
}
