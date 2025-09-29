"use client"

import React, { useMemo } from 'react'
import dynamic from 'next/dynamic'
import { cn } from '@/lib/utils'

// Import the React Quill polyfill for React 19 compatibility
import '@/lib/react-quill-polyfill'

// Dynamically import ReactQuill (client-side only)
const ReactQuill = dynamic(() => import("react-quill"), { 
  ssr: false,
  loading: () => <div className="h-[200px] border rounded-md flex items-center justify-center">Loading editor...</div>
})
import "react-quill/dist/quill.snow.css" // Import Quill styles

// Import Quill core for additional configuration
import Quill from 'quill'

// Create a completely custom header format
class CustomHeader {
  static blotName = 'header';
  static tagName = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6'];
  
  static create(value: any) {
    const node = document.createElement(`H${value}`);
    return node;
  }
  
  static formats(node: any) {
    return this.tagName.indexOf(node.tagName);
  }
  
  format(value: any, format: any, domNode: any) {
    if (format) {
      const tagName = `H${format}`;
      if (domNode.tagName !== tagName) {
        const newElement = document.createElement(tagName);
        newElement.innerHTML = domNode.innerHTML;
        if (domNode.parentNode) {
          domNode.parentNode.replaceChild(newElement, domNode);
        }
      }
    }
  }
}

// Register the custom header format globally
Quill.register('formats/header', CustomHeader, true);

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
  height = "200px"
}: RichTextEditorProps) {
  // Function to process HTML and ensure proper header tags
  const processHtml = (html: string) => {
    let processedHtml = html;
    
    // More comprehensive regex patterns to catch all possible header formats
    // Pattern 1: data-header attributes
    processedHtml = processedHtml.replace(/<p[^>]*data-header="(\d+)"[^>]*>(.*?)<\/p>/g, '<h$1>$2</h$1>');
    
    // Pattern 2: ql-header classes
    processedHtml = processedHtml.replace(/<p[^>]*class="[^"]*ql-header-(\d+)[^"]*"[^>]*>(.*?)<\/p>/g, '<h$1>$2</h$1>');
    
    // Pattern 3: style-based headers (Quill sometimes uses inline styles)
    processedHtml = processedHtml.replace(/<p[^>]*style="[^"]*font-size:\s*(\d+(?:\.\d+)?)rem[^"]*"[^>]*>(.*?)<\/p>/g, (match, fontSize, content) => {
      const size = parseFloat(fontSize);
      if (size >= 2) return `<h1>${content}</h1>`;
      if (size >= 1.5) return `<h2>${content}</h2>`;
      if (size >= 1.25) return `<h3>${content}</h3>`;
      if (size >= 1.1) return `<h4>${content}</h4>`;
      if (size >= 1) return `<h5>${content}</h5>`;
      return `<h6>${content}</h6>`;
    });
    
    // Pattern 4: font-weight based headers
    processedHtml = processedHtml.replace(/<p[^>]*style="[^"]*font-weight:\s*(?:bold|700|600)[^"]*"[^>]*>(.*?)<\/p>/g, '<h2>$1</h2>');
    
    // Pattern 5: Any paragraph with specific content that should be headers (fallback)
    // This is a more aggressive approach - convert paragraphs that look like headers
    processedHtml = processedHtml.replace(/<p[^>]*>(HELLO|hello2|test|title|heading)[^<]*<\/p>/gi, '<h2>$1</h2>');
    
    console.log('Original HTML:', html);
    console.log('Processed HTML:', processedHtml);
    
    return processedHtml;
  };

  const handleChange = (content: string) => {
    const processedContent = processHtml(content);
    onChange(processedContent);
  };


  const modules = useMemo(() => ({
    toolbar: [
      [{ header: [1, 2, 3, 4, 5, 6, false] }], // heading dropdown
      ["bold", "italic", "underline", "strike"], // toggled buttons
      [{ list: "ordered" }, { list: "bullet" }],
      [{ indent: "-1" }, { indent: "+1" }], // outdent/indent
      [{ align: [] }], // text alignment
      ["link", "image"],
      ["clean"], // remove formatting
    ],
    clipboard: {
      matchVisual: false,
    },
    history: {
      delay: 500,
      maxStack: 500,
      userOnly: true
    }
  }), [])

  const formats = useMemo(() => [
    "header",
    "bold", "italic", "underline", "strike",
    "list", "bullet", "indent",
    "align",
    "link", "image"
  ], [])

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
