"use client"

import { useRef, useState } from "react"
import { Bold, Loader2, Paperclip, Send, Slash, Smile } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { apiClient } from "@/lib/api"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"

const EMOJIS = [
  "😀", "😄", "😂", "🙂", "😉", "😍", "🤔", "😅",
  "👍", "👎", "🙏", "👏", "💪", "🤝", "👋", "🫡",
  "🎉", "🔥", "❤️", "💯", "✅", "❌", "⭐", "🚀",
]

const SLASH_COMMANDS: { cmd: string; hint: string; insert: string }[] = [
  { cmd: "/shrug", hint: "¯\\_(ツ)_/¯", insert: "¯\\_(ツ)_/¯" },
  { cmd: "/tableflip", hint: "(╯°□°)╯︵ ┻━┻", insert: "(╯°□°)╯︵ ┻━┻" },
  { cmd: "/unflip", hint: "┬─┬ ノ( ゜-゜ノ)", insert: "┬─┬ ノ( ゜-゜ノ)" },
  { cmd: "/wave", hint: "👋", insert: "👋" },
  { cmd: "/done", hint: "✅ Done", insert: "✅ Done" },
]

interface ChatComposerProps {
  placeholder: string
  disabled?: boolean
  onSend: (content: string) => void
}

export function ChatComposer({ placeholder, disabled = false, onSend }: ChatComposerProps) {
  const { t } = useTranslation()
  const [text, setText] = useState("")
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [slashOpen, setSlashOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const areaRef = useRef<HTMLTextAreaElement | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const autoGrow = (el: HTMLTextAreaElement) => {
    el.style.height = "auto"
    el.style.height = Math.min(el.scrollHeight, 120) + "px"
  }

  const insertAtCursor = (snippet: string) => {
    const el = areaRef.current
    if (!el) {
      setText((prev) => prev + snippet)
      return
    }
    const s = el.selectionStart ?? text.length
    const e = el.selectionEnd ?? text.length
    const next = text.slice(0, s) + snippet + text.slice(e)
    setText(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(s + snippet.length, s + snippet.length)
      autoGrow(el)
    })
  }

  const toggleBold = () => {
    const el = areaRef.current
    if (!el) return
    const s = el.selectionStart ?? 0
    const e = el.selectionEnd ?? 0
    if (s === e) {
      // no selection — insert markers and place the caret between them
      const next = text.slice(0, s) + "****" + text.slice(e)
      setText(next)
      requestAnimationFrame(() => {
        el.focus()
        el.setSelectionRange(s + 2, s + 2)
      })
      return
    }
    const next = text.slice(0, s) + "**" + text.slice(s, e) + "**" + text.slice(e)
    setText(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(s + 2, e + 2)
    })
  }

  const attachFile = async (file: File) => {
    setUploading(true)
    try {
      const res = await apiClient.uploadFile(file, { category: "documents" })
      if (res.success && res.data?.url) {
        insertAtCursor(`${text && !text.endsWith(" ") ? " " : ""}[📎 ${file.name}](${res.data.url}) `)
      } else {
        toast.error(res.message || t("communication.composer.upload_failed", { defaultValue: "File upload failed" }))
      }
    } catch (err: any) {
      toast.error(err?.message || t("communication.composer.upload_failed", { defaultValue: "File upload failed" }))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  const send = () => {
    const content = text.trim()
    if (!content || disabled || uploading) return
    onSend(content)
    setText("")
    const el = areaRef.current
    if (el) {
      el.style.height = "auto"
      el.focus()
    }
  }

  const toolbarBtn =
    "flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"

  return (
    <div className="shrink-0 border-t border-border bg-card px-5 py-3.5">
      <div className="flex flex-col gap-2 rounded-xl border border-border px-2.5 py-2 transition-colors focus-within:border-ring hover:border-muted-foreground/40">
        <textarea
          ref={areaRef}
          rows={1}
          placeholder={placeholder}
          value={text}
          disabled={disabled}
          onChange={(e) => {
            setText(e.target.value)
            autoGrow(e.target)
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !disabled) {
              e.preventDefault()
              send()
            }
          }}
          className="max-h-32 flex-1 resize-none overflow-y-auto bg-transparent px-1 py-0.5 text-[13.5px] leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50"
          style={{ minHeight: "20px" }}
        />
        <div className="flex items-center gap-1">
          <span className={toolbarBtn} title={t("communication.composer.bold", { defaultValue: "Bold (**text**)" })} onClick={toggleBold}>
            <Bold className="h-[13px] w-[13px]" />
          </span>

          <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
            <PopoverTrigger asChild>
              <span className={toolbarBtn} title={t("communication.composer.emoji", { defaultValue: "Emoji" })}>
                <Smile className="h-[13px] w-[13px]" />
              </span>
            </PopoverTrigger>
            <PopoverContent align="start" side="top" className="w-56 p-2">
              <div className="grid grid-cols-8 gap-0.5">
                {EMOJIS.map((em) => (
                  <span
                    key={em}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[15px] hover:bg-muted"
                    onClick={() => {
                      insertAtCursor(em)
                      setEmojiOpen(false)
                    }}
                  >
                    {em}
                  </span>
                ))}
              </div>
            </PopoverContent>
          </Popover>

          <span
            className={toolbarBtn}
            title={t("communication.composer.attach", { defaultValue: "Attach file" })}
            onClick={() => !uploading && fileRef.current?.click()}
          >
            {uploading ? <Loader2 className="h-[13px] w-[13px] animate-spin" /> : <Paperclip className="h-[13px] w-[13px]" />}
          </span>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void attachFile(file)
            }}
          />

          <Popover open={slashOpen} onOpenChange={setSlashOpen}>
            <PopoverTrigger asChild>
              <span className={toolbarBtn} title={t("communication.composer.slash", { defaultValue: "Slash commands" })}>
                <Slash className="h-[13px] w-[13px]" />
              </span>
            </PopoverTrigger>
            <PopoverContent align="start" side="top" className="w-60 p-1.5">
              {SLASH_COMMANDS.map((c) => (
                <div
                  key={c.cmd}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[12.5px] hover:bg-muted"
                  onClick={() => {
                    insertAtCursor(c.insert)
                    setSlashOpen(false)
                  }}
                >
                  <span className="font-mono font-semibold text-foreground">{c.cmd}</span>
                  <span className="truncate text-muted-foreground">{c.hint}</span>
                </div>
              ))}
            </PopoverContent>
          </Popover>

          <span className="flex-1" />
          <button
            onClick={send}
            disabled={disabled || uploading || !text.trim()}
            title={t("communication.composer.enter_send", { defaultValue: "Enter to send · Shift+Enter for a new line" })}
            className="flex h-7 cursor-pointer items-center gap-1.5 rounded-[7px] border-none bg-primary px-3.5 text-[12.5px] font-semibold text-primary-foreground transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Send className="h-3 w-3" />
            {t("communication.composer.send", { defaultValue: "Send" })}
          </button>
        </div>
      </div>
    </div>
  )
}
