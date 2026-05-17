"use client"

import React, { useMemo } from "react"
import dynamic from "next/dynamic"
import { cn } from "@/lib/utils"

import "@/lib/react-quill-polyfill"
import "react-quill/dist/quill.snow.css"

let quillHeaderFormatRegistered = false

// Load react-quill and Quill only on the client chunk — avoids bundling Quill on unrelated pages.
const ReactQuill = dynamic(
  async () => {
    const QuillMod = await import("quill")
    const Quill = QuillMod.default

    if (!quillHeaderFormatRegistered && typeof document !== "undefined") {
      quillHeaderFormatRegistered = true
      class CustomHeader {
        static blotName = "header"
        static tagName = ["H1", "H2", "H3", "H4", "H5", "H6"]

        static create(value: number) {
          return document.createElement(`H${value}`)
        }

        static formats(node: HTMLElement) {
          return CustomHeader.tagName.indexOf(node.tagName as "H1")
        }

        format(value: number, _format: unknown, domNode: HTMLElement) {
          if (!value) return
          const tagName = `H${value}`
          if (domNode.tagName !== tagName) {
            const newElement = document.createElement(tagName)
            newElement.innerHTML = domNode.innerHTML
            domNode.parentNode?.replaceChild(newElement, domNode)
          }
        }
      }

      Quill.register("formats/header", CustomHeader as any, true)
    }

    const mod = await import("react-quill")
    return mod.default
  },
  {
    ssr: false,
    loading: () => (
      <div className="h-[200px] border rounded-md flex items-center justify-center">Loading editor...</div>
    ),
  },
)

interface RichTextEditorProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  disabled?: boolean
  height?: string
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Enter text...",
  className,
  disabled = false,
  height = "200px",
}: RichTextEditorProps) {
  const processHtml = (html: string) => {
    let processedHtml = html

    processedHtml = processedHtml.replace(/<p[^>]*data-header="(\d+)"[^>]*>(.*?)<\/p>/g, "<h$1>$2</h$1>")

    processedHtml = processedHtml.replace(/<p[^>]*class="[^"]*ql-header-(\d+)[^"]*"[^>]*>(.*?)<\/p>/g, "<h$1>$2</h$1>")

    processedHtml = processedHtml.replace(
      /<p[^>]*style="[^"]*font-size:\s*(\d+(?:\.\d+)?)rem[^"]*"[^>]*>(.*?)<\/p>/g,
      (_match, fontSize: string, content: string) => {
        const size = parseFloat(fontSize)
        if (size >= 2) return `<h1>${content}</h1>`
        if (size >= 1.5) return `<h2>${content}</h2>`
        if (size >= 1.25) return `<h3>${content}</h3>`
        if (size >= 1.1) return `<h4>${content}</h4>`
        if (size >= 1) return `<h5>${content}</h5>`
        return `<h6>${content}</h6>`
      },
    )

    processedHtml = processedHtml.replace(
      /<p[^>]*style="[^"]*font-weight:\s*(?:bold|700|600)[^"]*"[^>]*>(.*?)<\/p>/g,
      "<h2>$1</h2>",
    )

    return processedHtml
  }

  const handleChange = (content: string) => {
    onChange(processHtml(content))
  }

  const modules = useMemo(
    () => ({
      toolbar: [
        [{ header: [1, 2, 3, 4, 5, 6, false] }],
        ["bold", "italic", "underline", "strike"],
        [{ list: "ordered" }, { list: "bullet" }],
        [{ indent: "-1" }, { indent: "+1" }],
        [{ align: [] }],
        ["link", "image"],
        ["clean"],
      ],
      clipboard: {
        matchVisual: false,
      },
      history: {
        delay: 500,
        maxStack: 500,
        userOnly: true,
      },
    }),
    [],
  )

  const formats = useMemo(
    () => ["header", "bold", "italic", "underline", "strike", "list", "bullet", "indent", "align", "link", "image"],
    [],
  )

  return (
    <div className={cn("rich-text-editor", className)}>
      <ReactQuill
        key="rich-text-editor"
        theme="snow"
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        readOnly={disabled}
        modules={modules}
        formats={formats}
        style={{ height: height }}
        className="single-toolbar"
      />
    </div>
  )
}

export default RichTextEditor
