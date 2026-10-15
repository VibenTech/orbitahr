"use client"

import { useId, useState } from "react"
import { ChevronDown, Plus } from "lucide-react"

/* Individual toggleable FAQ item (used on home page) */
export function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  const answerId = useId()

  return (
    <div style={{ borderBottom: "1px solid var(--border)" }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="home-faq-trigger w-full flex items-center justify-between py-5 text-left gap-4"
        aria-expanded={open}
        aria-controls={answerId}
        style={{ color: "var(--text-primary)", background: "none", border: "none", cursor: "pointer" }}
      >
        <span className="font-semibold" style={{ fontSize: "0.9375rem" }}>{q}</span>
        <span className={`home-faq-icon${open ? " is-open" : ""}`} aria-hidden="true">
          <Plus size={18} />
        </span>
      </button>
      <div id={answerId} className={`faq-content${open ? " open" : ""}`} aria-hidden={!open}>
        <p style={{ paddingBottom: "1.25rem", fontSize: "0.9rem", lineHeight: 1.75, color: "var(--text-muted)" }}>{a}</p>
      </div>
    </div>
  )
}

/* Accordion-style FAQ (only one open at a time, used on pricing page) */
export function FaqAccordion({ items }: { items: { q: string; a: string }[] }) {
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const listId = useId()

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
      {items.map(({ q, a }, i) => (
        <div key={i} className="reveal visible" style={{ borderBottom: "1px solid var(--border)" }}>
          <button
            type="button"
            onClick={() => setOpenFaq(openFaq === i ? null : i)}
            aria-expanded={openFaq === i}
            aria-controls={`${listId}-answer-${i}`}
            style={{
              width: "100%",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "1.25rem 0",
              background: "none",
              border: "none",
              cursor: "pointer",
              textAlign: "left",
              gap: "1rem",
              borderLeft: openFaq === i ? "3px solid var(--primary)" : "3px solid transparent",
              paddingLeft: openFaq === i ? "1rem" : "0",
              transition: "all 0.25s var(--ease-spring)",
            }}
          >
            <span style={{ fontSize: "1rem", fontWeight: 500, color: "var(--text-primary)" }}>{q}</span>
            <ChevronDown
              size={18}
              color="var(--text-muted)"
              style={{
                flexShrink: 0,
                transform: openFaq === i ? "rotate(180deg)" : "none",
                transition: "transform 0.3s",
              }}
            />
          </button>
          <div id={`${listId}-answer-${i}`} className={`faq-content${openFaq === i ? " open" : ""}`} aria-hidden={openFaq !== i}>
            <p style={{ fontSize: "0.9375rem", color: "var(--text-muted)", lineHeight: 1.75, paddingBottom: "1.25rem" }}>{a}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
